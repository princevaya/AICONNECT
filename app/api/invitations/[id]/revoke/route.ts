import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { toError } from "@/app/api/external-chat/_utils";
import { ensureExternalChatUser } from "@/services/external-chat/user.service";
import { resolveRequestOrigin, revokeUserInvitation } from "@/services/invitation.service";
import { enforceRateLimit } from "@/services/rate-limit.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const cleanId = id?.trim();
    if (!cleanId) {
      return NextResponse.json({ error: "Invitation ID is required" }, { status: 400 });
    }

    const user = await ensureExternalChatUser(userId);
    const limit = await enforceRateLimit({
      routeKey: "external-chat:invite-revoke",
      subjectKey: user.id,
      userId: user.id,
      limit: 30,
      windowMs: 60 * 60 * 1000,
    });
    if (!limit.allowed) {
      return NextResponse.json({ error: "Too many revoke attempts" }, { status: 429 });
    }

    const origin = resolveRequestOrigin(req.headers, req.nextUrl.origin);
    const invitation = await revokeUserInvitation(user, cleanId, { origin });
    return NextResponse.json({ invitation });
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : "";
    const status = msg.includes("not found")
      ? 404
      : msg.includes("cannot revoke")
        ? 400
        : 500;
    return toError(error, "Failed to revoke invitation", status);
  }
}
