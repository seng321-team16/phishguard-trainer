-- CreateEnum
CREATE TYPE "Difficulty" AS ENUM ('easy', 'medium', 'hard');

-- CreateEnum
CREATE TYPE "Verdict" AS ENUM ('phishing', 'legitimate');

-- CreateEnum
CREATE TYPE "IndicatorCode" AS ENUM ('sender_domain_mismatch', 'urgent_language', 'suspicious_link', 'credential_request', 'unexpected_attachment', 'generic_greeting', 'spelling_grammar', 'too_good_to_be_true', 'mismatched_reply_to');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('created', 'in_progress', 'completed');

-- CreateEnum
CREATE TYPE "AuditAction" AS ENUM ('create', 'update', 'delete');

-- CreateTable
CREATE TABLE "scenarios" (
    "id" UUID NOT NULL,
    "subject" VARCHAR(200) NOT NULL,
    "sender_name" VARCHAR(100) NOT NULL,
    "sender_address" VARCHAR(254) NOT NULL,
    "reply_to" VARCHAR(254),
    "body" VARCHAR(5000) NOT NULL,
    "displayed_links" JSONB NOT NULL DEFAULT '[]',
    "is_phishing" BOOLEAN NOT NULL,
    "indicators" "IndicatorCode"[],
    "difficulty" "Difficulty" NOT NULL,
    "explanation" VARCHAR(2000) NOT NULL,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "scenarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "training_sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "status" "SessionStatus" NOT NULL DEFAULT 'created',
    "scenario_count" INTEGER NOT NULL,
    "correct_count" INTEGER,
    "score" INTEGER,
    "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(3),

    CONSTRAINT "training_sessions_pkey" PRIMARY KEY ("id"),
    -- The three CHECK constraints are added by hand (Prisma has no syntax for CHECK).
    -- Limits of the contract (FR-29, FR-39).
    CONSTRAINT "training_sessions_scenario_count_check" CHECK ("scenario_count" BETWEEN 1 AND 20),
    CONSTRAINT "training_sessions_score_check" CHECK ("score" BETWEEN 0 AND 100),
    -- A result exists exactly when the session is completed (FR-40, D-04): status and the
    -- three result columns can only change together.
    CONSTRAINT "training_sessions_result_check" CHECK (
        ("status" = 'completed' AND "completed_at" IS NOT NULL AND "correct_count" IS NOT NULL AND "score" IS NOT NULL)
        OR
        ("status" <> 'completed' AND "completed_at" IS NULL AND "correct_count" IS NULL AND "score" IS NULL)
    )
);

-- CreateTable
CREATE TABLE "session_items" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "scenario_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "session_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "answers" (
    "id" UUID NOT NULL,
    "session_item_id" UUID NOT NULL,
    "verdict" "Verdict" NOT NULL,
    "flagged_indicators" "IndicatorCode"[],
    "is_correct" BOOLEAN NOT NULL,
    "points_awarded" INTEGER NOT NULL,
    "answered_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "answers_pkey" PRIMARY KEY ("id"),
    -- Added by hand (Prisma has no syntax for CHECK): limit of the contract.
    CONSTRAINT "answers_points_awarded_check" CHECK ("points_awarded" >= 0)
);

-- CreateTable
CREATE TABLE "audit_events" (
    "id" UUID NOT NULL,
    "actor_id" UUID NOT NULL,
    "scenario_id" UUID NOT NULL,
    "action" "AuditAction" NOT NULL,
    "changed_fields" TEXT[],
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "scenarios_difficulty_idx" ON "scenarios"("difficulty");

-- CreateIndex
CREATE INDEX "training_sessions_user_id_completed_at_idx" ON "training_sessions"("user_id", "completed_at");

-- CreateIndex
CREATE INDEX "session_items_scenario_id_idx" ON "session_items"("scenario_id");

-- CreateIndex
CREATE UNIQUE INDEX "session_items_session_id_scenario_id_key" ON "session_items"("session_id", "scenario_id");

-- CreateIndex
CREATE UNIQUE INDEX "session_items_session_id_position_key" ON "session_items"("session_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "answers_session_item_id_key" ON "answers"("session_item_id");

-- CreateIndex
CREATE INDEX "audit_events_scenario_id_idx" ON "audit_events"("scenario_id");

-- AddForeignKey
ALTER TABLE "scenarios" ADD CONSTRAINT "scenarios_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_sessions" ADD CONSTRAINT "training_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_items" ADD CONSTRAINT "session_items_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "training_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_items" ADD CONSTRAINT "session_items_scenario_id_fkey" FOREIGN KEY ("scenario_id") REFERENCES "scenarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "answers" ADD CONSTRAINT "answers_session_item_id_fkey" FOREIGN KEY ("session_item_id") REFERENCES "session_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_scenario_id_fkey" FOREIGN KEY ("scenario_id") REFERENCES "scenarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
