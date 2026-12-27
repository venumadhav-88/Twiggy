import { stepCountIs, streamText, type LanguageModel, type ModelMessage } from "ai";
import { mapProviderError } from "../llm/gemini-provider.js";
import { estimateCostUsd } from "../llm/model-config.js";
import type { SecurityEventService } from "../../security/audit/security-event.service.js";
import { InjectionDetector } from "../../security/prompt-injection/injection-detector.js";
import { UntrustedContentProcessor } from "../../security/prompt-injection/untrusted-content-processor.js";
import type { ActionPolicyService } from "../policies/action-policy.service.js";
import type { ConfirmationPolicyService } from "../policies/confirmation-policy.service.js";
import type { ConversationContextService } from "../conversation/conversation-context.service.js";
import { buildGenieSystemPrompt } from "../prompts/system.prompt.js";
import type { DiscoveredMcpTool, RemoteMcpClient } from "../tools/mcp-client.js";
import { adaptMcpToolsToAiSdk } from "../tools/mcp-tool-adapter.js";
import { ToolExecutor } from "../tools/tool-executor.js";
import type {
  AgentStreamEvent,
  AgentUsageSummary,
  ToolExecutionRecord,
} from "../types/agent.types.js";
import type { StructuredConversationContext } from "../types/conversation.types.js";
import type { AgentConfigLike } from "./agent-orchestrator.types.js";
import type { AgentExecutionContext } from "./agent-context.js";

export interface OrchestratorRunInput {
  model: LanguageModel;
  modelName: string;
  context: AgentExecutionContext;
  userMessage: string;
  history: ModelMessage[];
  contextState: StructuredConversationContext | null;
  mcpClient: RemoteMcpClient;
  discoveredTools: readonly DiscoveredMcpTool[];
  config: AgentConfigLike;
  abortSignal?: AbortSignal;
  onEvent: (event: AgentStreamEvent) => void;
}

export interface OrchestratorRunOutput {
  assistantText: string;
  toolRecords: ToolExecutionRecord[];
  updatedContextState: StructuredConversationContext;
  usage: AgentUsageSummary;
  errorCode?: string;
}

function readOptionalNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/**
 * Executes a single controlled multi-step streaming agent turn using the
 * Vercel AI SDK `streamText` + dynamically discovered remote MCP tools.
 * Never exposes private model reasoning or chain-of-thought.
 */
export class AgentOrchestrator {
  constructor(
    private readonly actionPolicy: ActionPolicyService,
    private readonly confirmationPolicy: ConfirmationPolicyService,
    private readonly contextService: ConversationContextService,
    private readonly securityEvents?: SecurityEventService,
  ) {}

  async run(input: OrchestratorRunInput): Promise<OrchestratorRunOutput> {
    const startTime = Date.now();
    let updatedContextState: StructuredConversationContext = input.contextState
      ? structuredClone(input.contextState)
      : {};

    const contentProcessor = new UntrustedContentProcessor(
      new InjectionDetector(),
      this.securityEvents,
      input.config.promptInjectionDetection ?? true,
    );
    contentProcessor.inspectUserInput({
      text: input.userMessage,
      userId: input.context.userId,
      requestId: input.context.requestId,
    });

    const executor = new ToolExecutor({
      mcpClient: input.mcpClient,
      actionPolicy: this.actionPolicy,
      confirmationPolicy: this.confirmationPolicy,
      userMessage: input.userMessage,
      toolTimeoutMs: input.config.toolTimeoutMs,
      userId: input.context.userId,
      requestId: input.context.requestId,
      maxToolArgumentBytes: input.config.maxToolArgumentBytes,
      maxToolOutputBytes: input.config.maxToolOutputBytes,
      promptInjectionDetection: input.config.promptInjectionDetection,
      securityEvents: this.securityEvents,
      onEvent: input.onEvent,
      onToolExecuted: (record, rawResultData) => {
        updatedContextState = this.contextService.applyToolResult(
          updatedContextState,
          record.toolName,
          record.sanitizedArgs,
          rawResultData,
          record.status === "error",
        );
      },
    });

    const aiTools = adaptMcpToolsToAiSdk(input.discoveredTools, executor);
    const systemPrompt = buildGenieSystemPrompt({
      profile: input.context.profile,
      contextState: updatedContextState,
      tasteDna: input.context.tasteDna,
    });

    const messages: ModelMessage[] = [
      ...input.history,
      { role: "user", content: input.userMessage },
    ];

    const abortController = new AbortController();
    const timeoutHandle = setTimeout(() => {
      abortController.abort(new Error("Agent execution timeout"));
    }, input.config.agentTimeoutMs);
    const onExternalAbort = () => {
      abortController.abort(new Error("Client disconnected"));
    };
    if (input.abortSignal) {
      if (input.abortSignal.aborted) {
        onExternalAbort();
      } else {
        input.abortSignal.addEventListener("abort", onExternalAbort, { once: true });
      }
    }

    let assistantText = "";
    let inputTokens: number | null = null;
    let outputTokens: number | null = null;
    let totalTokens: number | null = null;
    let errorCode: string | undefined;

    try {
      const result = streamText({
        model: input.model,
        system: systemPrompt,
        messages,
        tools: aiTools,
        maxOutputTokens: input.config.maxOutputTokens,
        temperature: input.config.temperature,
        stopWhen: stepCountIs(input.config.maxToolRounds),
        abortSignal: abortController.signal,
      });

      for await (const part of result.fullStream) {
        if (part.type === "text-delta") {
          const textChunk = part.text;
          if (textChunk) {
            assistantText += textChunk;
            input.onEvent({ type: "text_delta", text: textChunk });
          }
        } else if (part.type === "error") {
          const mapped = mapProviderError(part.error);
          errorCode = mapped.code;
          input.onEvent({
            type: "error",
            code: mapped.code,
            message: mapped.message,
          });
        }
        // Deliberately ignore reasoning/chain-of-thought stream parts.
      }

      try {
        const usageObj = (await result.totalUsage) as Record<string, unknown> | undefined;
        if (usageObj) {
          inputTokens = readOptionalNumber(usageObj.inputTokens ?? usageObj.promptTokens);
          outputTokens = readOptionalNumber(usageObj.outputTokens ?? usageObj.completionTokens);
          totalTokens =
            readOptionalNumber(usageObj.totalTokens) ??
            (inputTokens !== null && outputTokens !== null
              ? inputTokens + outputTokens
              : null);
        }
      } catch {
        // Provider may omit usage on interrupted streams; never invent values.
      }
    } catch (err) {
      const mapped = mapProviderError(err);
      errorCode = mapped.code;
      input.onEvent({
        type: "error",
        code: mapped.code,
        message: mapped.message,
      });
    } finally {
      clearTimeout(timeoutHandle);
      input.abortSignal?.removeEventListener("abort", onExternalAbort);
    }

    const durationMs = Date.now() - startTime;
    const usage: AgentUsageSummary = {
      modelName: input.modelName,
      inputTokens,
      outputTokens,
      totalTokens,
      durationMs,
      toolCallCount: executor.records.length,
      estimatedCostUsd: estimateCostUsd({
        modelName: input.modelName,
        inputTokens,
        outputTokens,
      }),
    };

    return {
      assistantText,
      toolRecords: executor.records,
      updatedContextState,
      usage,
      ...(errorCode ? { errorCode } : {}),
    };
  }
}
