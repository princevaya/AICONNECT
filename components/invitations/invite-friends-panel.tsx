"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Link2,
  Loader2,
  Mail,
  MessageCircle,
  PanelLeft,
  RefreshCw,
  Send,
  ShieldX,
  UserPlus,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type InvitationItem = {
  id: string;
  kind: "email" | "referral" | "referral_claim";
  email: string | null;
  token: string;
  inviteUrl: string;
  status: "pending" | "accepted" | "expired" | "revoked";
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

export type InvitationResponse = {
  referralLink: InvitationItem;
  invitations: InvitationItem[];
  stats: {
    total: number;
    pending: number;
    accepted: number;
    expired: number;
    revoked: number;
  };
  inviterName: string;
};

type FilterStatus = "all" | "pending" | "accepted" | "expired" | "revoked";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function formatShortDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function StatusBadge({ status }: { status: InvitationItem["status"] }) {
  if (status === "accepted") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
        <CheckCircle2 className="h-3 w-3" />
        Accepted
      </span>
    );
  }
  if (status === "expired") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-500/15 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:text-slate-300">
        <Clock className="h-3 w-3" />
        Expired
      </span>
    );
  }
  if (status === "revoked") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-xs font-medium text-rose-700 dark:text-rose-300">
        <ShieldX className="h-3 w-3" />
        Revoked
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-300">
      <Clock className="h-3 w-3" />
      Pending
    </span>
  );
}

interface InviteFriendsPanelProps {
  onBackToChats?: () => void;
  onOpenMobileSidebar?: () => void;
  onDataLoaded?: (data: InvitationResponse) => void;
}

