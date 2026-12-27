import type { LanguageModel } from "ai";
import { ConversationRole } from "@twiggy-genie/database";
import { AppError } from "../../../shared/errors/app-error.js";
import type { ProfileRepository } from "../../profile/profile.repository.js";
import type { TastePromptContext } from "../../taste-dna/taste-dna.types.js";
import type { ConversationMemoryService } from "../conversation/conversation-memory.service.js";
import type { ConversationService } from "../conversation/conversation.service.js";
import { createGeminiLanguageModel } from "../llm/gemini-provider.js";
import type { TokenUsageService } from "../llm/token-usage.service.js";
import { RemoteMcpClient } from "../tools/mcp-client.js";
import type { AgentStreamEvent } from "../types/agent.types.js";
import type { GenieAgentConfig } from "./agent-config.js";
import type { AgentExecutionContext } from "./agent-context.js";
import type { AgentOrchestrator } from "./agent-orchestrator.js";

export type McpClientFactory = (bearerToken: string) => RemoteMcpClient;

export interface GenieChatInput {
  userId: string;
  role: AgentExecutionContext["role"];
  isEvaluationUser: boolean;
  bearerToken: string;
  requestId: string;
  conversationId?: string;
  message: string;
  abortSignal?: AbortSignal;
  onEvent: (event: AgentStreamEvent) => void;
}

/**
 * Top-level Twiggy Genie conversational AI agent.
 * Coordinates:
 * - Authoritative profile retrieval (diet/allergens)
 * - Persistent user-scoped conversation & bounded memory window
 * - Remote MCP server discovery & invocation using the caller's Bearer JWT
 * - Streaming Vercel AI SDK orchestration with policy & safety enforcement
 * - Token usage & latency tracking (never invents missing counts)
 */
export class GenieAgent {
  private readonly mcpClientFactory: McpClientFactory;

  constructor(
    private readonly config: GenieAgentConfig,
    private readonly profileRepository: ProfileRepository,
    private readonly conversationService: ConversationService,
    private readonly memoryService: ConversationMemoryService,
    private readonly orchestrator: AgentOrchestrator,
    private readonly usageService: TokenUsageService,
    private readonly injectedModel?: LanguageModel,
    mcpClientFactory?: McpClientFactory,
    private readonly tasteContextProvider?: (
      userId: string,
    ) => Promise<TastePromptContext | null>,
  ) {
    this.mcpClientFactory =
      mcpClientFactory ??
      ((bearerToken) => new RemoteMcpClient(this.config.mcp, bearerToken));
  }

  private resolveModel(): LanguageModel {
    if (this.injectedModel) {
      return this.injectedModel;
    }
    return createGeminiLanguageModel(this.config.gemini);
  }

