import { NextRequest, NextResponse } from "next/server";
import {
  getInvitationPreviewByToken,
  INVITE_TOKEN_COOKIE,
  resolveRequestOrigin,
} from "@/services/invitation.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const origin = resolveRequestOrigin(req.headers, req.nextUrl.origin);
  const token = req.nextUrl.searchParams.get("token")?.trim() || "";

  if (!token) {
    return NextResponse.redirect(new URL("/auth/sign-up", origin));
  }

  const preview = await getInvitationPreviewByToken(token);
  if (!preview.valid) {
    return NextResponse.redirect(new URL(`/invite/${encodeURIComponent(token)}`, origin));
  }

  const claimTarget = `/invite/claim?token=${encodeURIComponent(token)}`;
  const signUpUrl = new URL("/auth/sign-up", origin);
  signUpUrl.searchParams.set("redirect_url", claimTarget);

  const response = NextResponse.redirect(signUpUrl);
  response.cookies.set(INVITE_TOKEN_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
    secure: origin.startsWith("https://"),
  });

  return response;
}
