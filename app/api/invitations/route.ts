import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { parseJson, toError } from "@/app/api/external-chat/_utils";
import { ensureExternalChatUser } from "@/services/external-chat/user.service";
import {
  getOrCreateReferralLink,
  listUserInvitations,
  resolveRequestOrigin,
  sendEmailInvitation,
} from "@/services/invitation.service";
import { enforceRateLimit } from "@/services/rate-limit.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await ensureExternalChatUser(userId);
    const origin = resolveRequestOrigin(req.headers, req.nextUrl.origin);
    const data = await listUserInvitations(user, { origin });
    return NextResponse.json(data);
  } catch (error) {
    return toError(error, "Failed to load invitations");
  }
}

export async function POST(req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await parseJson<{
      action?: "email" | "generate_link";
      email?: string;
      rotate?: boolean;
    }>(req);

    if (!body) {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }

    const user = await ensureExternalChatUser(userId);
    const origin = resolveRequestOrigin(req.headers, req.nextUrl.origin);
    const action = body.action || (body.email ? "email" : "generate_link");

    if (action === "generate_link") {
      const limit = await enforceRateLimit({
        routeKey: "external-chat:invite-link",
        subjectKey: user.id,
        userId: user.id,
        limit: Number(process.env.INVITE_LINK_RATE_LIMIT_PER_HOUR || 20),
        windowMs: 60 * 60 * 1000,
      });
      if (!limit.allowed) {
        return NextResponse.json(
          { error: "Too many referral link requests. Please try again later." },
          { status: 429 }
        );
      }

      const referralLink = await getOrCreateReferralLink(user, {
        rotate: Boolean(body.rotate),
        origin,
      });
      return NextResponse.json({ referralLink }, { status: 201 });
    }

    const rawEmail = body.email?.trim() || "";
    if (!rawEmail) {
      return NextResponse.json({ error: "Email address is required" }, { status: 400 });
    }

    const limit = await enforceRateLimit({
      routeKey: "external-chat:invite-email",
      subjectKey: user.id,
      userId: user.id,
      limit: Number(process.env.INVITE_EMAIL_RATE_LIMIT_PER_HOUR || 15),
      windowMs: 60 * 60 * 1000,
    });
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Invitation rate limit reached. Please try again later." },
        { status: 429 }
      );
    }

    const invitation = await sendEmailInvitation(user, rawEmail, { origin });
    return NextResponse.json({ invitation }, { status: 201 });
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : "";
    const status =
      msg.includes("valid email") || msg.includes("cannot invite")
        ? 400
        : msg.includes("already") || msg.includes("pending") || msg.includes("connected")
          ? 409
          : 500;
    return toError(error, "Failed to send invitation", status);
  }
}
