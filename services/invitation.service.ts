import crypto from "node:crypto";
import { clerkClient } from "@clerk/nextjs/server";
import { externalChatPrisma as prisma } from "@/lib/external-chat-prisma";
import { hasEmailProviderConfigured, sendFriendInvitationEmail } from "@/lib/email";
import { requestConnection } from "@/services/external-chat/connections.service";
import { ensureExternalChatUser } from "@/services/external-chat/user.service";
import { AppUser } from "@/services/user.service";

export const INVITE_TOKEN_COOKIE = "aiconnect_invite_token";

const EMAIL_INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const REFERRAL_LINK_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type InvitationDisplayStatus = "pending" | "accepted" | "expired" | "revoked";

export type SerializedInvitation = {
  id: string;
  kind: "email" | "referral" | "referral_claim";
  email: string | null;
  token: string;
  inviteUrl: string;
  status: InvitationDisplayStatus;
  expiresAt: string;
  acceptedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
  recipient: {
    id: string;
    clerkId: string;
    name: string | null;
    email: string | null;
    imageUrl: string | null;
  } | null;
};

let schemaEnsurePromise: Promise<void> | null = null;

/** Ensures the user_invitations table exists before queries run (safe no-op if migrated). */
export async function ensureUserInvitationSchema(): Promise<void> {
  if (!schemaEnsurePromise) {
    schemaEnsurePromise = (async () => {
      await prisma.$executeRawUnsafe(`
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
      `);
      await prisma.$executeRawUnsafe(
        `CREATE UNIQUE INDEX IF NOT EXISTS "user_invitations_token_key" ON "user_invitations"("token");`
      );
      await prisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "idx_user_invitations_inviter_created" ON "user_invitations"("inviter_id", "created_at");`
      );
      await prisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "idx_user_invitations_email_status" ON "user_invitations"("email", "status");`
      );
      await prisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "idx_user_invitations_recipient" ON "user_invitations"("recipient_id");`
      );
      await prisma.$executeRawUnsafe(`
        DO $$
        BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM pg_constraint WHERE conname = 'user_invitations_inviter_id_fkey'
          ) THEN
            ALTER TABLE "user_invitations" ADD CONSTRAINT "user_invitations_inviter_id_fkey"
            FOREIGN KEY ("inviter_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
          END IF;
        END $$;
      `);
      await prisma.$executeRawUnsafe(`
        DO $$
        BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM pg_constraint WHERE conname = 'user_invitations_recipient_id_fkey'
          ) THEN
            ALTER TABLE "user_invitations" ADD CONSTRAINT "user_invitations_recipient_id_fkey"
            FOREIGN KEY ("recipient_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
          END IF;
        END $$;
      `);
    })().catch((err) => {
      schemaEnsurePromise = null;
      throw err;
    });
  }
  return schemaEnsurePromise;
}

export function generateSecureInviteToken(): string {
  return crypto.randomBytes(24).toString("base64url");
}

export function normalizeInviteEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidInviteEmail(email: string): boolean {
  return email.length > 0 && email.length <= 254 && EMAIL_REGEX.test(email);
}

export function resolveAppBaseUrl(origin?: string | null): string {
  const candidates = [origin, process.env.NEXT_PUBLIC_APP_URL, "http://localhost:3005"];
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      const url = new URL(candidate.trim());
      if ((url.protocol === "http:" || url.protocol === "https:") && !url.hostname.includes("0.0.0.0")) {
        return url.origin.replace(/\/+$/, "");
      }
    } catch {
      // Ignore malformed origins
    }
  }
  return "http://localhost:3005";
}

export function resolveRequestOrigin(
  headers: { get(name: string): string | null },
  fallbackOrigin?: string | null
): string {
  const forwardedHost = headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || headers.get("host")?.split(",")[0]?.trim();
  const forwardedProto = headers.get("x-forwarded-proto")?.split(",")[0]?.trim();

  if (host && !host.startsWith("0.0.0.0")) {
    const isLocal = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
    const proto = forwardedProto || (isLocal ? "http" : "https");
    return resolveAppBaseUrl(`${proto}://${host}`);
  }

  return resolveAppBaseUrl(fallbackOrigin);
}

export function buildInviteUrl(token: string, origin?: string | null): string {
  return `${resolveAppBaseUrl(origin)}/invite/${encodeURIComponent(token)}`;
}

export function resolveInvitationDisplayStatus(
  status: string,
  expiresAt: Date,
  now = new Date()
): InvitationDisplayStatus {
  if (status === "accepted") return "accepted";
  if (status === "revoked") return "revoked";
  if (status === "expired" || expiresAt.getTime() <= now.getTime()) return "expired";
  return "pending";
}

function getInviterDisplayName(user: { name: string | null; email: string | null }): string {
  return user.name?.trim() || user.email?.split("@")[0]?.trim() || "A friend";
}

function serializeInvitation(
  row: {
    id: string;
    kind: string;
    email: string | null;
    token: string;
    status: string;
    expiresAt: Date;
    acceptedAt: Date | null;
    revokedAt: Date | null;
    createdAt: Date;
    recipient?: {
      id: string;
      clerkId: string;
      name: string | null;
      email: string | null;
      imageUrl: string | null;
    } | null;
  },
  origin?: string | null
): SerializedInvitation {
  const kind =
    row.kind === "referral" || row.kind === "referral_claim" ? row.kind : "email";
  return {
    id: row.id,
    kind,
    email: row.email,
    token: row.token,
    inviteUrl: buildInviteUrl(row.token, origin),
    status: resolveInvitationDisplayStatus(row.status, row.expiresAt),
    expiresAt: row.expiresAt.toISOString(),
    acceptedAt: row.acceptedAt ? row.acceptedAt.toISOString() : null,
    revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    recipient: row.recipient || null,
  };
}

function extractClerkErrorMessage(err: unknown): string {
  const clerkErr = err as {
    errors?: Array<{ longMessage?: string; message?: string; code?: string }>;
    message?: string;
  } | null;
  return (
    clerkErr?.errors?.[0]?.longMessage ||
    clerkErr?.errors?.[0]?.message ||
    clerkErr?.message ||
    "Failed to send Clerk invitation"
  );
}

/** Returns the user's active referral link or generates a fresh unique one. */
export async function getOrCreateReferralLink(
  actor: AppUser,
  options?: { rotate?: boolean; origin?: string | null }
): Promise<SerializedInvitation> {
  await ensureUserInvitationSchema();
  const now = new Date();

  if (!options?.rotate) {
    const existing = await prisma.userInvitation.findFirst({
      where: {
        inviterId: actor.id,
        kind: "referral",
        status: "pending",
        expiresAt: { gt: now },
      },
      orderBy: { createdAt: "desc" },
    });
    if (existing) {
      return serializeInvitation(existing, options?.origin);
    }
  } else {
    await prisma.userInvitation.updateMany({
      where: {
        inviterId: actor.id,
        kind: "referral",
        status: "pending",
      },
      data: {
        status: "revoked",
        revokedAt: now,
      },
    });
  }

  const created = await prisma.userInvitation.create({
    data: {
      inviterId: actor.id,
      kind: "referral",
      email: null,
      token: generateSecureInviteToken(),
      status: "pending",
      expiresAt: new Date(Date.now() + REFERRAL_LINK_TTL_MS),
    },
  });

  return serializeInvitation(created, options?.origin);
}

/** Sends a personalized email invitation using Clerk's invitation API. */
export async function sendEmailInvitation(
  actor: AppUser,
  rawEmail: string,
  options?: { origin?: string | null }
): Promise<SerializedInvitation> {
  await ensureUserInvitationSchema();

  const email = normalizeInviteEmail(rawEmail);
  if (!isValidInviteEmail(email)) {
    throw new Error("Please enter a valid email address");
  }

  if (actor.email && actor.email.trim().toLowerCase() === email) {
    throw new Error("You cannot invite your own email address");
  }

  const now = new Date();

  // Expire any stale pending invitations for this inviter + email first
  await prisma.userInvitation.updateMany({
    where: {
      inviterId: actor.id,
      kind: "email",
      email,
      status: "pending",
      expiresAt: { lte: now },
    },
    data: { status: "expired" },
  });

  // Prevent duplicate pending email invitations
  const existingPending = await prisma.userInvitation.findFirst({
    where: {
      inviterId: actor.id,
      kind: "email",
      email,
      status: "pending",
      expiresAt: { gt: now },
    },
    select: { id: true },
  });
  if (existingPending) {
    throw new Error("A pending invitation has already been sent to this email address");
  }

  // Prevent inviting someone who is already a connected friend or has a pending request
  const targetUser = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    select: { id: true },
  });
  if (targetUser && targetUser.id !== actor.id) {
    const [left, right] = actor.id < targetUser.id ? [actor.id, targetUser.id] : [targetUser.id, actor.id];
    const existingConnection = await prisma.externalChatConnection.findFirst({
      where: { userAId: left, userBId: right, removedAt: null },
      select: { id: true },
    });
    if (existingConnection) {
      throw new Error("You are already connected with this user on AIConnect");
    }

    const existingReq = await prisma.externalChatConnectionRequest.findFirst({
      where: {
        status: "pending",
        OR: [
          { senderId: actor.id, receiverId: targetUser.id },
          { senderId: targetUser.id, receiverId: actor.id },
        ],
      },
      select: { id: true },
    });
    if (existingReq) {
      throw new Error("A friend request is already pending with this user");
    }
  }

  const inviterName = getInviterDisplayName(actor);
  const personalizedSubject = `${inviterName} invited you to join AIConnect!`;
  const token = generateSecureInviteToken();
  const inviteUrl = buildInviteUrl(token, options?.origin);
  const expiresAt = new Date(Date.now() + EMAIL_INVITE_TTL_MS);

  const client = await clerkClient();
  const customMailerReady = hasEmailProviderConfigured();
  let clerkInvitationId: string | null = null;

  try {
    const createdClerkInvite = await client.invitations.createInvitation({
      emailAddress: email,
      redirectUrl: inviteUrl,
      expiresInDays: 7,
      ignoreExisting: true,
      notify: !customMailerReady,
      publicMetadata: {
        inviterId: actor.id,
        inviterClerkId: actor.clerkId,
        inviterName,
        inviter_name: inviterName,
        inviteToken: token,
        inviteMessage: personalizedSubject,
      },
    });
    clerkInvitationId = createdClerkInvite.id;
  } catch (err) {
    const msg = extractClerkErrorMessage(err);
    throw new Error(msg);
  }

  // Send personalized "{{inviter.name}} invited you to join AIConnect!" email via configured mailer,
  // falling back to Clerk's built-in notification delivery if SMTP/Resend fails.
  if (customMailerReady) {
    try {
      await sendFriendInvitationEmail({
        to: email,
        inviterName,
        inviteUrl,
        expiresInDays: 7,
      });
    } catch (mailErr) {
      console.warn("[invitations] Custom email delivery failed, falling back to Clerk notify:", mailErr);
      if (clerkInvitationId) {
        await client.invitations.revokeInvitation(clerkInvitationId).catch(() => undefined);
      }
      const fallbackInvite = await client.invitations.createInvitation({
        emailAddress: email,
        redirectUrl: inviteUrl,
        expiresInDays: 7,
        ignoreExisting: true,
        notify: true,
        publicMetadata: {
          inviterId: actor.id,
          inviterClerkId: actor.clerkId,
          inviterName,
          inviter_name: inviterName,
          inviteToken: token,
          inviteMessage: personalizedSubject,
        },
      });
      clerkInvitationId = fallbackInvite.id;
    }
  }

  const saved = await prisma.userInvitation.create({
    data: {
      inviterId: actor.id,
      kind: "email",
      email,
      token,
      clerkInvitationId,
      status: "pending",
      expiresAt,
    },
    include: {
      recipient: {
        select: { id: true, clerkId: true, name: true, email: true, imageUrl: true },
      },
    },
  });

  return serializeInvitation(saved, options?.origin);
}

