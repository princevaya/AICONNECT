import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { AlertTriangle, Clock, ShieldX } from "lucide-react";
import {
  claimInvitationForClerkUser,
  getInvitationPreviewByToken,
} from "@/services/invitation.service";

export const dynamic = "force-dynamic";

export default async function InviteLandingPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const cleanToken = decodeURIComponent(token || "").trim();
  const preview = await getInvitationPreviewByToken(cleanToken);

  if (!preview.valid) {
    const title =
      preview.reason === "expired"
        ? "Invitation Expired"
        : preview.reason === "revoked"
          ? "Invitation Revoked"
          : preview.reason === "already_accepted"
            ? "Invitation Already Used"
            : "Invalid Invitation Link";

    const description =
      preview.reason === "expired"
        ? "This invitation link has expired. Ask your friend to send you a fresh invite from AIConnect."
        : preview.reason === "revoked"
          ? "The sender has revoked this invitation link."
          : preview.reason === "already_accepted"
            ? "This invitation has already been claimed. Sign in to view your connections and chats."
            : "This invitation link could not be found or is no longer valid.";

    const Icon =
      preview.reason === "expired"
        ? Clock
        : preview.reason === "revoked"
          ? ShieldX
          : AlertTriangle;

    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-[#0B1220] px-4 py-12 text-[#0F172A] dark:text-[#F8FAFC]">
        <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#111827] p-8 text-center shadow-lg">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <Icon className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold tracking-tight">{title}</h1>
          <p className="mt-2 text-sm text-[#64748B] dark:text-[#94A3B8]">
            {description}
          </p>
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/auth/sign-in"
              className="w-full sm:w-auto inline-flex items-center justify-center rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1D4ED8] transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/dashboard/external-chat"
              className="w-full sm:w-auto inline-flex items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-transparent px-4 py-2.5 text-sm font-medium hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] transition-colors"
            >
              Open AIConnect
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { userId } = await auth();
  if (userId) {
    try {
      await claimInvitationForClerkUser(userId, { token: cleanToken });
    } catch (err) {
      console.error("[invite] Failed to claim invitation for signed-in user:", err);
    }
    redirect("/dashboard/external-chat");
  }

  // Unauthenticated external user: preserve referral cookie + redirect through existing Clerk signup/login
  redirect(`/api/invitations/start?token=${encodeURIComponent(cleanToken)}`);
}
