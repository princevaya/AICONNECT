-- CreateTable
CREATE TABLE IF NOT EXISTS "user_invitations" (
    "id" TEXT NOT NULL,
    "inviter_id" TEXT NOT NULL,
    "recipient_id" TEXT,
    "kind" TEXT NOT NULL DEFAULT 'email',
    "email" TEXT,
    "token" TEXT NOT NULL,
    "clerk_invitation_id" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "expires_at" TIMESTAMP(3) NOT NULL,
    "accepted_at" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_invitations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "user_invitations_token_key" ON "user_invitations"("token");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_user_invitations_inviter_created" ON "user_invitations"("inviter_id", "created_at");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_user_invitations_email_status" ON "user_invitations"("email", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_user_invitations_recipient" ON "user_invitations"("recipient_id");

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'user_invitations_inviter_id_fkey'
    ) THEN
        ALTER TABLE "user_invitations" ADD CONSTRAINT "user_invitations_inviter_id_fkey"
        FOREIGN KEY ("inviter_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'user_invitations_recipient_id_fkey'
    ) THEN
        ALTER TABLE "user_invitations" ADD CONSTRAINT "user_invitations_recipient_id_fkey"
        FOREIGN KEY ("recipient_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;
