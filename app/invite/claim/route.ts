import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import {
  claimInvitationForClerkUser,
  INVITE_TOKEN_COOKIE,
  resolveRequestOrigin,
} from "@/services/invitation.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const origin = resolveRequestOrigin(req.headers, req.nextUrl.origin);
  const queryToken = req.nextUrl.searchParams.get("token")?.trim() || null;
  const cookieToken = req.cookies.get(INVITE_TOKEN_COOKIE)?.value || null;
  const token = queryToken || cookieToken;

  const { userId } = await auth();
  if (!userId) {
    const signInUrl = new URL("/auth/sign-in", origin);
    const claimTarget = token
      ? `/invite/claim?token=${encodeURIComponent(token)}`
      : "/invite/claim";
    signInUrl.searchParams.set("redirect_url", claimTarget);
    return NextResponse.redirect(signInUrl);
  }

  try {
    await claimInvitationForClerkUser(userId, { token });
  } catch (err) {
    console.error("[invite/claim] Failed to claim referral:", err);
  }

  const response = NextResponse.redirect(new URL("/dashboard/external-chat", origin));
  if (cookieToken) {
    response.cookies.delete(INVITE_TOKEN_COOKIE);
  }
  return response;
}
