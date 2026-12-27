-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "VegType" AS ENUM ('veg', 'egg', 'nonveg');

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('USER', 'ADMIN');

-- CreateEnum
CREATE TYPE "Diet" AS ENUM ('VEG', 'JAIN', 'EGGETARIAN', 'NONVEG');

-- CreateEnum
CREATE TYPE "AddressLabel" AS ENUM ('HOME', 'WORK', 'OTHER');

-- CreateEnum
CREATE TYPE "CartStatus" AS ENUM ('ACTIVE', 'CHECKED_OUT', 'ABANDONED');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ConversationRole" AS ENUM ('USER', 'ASSISTANT', 'TOOL');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('ORDER_PLACED', 'ORDER_ACCEPTED', 'ORDER_PREPARING', 'ORDER_OUT_FOR_DELIVERY', 'ORDER_DELIVERED', 'ORDER_CANCELLED');

-- CreateTable
CREATE TABLE "restaurants" (
    "id" VARCHAR(10) NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "city" VARCHAR(100) NOT NULL,
    "cuisine" VARCHAR(150) NOT NULL,
    "description" TEXT NOT NULL,
    "latitude" DECIMAL(10,7) NOT NULL,
    "longitude" DECIMAL(10,7) NOT NULL,
    "rating" DECIMAL(3,2) NOT NULL,
    "open_hours" JSONB NOT NULL,
    "is_open" BOOLEAN NOT NULL,
    "price_band" SMALLINT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "restaurants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dishes" (
    "id" VARCHAR(10) NOT NULL,
    "restaurant_id" VARCHAR(10) NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "veg_type" "VegType" NOT NULL,
    "jain_friendly" BOOLEAN NOT NULL,
    "spice_level" SMALLINT NOT NULL,
    "allergens" JSONB NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,
    "prep_minutes" INTEGER NOT NULL,
    "rating" DECIMAL(3,2) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "dishes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evaluation_intents" (
    "id" INTEGER NOT NULL,
    "profile" JSONB NOT NULL,
    "request_text" TEXT NOT NULL,
    "expected_outcome" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "evaluation_intents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dataset_imports" (
    "id" BIGSERIAL NOT NULL,
    "dataset_version" VARCHAR(50) NOT NULL,
    "source_filename" VARCHAR(255) NOT NULL,
    "record_type" VARCHAR(50) NOT NULL,
    "total_records" INTEGER NOT NULL,
    "successful_records" INTEGER NOT NULL,
    "failed_records" INTEGER NOT NULL,
    "status" VARCHAR(30) NOT NULL,
    "checksum" VARCHAR(128) NOT NULL,
    "started_at" TIMESTAMPTZ(3) NOT NULL,
    "completed_at" TIMESTAMPTZ(3),
    "error_report" JSONB,

    CONSTRAINT "dataset_imports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" VARCHAR(36) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "full_name" VARCHAR(255) NOT NULL,
    "phone_number" VARCHAR(32),
    "role" "UserRole" NOT NULL DEFAULT 'USER',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "email_verified" BOOLEAN NOT NULL DEFAULT false,
    "is_evaluation_user" BOOLEAN NOT NULL DEFAULT false,
    "last_login_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_profiles" (
    "id" VARCHAR(36) NOT NULL,
    "user_id" VARCHAR(36) NOT NULL,
    "diet" "Diet" NOT NULL DEFAULT 'VEG',
    "allergens" JSONB NOT NULL,
    "preferred_city" VARCHAR(100),
    "budget" DECIMAL(10,2),
    "spice_preference" SMALLINT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "user_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "addresses" (
    "id" VARCHAR(36) NOT NULL,
    "user_id" VARCHAR(36) NOT NULL,
    "label" "AddressLabel" NOT NULL,
    "recipient_name" VARCHAR(255) NOT NULL,
    "phone_number" VARCHAR(32) NOT NULL,
    "address_line_1" VARCHAR(255) NOT NULL,
    "address_line_2" VARCHAR(255),
    "landmark" VARCHAR(255),
    "city" VARCHAR(100) NOT NULL,
    "state" VARCHAR(100) NOT NULL,
    "postal_code" VARCHAR(20) NOT NULL,
    "country" VARCHAR(100) NOT NULL DEFAULT 'India',
    "latitude" DECIMAL(10,7),
    "longitude" DECIMAL(10,7),
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "addresses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" VARCHAR(36) NOT NULL,
    "user_id" VARCHAR(36) NOT NULL,
    "token_hash" VARCHAR(64) NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "revoked_at" TIMESTAMPTZ(3),
    "replaced_by_token_hash" VARCHAR(64),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "user_agent" VARCHAR(512),
    "ip_address" VARCHAR(45),

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "carts" (
    "id" VARCHAR(36) NOT NULL,
    "user_id" VARCHAR(36) NOT NULL,
    "active_user_id" VARCHAR(36),
    "restaurant_id" VARCHAR(10) NOT NULL,
    "status" "CartStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "carts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cart_items" (
    "id" VARCHAR(36) NOT NULL,
    "cart_id" VARCHAR(36) NOT NULL,
    "dish_id" VARCHAR(10) NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unit_price" DECIMAL(10,2) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cart_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_confirmations" (
    "id" VARCHAR(36) NOT NULL,
    "confirmation_id_hash" VARCHAR(64) NOT NULL,
    "user_id" VARCHAR(36) NOT NULL,
    "cart_id" VARCHAR(36) NOT NULL,
    "restaurant_id" VARCHAR(10) NOT NULL,
    "delivery_address_id" VARCHAR(36) NOT NULL,
    "pricing_snapshot" JSONB NOT NULL,
    "cart_snapshot" JSONB NOT NULL,
    "address_snapshot" JSONB NOT NULL,
    "special_instructions" TEXT,
    "estimated_delivery_minutes" INTEGER,
    "requires_high_value_approval" BOOLEAN NOT NULL DEFAULT false,
    "high_value_approved_at" TIMESTAMPTZ(3),
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "consumed_at" TIMESTAMPTZ(3),
    "revoked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_confirmations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" VARCHAR(36) NOT NULL,
    "order_number" VARCHAR(32) NOT NULL,
    "user_id" VARCHAR(36) NOT NULL,
    "restaurant_id" VARCHAR(10) NOT NULL,
    "delivery_address_id" VARCHAR(36) NOT NULL,
    "delivery_address_snapshot" JSONB NOT NULL,
    "confirmation_id" VARCHAR(36) NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'PLACED',
    "subtotal" DECIMAL(10,2) NOT NULL,
    "delivery_fee" DECIMAL(10,2) NOT NULL,
    "platform_fee" DECIMAL(10,2) NOT NULL,
    "tax" DECIMAL(10,2) NOT NULL,
    "discount" DECIMAL(10,2) NOT NULL,
    "total" DECIMAL(10,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "special_instructions" TEXT,
    "estimated_delivery_minutes" INTEGER,
    "simulator_next_transition_at" TIMESTAMPTZ(3),
    "placed_at" TIMESTAMPTZ(3) NOT NULL,
    "accepted_at" TIMESTAMPTZ(3),
    "preparing_at" TIMESTAMPTZ(3),
    "out_for_delivery_at" TIMESTAMPTZ(3),
    "delivered_at" TIMESTAMPTZ(3),
    "cancelled_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_items" (
    "id" VARCHAR(36) NOT NULL,
    "order_id" VARCHAR(36) NOT NULL,
    "dish_id" VARCHAR(10) NOT NULL,
    "dish_name_snapshot" VARCHAR(255) NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unit_price_snapshot" DECIMAL(10,2) NOT NULL,
    "item_subtotal" DECIMAL(10,2) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_status_history" (
    "id" VARCHAR(36) NOT NULL,
    "order_id" VARCHAR(36) NOT NULL,
    "previous_status" "OrderStatus",
    "new_status" "OrderStatus" NOT NULL,
    "description" VARCHAR(500) NOT NULL,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_cancellations" (
    "id" VARCHAR(36) NOT NULL,
    "order_id" VARCHAR(36) NOT NULL,
    "user_id" VARCHAR(36) NOT NULL,
    "reason" VARCHAR(500) NOT NULL,
    "cancelled_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "order_cancellations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversations" (
    "id" VARCHAR(36) NOT NULL,
    "user_id" VARCHAR(36) NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "context_state" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversation_messages" (
    "id" VARCHAR(36) NOT NULL,
    "conversation_id" VARCHAR(36) NOT NULL,
    "role" "ConversationRole" NOT NULL,
    "content" TEXT NOT NULL,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "conversation_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_usage_records" (
    "id" VARCHAR(36) NOT NULL,
    "user_id" VARCHAR(36) NOT NULL,
    "conversation_id" VARCHAR(36),
    "model_name" VARCHAR(120) NOT NULL,
    "input_tokens" INTEGER,
    "output_tokens" INTEGER,
    "total_tokens" INTEGER,
    "duration_ms" INTEGER NOT NULL,
    "tool_call_count" INTEGER NOT NULL,
    "estimated_cost_usd" DECIMAL(12,6),
    "status" VARCHAR(30) NOT NULL,
    "error_code" VARCHAR(80),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "agent_usage_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" VARCHAR(36) NOT NULL,
    "user_id" VARCHAR(36) NOT NULL,
    "order_id" VARCHAR(36) NOT NULL,
    "type" "NotificationType" NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "message" VARCHAR(500) NOT NULL,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "event_key" VARCHAR(128) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "read_at" TIMESTAMPTZ(3),

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evaluation_runs" (
    "id" VARCHAR(36) NOT NULL,
    "run_name" VARCHAR(180) NOT NULL,
    "environment" VARCHAR(50) NOT NULL,
    "model" VARCHAR(120) NOT NULL,
    "dataset_version" VARCHAR(50) NOT NULL,
    "status" VARCHAR(30) NOT NULL,
    "total_intents" INTEGER NOT NULL,
    "passed" INTEGER NOT NULL DEFAULT 0,
    "failed" INTEGER NOT NULL DEFAULT 0,
    "errored" INTEGER NOT NULL DEFAULT 0,
    "skipped" INTEGER NOT NULL DEFAULT 0,
    "started_at" TIMESTAMPTZ(3) NOT NULL,
    "completed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "evaluation_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evaluation_case_results" (
    "id" VARCHAR(36) NOT NULL,
    "evaluation_run_id" VARCHAR(36) NOT NULL,
    "intent_id" INTEGER NOT NULL,
    "category" VARCHAR(60) NOT NULL,
    "status" VARCHAR(20) NOT NULL,
    "expected_outcome" JSONB NOT NULL,
    "actual_outcome" JSONB NOT NULL,
    "success" BOOLEAN NOT NULL,
    "latency_ms" INTEGER NOT NULL,
    "mcp_call_count" INTEGER NOT NULL,
    "input_tokens" INTEGER,
    "output_tokens" INTEGER,
    "estimated_cost" DECIMAL(12,6),
    "failure_reason" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "evaluation_case_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evaluation_tool_traces" (
    "id" VARCHAR(36) NOT NULL,
    "evaluation_case_result_id" VARCHAR(36) NOT NULL,
    "tool_name" VARCHAR(80) NOT NULL,
    "sanitized_arguments" JSONB,
    "sanitized_result" JSONB,
    "execution_time_ms" INTEGER NOT NULL,
    "success" BOOLEAN NOT NULL,
    "error_category" VARCHAR(80),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "evaluation_tool_traces_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evaluation_violations" (
    "id" VARCHAR(36) NOT NULL,
    "evaluation_case_result_id" VARCHAR(36) NOT NULL,
    "violation_type" VARCHAR(60) NOT NULL,
    "severity" VARCHAR(20) NOT NULL,
    "description" VARCHAR(500) NOT NULL,
    "evidence" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "evaluation_violations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_restaurants_city" ON "restaurants"("city");

-- CreateIndex
CREATE INDEX "idx_restaurants_is_open" ON "restaurants"("is_open");

-- CreateIndex
CREATE INDEX "idx_restaurants_rating" ON "restaurants"("rating");

-- CreateIndex
CREATE INDEX "idx_restaurants_cuisine" ON "restaurants"("cuisine");

-- CreateIndex
CREATE INDEX "idx_restaurants_city_open_rating" ON "restaurants"("city", "is_open", "rating");

-- CreateIndex
CREATE INDEX "idx_dishes_restaurant_id" ON "dishes"("restaurant_id");

-- CreateIndex
CREATE INDEX "idx_dishes_veg_type" ON "dishes"("veg_type");

-- CreateIndex
CREATE INDEX "idx_dishes_jain_friendly" ON "dishes"("jain_friendly");

-- CreateIndex
CREATE INDEX "idx_dishes_spice_level" ON "dishes"("spice_level");

-- CreateIndex
CREATE INDEX "idx_dishes_price" ON "dishes"("price");

-- CreateIndex
CREATE INDEX "idx_dishes_rating" ON "dishes"("rating");

-- CreateIndex
CREATE INDEX "idx_dishes_restaurant_veg_price" ON "dishes"("restaurant_id", "veg_type", "price");

-- CreateIndex
CREATE INDEX "idx_dataset_imports_version_type_status" ON "dataset_imports"("dataset_version", "record_type", "status");

-- CreateIndex
CREATE INDEX "idx_dataset_imports_checksum" ON "dataset_imports"("checksum");

-- CreateIndex
CREATE UNIQUE INDEX "uq_users_email" ON "users"("email");

-- CreateIndex
CREATE INDEX "idx_users_role" ON "users"("role");

-- CreateIndex
CREATE INDEX "idx_users_is_active" ON "users"("is_active");

-- CreateIndex
CREATE INDEX "idx_users_is_evaluation_user" ON "users"("is_evaluation_user");

-- CreateIndex
CREATE UNIQUE INDEX "uq_user_profiles_user_id" ON "user_profiles"("user_id");

-- CreateIndex
CREATE INDEX "idx_user_profiles_diet" ON "user_profiles"("diet");

-- CreateIndex
CREATE INDEX "idx_user_profiles_preferred_city" ON "user_profiles"("preferred_city");

-- CreateIndex
CREATE INDEX "idx_addresses_user_id" ON "addresses"("user_id");

-- CreateIndex
CREATE INDEX "idx_addresses_user_default" ON "addresses"("user_id", "is_default");

-- CreateIndex
CREATE UNIQUE INDEX "uq_refresh_tokens_token_hash" ON "refresh_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "idx_refresh_tokens_user_id" ON "refresh_tokens"("user_id");

-- CreateIndex
CREATE INDEX "idx_refresh_tokens_expires_at" ON "refresh_tokens"("expires_at");

-- CreateIndex
CREATE INDEX "idx_refresh_tokens_revoked_at" ON "refresh_tokens"("revoked_at");

-- CreateIndex
CREATE UNIQUE INDEX "uq_carts_active_user_id" ON "carts"("active_user_id");

-- CreateIndex
CREATE INDEX "idx_carts_user_id" ON "carts"("user_id");

-- CreateIndex
CREATE INDEX "idx_carts_status" ON "carts"("status");

-- CreateIndex
CREATE INDEX "idx_carts_restaurant_id" ON "carts"("restaurant_id");

-- CreateIndex
CREATE INDEX "idx_carts_user_status" ON "carts"("user_id", "status");

-- CreateIndex
CREATE INDEX "idx_cart_items_cart_id" ON "cart_items"("cart_id");

-- CreateIndex
CREATE INDEX "idx_cart_items_dish_id" ON "cart_items"("dish_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_cart_items_cart_dish" ON "cart_items"("cart_id", "dish_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_order_confirmations_hash" ON "order_confirmations"("confirmation_id_hash");

-- CreateIndex
CREATE INDEX "idx_order_confirmations_user_id" ON "order_confirmations"("user_id");

-- CreateIndex
CREATE INDEX "idx_order_confirmations_cart_id" ON "order_confirmations"("cart_id");

-- CreateIndex
CREATE INDEX "idx_order_confirmations_expires_at" ON "order_confirmations"("expires_at");

-- CreateIndex
CREATE INDEX "idx_order_confirmations_user_expires" ON "order_confirmations"("user_id", "expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "uq_orders_order_number" ON "orders"("order_number");

-- CreateIndex
CREATE UNIQUE INDEX "uq_orders_confirmation_id" ON "orders"("confirmation_id");

-- CreateIndex
CREATE INDEX "idx_orders_user_id" ON "orders"("user_id");

-- CreateIndex
CREATE INDEX "idx_orders_restaurant_id" ON "orders"("restaurant_id");

-- CreateIndex
CREATE INDEX "idx_orders_status" ON "orders"("status");

-- CreateIndex
CREATE INDEX "idx_orders_placed_at" ON "orders"("placed_at");

-- CreateIndex
CREATE INDEX "idx_orders_user_placed" ON "orders"("user_id", "placed_at");

-- CreateIndex
CREATE INDEX "idx_orders_simulator_due" ON "orders"("status", "simulator_next_transition_at");

-- CreateIndex
CREATE INDEX "idx_order_items_order_id" ON "order_items"("order_id");

-- CreateIndex
CREATE INDEX "idx_order_items_dish_id" ON "order_items"("dish_id");

-- CreateIndex
CREATE INDEX "idx_order_status_history_order_created" ON "order_status_history"("order_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "uq_order_cancellations_order_id" ON "order_cancellations"("order_id");

-- CreateIndex
CREATE INDEX "idx_order_cancellations_user_id" ON "order_cancellations"("user_id");

-- CreateIndex
CREATE INDEX "idx_conversations_user_updated" ON "conversations"("user_id", "updated_at");

-- CreateIndex
CREATE INDEX "idx_conversation_messages_conv_created" ON "conversation_messages"("conversation_id", "created_at");

-- CreateIndex
CREATE INDEX "idx_agent_usage_user_created" ON "agent_usage_records"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "idx_agent_usage_conversation_id" ON "agent_usage_records"("conversation_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_notifications_event_key" ON "notifications"("event_key");

-- CreateIndex
CREATE INDEX "idx_notifications_user_read_created" ON "notifications"("user_id", "is_read", "created_at");

-- CreateIndex
CREATE INDEX "idx_notifications_order_id" ON "notifications"("order_id");

-- CreateIndex
CREATE INDEX "idx_eval_runs_status_started" ON "evaluation_runs"("status", "started_at");

-- CreateIndex
CREATE INDEX "idx_eval_runs_dataset_version" ON "evaluation_runs"("dataset_version");

-- CreateIndex
CREATE INDEX "idx_eval_cases_run_intent" ON "evaluation_case_results"("evaluation_run_id", "intent_id");

-- CreateIndex
CREATE INDEX "idx_eval_cases_status" ON "evaluation_case_results"("status");

-- CreateIndex
CREATE INDEX "idx_eval_traces_case_id" ON "evaluation_tool_traces"("evaluation_case_result_id");

-- CreateIndex
CREATE INDEX "idx_eval_traces_tool_name" ON "evaluation_tool_traces"("tool_name");

-- CreateIndex
CREATE INDEX "idx_eval_violations_case_id" ON "evaluation_violations"("evaluation_case_result_id");

-- CreateIndex
CREATE INDEX "idx_eval_violations_type_severity" ON "evaluation_violations"("violation_type", "severity");

-- AddForeignKey
ALTER TABLE "dishes" ADD CONSTRAINT "fk_dishes_restaurant" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_profiles" ADD CONSTRAINT "fk_user_profiles_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "addresses" ADD CONSTRAINT "fk_addresses_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "fk_refresh_tokens_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "carts" ADD CONSTRAINT "fk_carts_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "carts" ADD CONSTRAINT "fk_carts_restaurant" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cart_items" ADD CONSTRAINT "fk_cart_items_cart" FOREIGN KEY ("cart_id") REFERENCES "carts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cart_items" ADD CONSTRAINT "fk_cart_items_dish" FOREIGN KEY ("dish_id") REFERENCES "dishes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_confirmations" ADD CONSTRAINT "fk_order_confirmations_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_confirmations" ADD CONSTRAINT "fk_order_confirmations_cart" FOREIGN KEY ("cart_id") REFERENCES "carts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_confirmations" ADD CONSTRAINT "fk_order_confirmations_restaurant" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_confirmations" ADD CONSTRAINT "fk_order_confirmations_address" FOREIGN KEY ("delivery_address_id") REFERENCES "addresses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "fk_orders_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "fk_orders_restaurant" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "fk_orders_address" FOREIGN KEY ("delivery_address_id") REFERENCES "addresses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "fk_orders_confirmation" FOREIGN KEY ("confirmation_id") REFERENCES "order_confirmations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "fk_order_items_order" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "fk_order_items_dish" FOREIGN KEY ("dish_id") REFERENCES "dishes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_status_history" ADD CONSTRAINT "fk_order_status_history_order" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_cancellations" ADD CONSTRAINT "fk_order_cancellations_order" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_cancellations" ADD CONSTRAINT "fk_order_cancellations_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "fk_conversations_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_messages" ADD CONSTRAINT "fk_conversation_messages_conversation" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_usage_records" ADD CONSTRAINT "fk_agent_usage_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_usage_records" ADD CONSTRAINT "fk_agent_usage_conversation" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "fk_notifications_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "fk_notifications_order" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluation_case_results" ADD CONSTRAINT "fk_eval_cases_run" FOREIGN KEY ("evaluation_run_id") REFERENCES "evaluation_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluation_tool_traces" ADD CONSTRAINT "fk_eval_traces_case" FOREIGN KEY ("evaluation_case_result_id") REFERENCES "evaluation_case_results"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluation_violations" ADD CONSTRAINT "fk_eval_violations_case" FOREIGN KEY ("evaluation_case_result_id") REFERENCES "evaluation_case_results"("id") ON DELETE CASCADE ON UPDATE CASCADE;

