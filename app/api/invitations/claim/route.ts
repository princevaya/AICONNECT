import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { parseJson, toError } from "@/app/api/external-chat/_utils";
import {
  claimInvitationForClerkUser,
  INVITE_TOKEN_COOKIE,
} from "@/services/invitation.service";
import { enforceRateLimit } from "@/services/rate-limit.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const limit = await enforceRateLimit({
      routeKey: "external-chat:invite-claim",
      subjectKey: userId,
      limit: 30,
      windowMs: 60 * 60 * 1000,
    });
    if (!limit.allowed) {
      return NextResponse.json({ error: "Too many claim requests" }, { status: 429 });
    }

    const body = await parseJson<{ token?: string }>(req);
    const cookieToken = req.cookies.get(INVITE_TOKEN_COOKIE)?.value || null;
    const token = body?.token?.trim() || cookieToken;

    const result = await claimInvitationForClerkUser(userId, { token });
    const response = NextResponse.json(result);

    if (cookieToken) {
      response.cookies.delete(INVITE_TOKEN_COOKIE);
    }

    return response;
  } catch (error) {
    return toError(error, "Failed to claim invitation");
  }
}