  async streamChat(input: GenieChatInput): Promise<void> {
    const startTime = Date.now();
    const conversation = await this.conversationService.getOrCreateConversation({
      userId: input.userId,
      conversationId: input.conversationId,
      firstMessage: input.message,
    });

    input.onEvent({
      type: "conversation",
      conversationId: conversation.id,
      title: conversation.title,
    });

    // Save user message first so conversation history stays consistent.
    await this.conversationService.saveMessage({
      conversationId: conversation.id,
      role: ConversationRole.USER,
      content: input.message,
    });

    const recentMessages = await this.conversationService.getRecentMessages(
      conversation.id,
      this.config.maxConversationMessages,
    );
    // Exclude the message we just saved (orchestrator appends it cleanly).
    const priorMessages = recentMessages.slice(0, -1);
    const history = this.memoryService.buildModelMessages(
      priorMessages,
      this.config.maxConversationMessages,
    );

    const profileEntity = await this.profileRepository.findByUserId(input.userId);
    const profile = profileEntity
      ? {
          diet: profileEntity.diet,
          allergens: profileEntity.allergens,
          preferredCity: profileEntity.preferredCity,
          budget: profileEntity.budget,
        }
      : null;

    const tasteDna = this.tasteContextProvider
      ? await this.tasteContextProvider(input.userId)
      : null;

    let model: LanguageModel;
    try {
      model = this.resolveModel();
    } catch (err) {
      const appErr =
        err instanceof AppError
          ? err
          : new AppError(503, "AI_PROVIDER_ERROR", "AI provider unavailable.");
      await this.usageService.recordUsage({
        userId: input.userId,
        conversationId: conversation.id,
        modelName: this.config.gemini.modelName,
        inputTokens: null,
        outputTokens: null,
        totalTokens: null,
        durationMs: Date.now() - startTime,
        toolCallCount: 0,
        status: "error",
        errorCode: appErr.code,
      });
      input.onEvent({
        type: "error",
        code: appErr.code,
        message: appErr.message,
      });
      return;
    }

    const mcpClient = this.mcpClientFactory(input.bearerToken);
    try {
      const discoveredTools = await mcpClient.listTools();
      if (discoveredTools.length === 0) {
        throw new AppError(
          503,
          "MCP_TOOLS_UNAVAILABLE",
          "No tools were discovered from the Twiggy Genie MCP server.",
        );
      }

      const output = await this.orchestrator.run({
        model,
        modelName: this.config.gemini.modelName,
        context: {
          userId: input.userId,
          role: input.role,
          isEvaluationUser: input.isEvaluationUser,
          bearerToken: input.bearerToken,
          profile,
          tasteDna,
          requestId: input.requestId,
        },
        userMessage: input.message,
        history,
        contextState: conversation.contextState,
        mcpClient,
        discoveredTools,
        config: {
          maxOutputTokens: this.config.gemini.maxOutputTokens,
          temperature: this.config.gemini.temperature,
          maxToolRounds: this.config.maxToolRounds,
          toolTimeoutMs: this.config.toolTimeoutMs,
          agentTimeoutMs: this.config.agentTimeoutMs,
          maxToolArgumentBytes: this.config.security?.maxToolArgumentBytes,
          maxToolOutputBytes: this.config.security?.maxToolOutputBytes,
          promptInjectionDetection:
            this.config.security?.promptInjectionDetection,
        },
        abortSignal: input.abortSignal,
        onEvent: input.onEvent,
      });

      // Persist tool audit rows separately from user-visible assistant text.
      for (const toolRec of output.toolRecords) {
        await this.conversationService.saveMessage({
          conversationId: conversation.id,
          role: ConversationRole.TOOL,
          content: toolRec.summary,
          metadata: {
            toolName: toolRec.toolName,
            args: toolRec.sanitizedArgs,
            status: toolRec.status,
            ...(toolRec.errorCode ? { errorCode: toolRec.errorCode } : {}),
            durationMs: toolRec.durationMs,
          },
        });
      }

      const assistantMsg = await this.conversationService.saveMessage({
        conversationId: conversation.id,
        role: ConversationRole.ASSISTANT,
        content:
          output.assistantText ||
          (output.errorCode
            ? "I ran into an issue while processing your request. Please try again."
            : ""),
        metadata: output.errorCode ? { errorCode: output.errorCode } : null,
      });

      await this.conversationService.updateContextState(
        conversation.id,
        input.userId,
        output.updatedContextState,
      );

      await this.usageService.recordUsage({
        userId: input.userId,
        conversationId: conversation.id,
        modelName: output.usage.modelName,
        inputTokens: output.usage.inputTokens,
        outputTokens: output.usage.outputTokens,
        totalTokens: output.usage.totalTokens,
        durationMs: output.usage.durationMs,
        toolCallCount: output.usage.toolCallCount,
        status: output.errorCode ? "error" : "success",
        errorCode: output.errorCode ?? null,
      });

      input.onEvent({
        type: "done",
        conversationId: conversation.id,
        messageId: assistantMsg.id,
        usage: output.usage,
      });
    } catch (err) {
      const code =
        err instanceof AppError ? err.code : "MCP_SERVER_UNAVAILABLE";
      const message =
        err instanceof AppError
          ? err.message
          : "Unable to communicate with the Twiggy Genie MCP server.";
      await this.usageService.recordUsage({
        userId: input.userId,
        conversationId: conversation.id,
        modelName: this.config.gemini.modelName,
        inputTokens: null,
        outputTokens: null,
        totalTokens: null,
        durationMs: Date.now() - startTime,
        toolCallCount: 0,
        status: "error",
        errorCode: code,
      });
      input.onEvent({ type: "error", code, message });
    } finally {
      await mcpClient.close();
    }
  }
}