export default function InviteFriendsPanel({
  onBackToChats,
  onOpenMobileSidebar,
  onDataLoaded,
}: InviteFriendsPanelProps) {
  const [data, setData] = useState<InvitationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [generatingLink, setGeneratingLink] = useState(false);
  const [copied, setCopied] = useState(false);

  const [emailInput, setEmailInput] = useState("");
  const [sendingEmail, setSendingEmail] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<FilterStatus>("all");

  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const loadInvitations = useCallback(
    async (silent = false) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      setErrorMsg("");
      try {
        const res = await fetch("/api/invitations", {
          credentials: "same-origin",
          cache: "no-store",
        });
        const payload = (await res.json()) as InvitationResponse & { error?: string };
        if (!res.ok) {
          throw new Error(payload.error || "Failed to load invitations");
        }
        setData(payload);
        onDataLoaded?.(payload);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Failed to load invitations");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [onDataLoaded]
  );

  useEffect(() => {
    void loadInvitations(false);
  }, [loadInvitations]);

  const referralUrl = data?.referralLink?.inviteUrl || "";
  const inviterName = data?.inviterName || "You";

  const handleCopyLink = async () => {
    if (!referralUrl) return;
    setErrorMsg("");
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setErrorMsg("Could not copy link automatically. Please select and copy it manually.");
    }
  };

  const handleGenerateNewLink = async () => {
    setGeneratingLink(true);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const res = await fetch("/api/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ action: "generate_link", rotate: true }),
      });
      const payload = (await res.json()) as {
        referralLink?: InvitationItem;
        error?: string;
      };
      if (!res.ok || !payload.referralLink) {
        throw new Error(payload.error || "Failed to generate new referral link");
      }
      setData((prev) => {
        if (!prev) return prev;
        const next = { ...prev, referralLink: payload.referralLink! };
        onDataLoaded?.(next);
        return next;
      });
      setSuccessMsg("Generated a new referral invitation link.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to generate link");
    } finally {
      setGeneratingLink(false);
    }
  };

  const handleShareWhatsApp = () => {
    if (!referralUrl) return;
    const shareText = `${inviterName} invited you to join AIConnect! Open this link to create your account and connect: ${referralUrl}`;
    const waUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  const handleSendEmailInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = emailInput.trim().toLowerCase();
    setErrorMsg("");
    setSuccessMsg("");

    if (!trimmed || trimmed.length > 254 || !EMAIL_PATTERN.test(trimmed)) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }

    setSendingEmail(true);
    try {
      const res = await fetch("/api/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ action: "email", email: trimmed }),
      });
      const payload = (await res.json()) as {
        invitation?: InvitationItem;
        error?: string;
      };
      if (!res.ok || !payload.invitation) {
        throw new Error(payload.error || "Failed to send email invitation");
      }
      setEmailInput("");
      setSuccessMsg(`Invitation sent to ${trimmed}.`);
      await loadInvitations(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to send invitation");
    } finally {
      setSendingEmail(false);
    }
  };

  const handleRevoke = async (invitationId: string) => {
    setRevokingId(invitationId);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const res = await fetch(`/api/invitations/${encodeURIComponent(invitationId)}/revoke`, {
        method: "POST",
        credentials: "same-origin",
      });
      const payload = (await res.json()) as {
        invitation?: InvitationItem;
        error?: string;
      };
      if (!res.ok || !payload.invitation) {
        throw new Error(payload.error || "Failed to revoke invitation");
      }
      setSuccessMsg("Invitation revoked.");
      await loadInvitations(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to revoke invitation");
    } finally {
      setRevokingId(null);
    }
  };

  const filteredHistory = useMemo(() => {
    const items = data?.invitations || [];
    if (statusFilter === "all") return items;
    return items.filter((item) => item.status === statusFilter);
  }, [data?.invitations, statusFilter]);

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#F8FAFC] dark:bg-[#0B1220] text-[#0F172A] dark:text-[#F8FAFC]">
      {/* Header */}
      <div className="shrink-0 border-b border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#111827] px-4 py-3 sm:px-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {onOpenMobileSidebar ? (
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={onOpenMobileSidebar}
                aria-label="Open navigation"
                className="lg:hidden h-8 w-8 shrink-0 rounded-full text-[#64748B] dark:text-[#94A3B8]"
              >
                <PanelLeft className="h-4 w-4" />
              </Button>
            ) : null}
            {onBackToChats ? (
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={onBackToChats}
                title="Back to Chats"
                aria-label="Back to Chats"
                className="h-8 w-8 shrink-0 rounded-full text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
            ) : null}
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2563EB]/10 text-[#2563EB]">
              <UserPlus className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-base sm:text-lg font-semibold tracking-tight">
                Invite Friends
              </h2>
              <p className="truncate text-xs text-[#64748B] dark:text-[#94A3B8]">
                Invite people outside AIConnect via referral link, WhatsApp, or email
              </p>
            </div>
          </div>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void loadInvitations(true)}
            disabled={loading || refreshing}
            className="h-8 shrink-0 gap-1.5 border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#1E293B] text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        </div>
      </div>

      {/* Main Scrollable Content */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
        <div className="mx-auto max-w-4xl space-y-5">
          {errorMsg ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <p className="flex-1">{errorMsg}</p>
            </div>
          ) : null}

          {successMsg ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <p className="flex-1">{successMsg}</p>
            </div>
          ) : null}

          {loading ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#111827] py-16">
              <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
              <p className="mt-3 text-sm text-[#64748B] dark:text-[#94A3B8]">
                Loading your invitation workspace...
              </p>
            </div>
          ) : (
            <>
              {/* Stats Strip */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: "Total Sent", value: data?.stats.total ?? 0, tone: "text-[#0F172A] dark:text-[#F8FAFC]" },
                  { label: "Pending", value: data?.stats.pending ?? 0, tone: "text-amber-600 dark:text-amber-400" },
                  { label: "Accepted", value: data?.stats.accepted ?? 0, tone: "text-emerald-600 dark:text-emerald-400" },
                  { label: "Expired", value: data?.stats.expired ?? 0, tone: "text-[#64748B] dark:text-[#94A3B8]" },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#111827] px-4 py-3 shadow-xs"
                  >
                    <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                      {stat.label}
                    </p>
                    <p className={`mt-1 text-xl font-bold tabular-nums ${stat.tone}`}>
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Referral Link & WhatsApp Card */}
              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#111827] p-5 shadow-xs">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2">
                    <Link2 className="h-4 w-4 text-[#2563EB]" />
                    <h3 className="text-sm font-semibold">Unique Referral Invitation Link</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleGenerateNewLink()}
                    disabled={generatingLink}
                    className="inline-flex items-center gap-1.5 self-start text-xs font-medium text-[#2563EB] hover:underline disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3 w-3 ${generatingLink ? "animate-spin" : ""}`} />
                    {generatingLink ? "Generating..." : "Generate New Link"}
                  </button>
                </div>

                <p className="mt-1.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Share this link with friends. Once they sign up or log in, a friend request from{" "}
                  <span className="font-medium text-[#0F172A] dark:text-[#F8FAFC]">{inviterName}</span>{" "}
                  is created automatically for them to accept.
                </p>

                <div className="mt-3.5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  <Input
                    readOnly
                    value={referralUrl}
                    aria-label="Referral invitation link"
                    onClick={(e) => (e.target as HTMLInputElement).select()}
                    className="h-10 flex-1 border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] font-mono text-xs text-[#0F172A] dark:text-[#F8FAFC]"
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      type="button"
                      onClick={() => void handleCopyLink()}
                      disabled={!referralUrl}
                      className="h-10 gap-1.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white"
                    >
                      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      {copied ? "Copied" : "Copy Link"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleShareWhatsApp}
                      disabled={!referralUrl}
                      className="h-10 gap-1.5 border-[#25D366]/50 bg-[#25D366]/10 text-[#075E54] dark:text-[#25D366] hover:bg-[#25D366]/20"
                    >
                      <MessageCircle className="h-4 w-4" />
                      Share via WhatsApp
                    </Button>
                  </div>
                </div>
              </div>

              {/* Direct Email Invitation Card */}
              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#111827] p-5 shadow-xs">
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-[#2563EB]" />
                  <h3 className="text-sm font-semibold">Send Direct Email Invitation</h3>
                </div>
                <p className="mt-1.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Email subject preview:{" "}
                  <span className="rounded bg-[#F8FAFC] dark:bg-[#1E293B] px-1.5 py-0.5 font-medium text-[#0F172A] dark:text-[#F8FAFC] border border-[#E2E8F0] dark:border-[#334155]">
                    {inviterName} invited you to join AIConnect!
                  </span>
                </p>

                <form
                  onSubmit={(e) => void handleSendEmailInvite(e)}
                  className="mt-3.5 flex flex-col gap-2.5 sm:flex-row sm:items-center"
                >
                  <Input
                    type="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="friend@company.com"
                    disabled={sendingEmail}
                    aria-label="Friend email address"
                    className="h-10 flex-1 border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] text-sm text-[#0F172A] dark:text-[#F8FAFC]"
                  />
                  <Button
                    type="submit"
                    disabled={sendingEmail || !emailInput.trim()}
                    className="h-10 shrink-0 gap-1.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white"
                  >
                    {sendingEmail ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Sending...
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        Send Invite
                      </>
                    )}
                  </Button>
                </form>
              </div>

              {/* Sent Invitation History */}
              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#111827] shadow-xs overflow-hidden">
                <div className="flex flex-col gap-3 border-b border-[#E2E8F0] dark:border-[#334155] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-sm font-semibold">Sent Invitation History</h3>
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                      Track invitation delivery, acceptance, expiration, or revoke pending invites
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(["all", "pending", "accepted", "expired", "revoked"] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setStatusFilter(tab)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                          statusFilter === tab
                            ? "bg-[#2563EB] text-white"
                            : "bg-[#F8FAFC] dark:bg-[#1E293B] text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]"
                        }`}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredHistory.length === 0 ? (
                  <div className="px-5 py-12 text-center">
                    <UserPlus className="mx-auto h-8 w-8 text-[#64748B]/60 dark:text-[#94A3B8]/60" />
                    <p className="mt-2.5 text-sm font-medium">No invitations in this view</p>
                    <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
                      Send an email invite or share your referral link above to grow your network.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#E2E8F0] dark:divide-[#334155]">
                    {filteredHistory.map((item) => {
                      const displayTarget =
                        item.recipient?.name ||
                        item.email ||
                        item.recipient?.email ||
                        "Referral Link Signup";
                      const secondaryTarget =
                        item.recipient?.name && (item.email || item.recipient?.email)
                          ? item.email || item.recipient?.email
                          : item.kind === "referral_claim"
                            ? "Joined via referral link"
                            : "Email invitation";

                      return (
                        <div
                          key={item.id}
                          className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between hover:bg-[#F8FAFC]/70 dark:hover:bg-[#1E293B]/40 transition-colors"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="truncate text-sm font-medium">{displayTarget}</p>
                              <StatusBadge status={item.status} />
                            </div>
                            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                              {secondaryTarget} &bull; Sent {formatShortDate(item.createdAt)}
                              {item.status === "pending"
                                ? ` · Expires ${formatShortDate(item.expiresAt)}`
                                : item.status === "accepted" && item.acceptedAt
                                  ? ` · Accepted ${formatShortDate(item.acceptedAt)}`
                                  : item.status === "revoked" && item.revokedAt
                                    ? ` · Revoked ${formatShortDate(item.revokedAt)}`
                                    : ""}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {item.status === "pending" ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={revokingId === item.id}
                                onClick={() => void handleRevoke(item.id)}
                                className="h-8 gap-1.5 border-rose-500/30 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                              >
                                {revokingId === item.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <XCircle className="h-3.5 w-3.5" />
                                )}
                                Revoke
                              </Button>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
