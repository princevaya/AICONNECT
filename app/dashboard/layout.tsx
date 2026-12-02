import React from "react";
import { auth } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import DashboardLayoutClient from "@/components/dashboard/dashboard-layout-client";
import { INVITE_TOKEN_COOKIE } from "@/services/invitation.service";

interface Props {
  children: React.ReactNode;
}

export default async function DashboardLayout({ children }: Props) {
  const { userId } = await auth();

  if (!userId) {
    redirect("/auth/sign-in");
  }

  const cookieStore = await cookies();
  const pendingInviteToken = cookieStore.get(INVITE_TOKEN_COOKIE)?.value;
  if (pendingInviteToken) {
    redirect(`/invite/claim?token=${encodeURIComponent(pendingInviteToken)}`);
  }

  return <DashboardLayoutClient>{children}</DashboardLayoutClient>;
}