/** Lists the user's referral link, invitation history, and status counts. */
export async function listUserInvitations(
  actor: AppUser,
  options?: { origin?: string | null }
) {
  await ensureUserInvitationSchema();
  const now = new Date();

  await prisma.userInvitation.updateMany({
    where: {
      inviterId: actor.id,
      status: "pending",
      expiresAt: { lte: now },
    },
    data: { status: "expired" },
  });

  const [referralLink, rows] = await Promise.all([
    getOrCreateReferralLink(actor, { origin: options?.origin }),
    prisma.userInvitation.findMany({
      where: {
        inviterId: actor.id,
        kind: { in: ["email", "referral_claim"] },
      },
      include: {
        recipient: {
          select: { id: true, clerkId: true, name: true, email: true, imageUrl: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);

  const invitations = rows.map((row) => serializeInvitation(row, options?.origin));
  const stats = invitations.reduce(
    (acc, item) => {
      acc.total += 1;
      acc[item.status] += 1;
      return acc;
    },
    { total: 0, pending: 0, accepted: 0, expired: 0, revoked: 0 }
  );

  return {
    referralLink,
    invitations,
    stats,
    inviterName: getInviterDisplayName(actor),
  };
}

/** Revokes a pending invitation in Clerk (if linked) and marks it revoked in the database. */
export async function revokeUserInvitation(
  actor: AppUser,
  invitationId: string,
  options?: { origin?: string | null }
): Promise<SerializedInvitation> {
  await ensureUserInvitationSchema();

  const invitation = await prisma.userInvitation.findUnique({
    where: { id: invitationId },
    include: {
      recipient: {
        select: { id: true, clerkId: true, name: true, email: true, imageUrl: true },
      },
    },
  });

  if (!invitation || invitation.inviterId !== actor.id) {
    throw new Error("Invitation not found");
  }

  const currentStatus = resolveInvitationDisplayStatus(invitation.status, invitation.expiresAt);
  if (currentStatus !== "pending") {
    throw new Error(`Cannot revoke an invitation that is already ${currentStatus}`);
  }

  if (invitation.clerkInvitationId) {
    try {
      const client = await clerkClient();
      await client.invitations.revokeInvitation(invitation.clerkInvitationId);
    } catch (err) {
      const msg = extractClerkErrorMessage(err).toLowerCase();
      // Ignore already-revoked/accepted/not-found errors on Clerk's side so local state updates cleanly
      if (!msg.includes("revoked") && !msg.includes("accepted") && !msg.includes("not found")) {
        throw new Error(extractClerkErrorMessage(err));
      }
    }
  }

  const updated = await prisma.userInvitation.update({
    where: { id: invitation.id },
    data: {
      status: "revoked",
      revokedAt: new Date(),
    },
    include: {
      recipient: {
        select: { id: true, clerkId: true, name: true, email: true, imageUrl: true },
      },
    },
  });

  return serializeInvitation(updated, options?.origin);
}

export async function getInvitationPreviewByToken(token: string) {
  await ensureUserInvitationSchema();
  const cleanToken = token.trim();
  if (!cleanToken) {
    return { valid: false as const, reason: "not_found" as const };
  }

  const invitation = await prisma.userInvitation.findUnique({
    where: { token: cleanToken },
    include: {
      inviter: {
        select: { id: true, clerkId: true, name: true, email: true, imageUrl: true },
      },
    },
  });

  if (!invitation) {
    return { valid: false as const, reason: "not_found" as const };
  }

  if (invitation.status === "revoked") {
    return { valid: false as const, reason: "revoked" as const };
  }

  if (invitation.status === "expired" || invitation.expiresAt.getTime() <= Date.now()) {
    if (invitation.status === "pending") {
      await prisma.userInvitation.update({
        where: { id: invitation.id },
        data: { status: "expired" },
      });
    }
    return { valid: false as const, reason: "expired" as const };
  }

  if (invitation.kind === "email" && invitation.status === "accepted") {
    return { valid: false as const, reason: "already_accepted" as const };
  }

  return {
    valid: true as const,
    invitation: {
      id: invitation.id,
      kind: invitation.kind,
      email: invitation.email,
      token: invitation.token,
      inviterName: getInviterDisplayName(invitation.inviter),
      inviter: invitation.inviter,
    },
  };
}

async function createPendingFriendRequestFromInviter(
  inviter: {
    id: string;
    clerkId: string;
    name: string | null;
    email: string | null;
    imageUrl: string | null;
    role: string;
  },
  recipient: AppUser
) {
  if (inviter.id === recipient.id) return false;

  const [left, right] =
    inviter.id < recipient.id ? [inviter.id, recipient.id] : [recipient.id, inviter.id];
  const existingConnection = await prisma.externalChatConnection.findFirst({
    where: { userAId: left, userBId: right, removedAt: null },
    select: { id: true },
  });
  if (existingConnection) return false;

  // Preserve the requirement: pending friend request from inviter -> recipient that recipient must accept before chatting
  const existingReverse = await prisma.externalChatConnectionRequest.findFirst({
    where: {
      senderId: recipient.id,
      receiverId: inviter.id,
      status: "pending",
    },
    select: { id: true },
  });
  if (existingReverse) return true;

  try {
    await requestConnection(
      {
        id: inviter.id,
        clerkId: inviter.clerkId,
        name: inviter.name,
        email: inviter.email,
        imageUrl: inviter.imageUrl,
        role: inviter.role || "user",
      },
      recipient.clerkId,
      "Invited you to join AIConnect"
    );
    return true;
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : "";
    if (msg.includes("already connected")) return false;
    throw err;
  }
}

/**
 * Claims an invitation by explicit token and/or matching verified recipient email,
 * creating a pending Friend Request from inviter -> recipient using the existing connection service.
 */
export async function claimInvitationForClerkUser(
  recipientClerkId: string,
  options?: { token?: string | null }
): Promise<{ claimedCount: number; friendRequestCreated: boolean }> {
  await ensureUserInvitationSchema();

  const recipient = await ensureExternalChatUser(recipientClerkId);
  const now = new Date();
  const candidates: Array<{
    id: string;
    inviterId: string;
    kind: string;
    email: string | null;
    status: string;
    expiresAt: Date;
    inviter: {
      id: string;
      clerkId: string;
      name: string | null;
      email: string | null;
      imageUrl: string | null;
      role: string;
    };
  }> = [];

  const seenIds = new Set<string>();
  const cleanToken = options?.token?.trim();

  if (cleanToken) {
    const byToken = await prisma.userInvitation.findUnique({
      where: { token: cleanToken },
      include: {
        inviter: {
          select: { id: true, clerkId: true, name: true, email: true, imageUrl: true, role: true },
        },
      },
    });
    if (byToken) {
      candidates.push(byToken);
      seenIds.add(byToken.id);
    }
  }

  if (recipient.email) {
    const byEmail = await prisma.userInvitation.findMany({
      where: {
        kind: "email",
        email: recipient.email.trim().toLowerCase(),
        status: "pending",
        expiresAt: { gt: now },
      },
      include: {
        inviter: {
          select: { id: true, clerkId: true, name: true, email: true, imageUrl: true, role: true },
        },
      },
      take: 20,
    });
    for (const row of byEmail) {
      if (!seenIds.has(row.id)) {
        candidates.push(row);
        seenIds.add(row.id);
      }
    }
  }

  let claimedCount = 0;
  let friendRequestCreated = false;

  for (const inv of candidates) {
    if (inv.status === "revoked") continue;
    if (inv.status === "expired" || inv.expiresAt.getTime() <= now.getTime()) {
      if (inv.status === "pending") {
        await prisma.userInvitation.update({
          where: { id: inv.id },
          data: { status: "expired" },
        });
      }
      continue;
    }

    if (inv.inviterId === recipient.id) continue;

    if (inv.kind === "email") {
      if (inv.status === "accepted") continue;

      const createdReq = await createPendingFriendRequestFromInviter(inv.inviter, recipient);
      if (createdReq) friendRequestCreated = true;

      await prisma.userInvitation.update({
        where: { id: inv.id },
        data: {
          status: "accepted",
          recipientId: recipient.id,
          acceptedAt: now,
        },
      });
      claimedCount += 1;
    } else if (inv.kind === "referral") {
      const createdReq = await createPendingFriendRequestFromInviter(inv.inviter, recipient);
      if (createdReq) friendRequestCreated = true;

      // Record an accepted referral_claim history item once per inviter+recipient pair
      const existingClaim = await prisma.userInvitation.findFirst({
        where: {
          inviterId: inv.inviterId,
          recipientId: recipient.id,
          kind: "referral_claim",
        },
        select: { id: true },
      });
      if (!existingClaim) {
        await prisma.userInvitation.create({
          data: {
            inviterId: inv.inviterId,
            recipientId: recipient.id,
            kind: "referral_claim",
            email: recipient.email?.toLowerCase() || null,
            token: generateSecureInviteToken(),
            status: "accepted",
            expiresAt: inv.expiresAt,
            acceptedAt: now,
          },
        });
      }
      claimedCount += 1;
    }
  }

  return { claimedCount, friendRequestCreated };
}
