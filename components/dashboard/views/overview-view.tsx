"use client";

import React, { useCallback, useMemo, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { format, isToday } from "date-fns";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Video,
  Plus,
  Calendar,
  Users,
  PlayCircle,
  Loader2,
  RefreshCw,
  Keyboard,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  CalendarRange,
  Sparkles,
  MessageSquareText,
  Clock,
  ArrowRight,
  ShieldCheck,
  Zap,
  Radio,
} from "lucide-react";

import { useUser } from "@clerk/nextjs";
import { cn, copyToClipboard } from "@/lib/utils";

type ScheduleApiMeeting = {
  id: string;
  code: string;
  title: string;
  scheduledFor: string;
  attendees: string[];
  notes?: string | null;
  status: string;
  createdBy?: string | null;
  link: string;
  createdAt: string;
  updatedAt: string;
};

type UpcomingMeeting = Omit<ScheduleApiMeeting, "scheduledFor"> & {
  scheduledFor: Date;
};

const normalizeMeeting = (meeting: ScheduleApiMeeting): UpcomingMeeting => {
  const scheduledDate = new Date(meeting.scheduledFor);
  return {
    ...meeting,
    scheduledFor: Number.isNaN(scheduledDate.getTime())
      ? new Date()
      : scheduledDate,
  };
};

const describeMeetingTime = (date: Date) => {
  if (Number.isNaN(date.getTime())) {
    return "Date pending";
  }

  return isToday(date)
    ? `Today, ${format(date, "p")}`
    : format(date, "PP p");
};

const summarizeAttendees = (attendees: string[]) => {
  if (!attendees || attendees.length === 0) {
    return "No attendees yet";
  }

  if (attendees.length === 1) {
    return attendees[0];
  }

  return `${attendees[0]} + ${attendees.length - 1} more`;
};

export default function OverviewView() {
  const router = useRouter();
  const { user } = useUser();

  const [meetingCode, setMeetingCode] = useState("");
  const [upcomingMeetings, setUpcomingMeetings] = useState<UpcomingMeeting[]>([]);
  const [isLoadingUpcoming, setIsLoadingUpcoming] = useState(true);
  const [upcomingError, setUpcomingError] = useState<string | null>(null);

  // New states for New Meeting UI
  const [isNewMeetingDropdownOpen, setIsNewMeetingDropdownOpen] = useState(false);
  const [createdMeetingLink, setCreatedMeetingLink] = useState<string | null>(null);
  const [copiedCreatedLink, setCopiedCreatedLink] = useState(false);
  const [copiedMeetingId, setCopiedMeetingId] = useState<string | null>(null);
  const [currentSlide, setCurrentSlide] = useState(0);

  const fetchUpcomingMeetings = useCallback(async () => {
    setIsLoadingUpcoming(true);
    setUpcomingError(null);

    try {
      const response = await fetch("/api/schedule", { cache: "no-store" });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload?.error || "Failed to load upcoming meetings");
      }

      if (!Array.isArray(payload?.meetings)) {
        throw new Error("Invalid upcoming meetings response");
      }

      setUpcomingMeetings(payload.meetings.map(normalizeMeeting));
    } catch (error) {
      console.error(error);
      setUpcomingError(
        error instanceof Error
          ? error.message
          : "Unable to load upcoming meetings"
      );
    } finally {
      setIsLoadingUpcoming(false);
    }
  }, []);

  // Fetch upcoming meetings on component mount
  useEffect(() => {
    fetchUpcomingMeetings();
  }, [fetchUpcomingMeetings]);

  const upcomingPreview = useMemo(
    () => upcomingMeetings.slice(0, 4),
    [upcomingMeetings]
  );

  const handleCreateMeeting = () => {
    if (!user) return;
    router.push("/meeting/create");
  };

  const handleJoinMeeting = () => {
    const raw = meetingCode.trim();
    if (!raw) return;

    let room = raw;
    try {
      const parsed = new URL(raw);
      const roomFromQuery = parsed.searchParams.get("room");
      if (roomFromQuery) {
        room = roomFromQuery.trim();
      } else {
        const parts = parsed.pathname.split("/").filter(Boolean);
        const meetingIndex = parts.findIndex((p) => p === "meeting");
        if (meetingIndex >= 0 && parts[meetingIndex + 1] && parts[meetingIndex + 1] !== "join") {
          room = parts[meetingIndex + 1].trim();
        }
      }
    } catch {
      // Keep raw value when it is not a valid URL.
    }

    if (!room) return;
    router.push(`/meeting/join?room=${encodeURIComponent(room)}`);
  };

  // Redirect to the schedule meeting route/tab
  const handleCreateMeetingForLater = () => {
    setIsNewMeetingDropdownOpen(false);
    router.push("/dashboard?tab=schedule");
  };

  const handleCopyCreatedLink = async (link: string) => {
    const ok = await copyToClipboard(link);
    if (ok) {
      setCopiedCreatedLink(true);
      setTimeout(() => setCopiedCreatedLink(false), 2000);
    }
  };

  const handleCopyMeetingLink = async (id: string, link: string) => {
    const ok = await copyToClipboard(link);
    if (ok) {
      setCopiedMeetingId(id);
      setTimeout(() => setCopiedMeetingId(null), 2000);
    }
  };

  const slides = [
    {
      badge: "High Definition",
      icon: Video,
      color: "from-blue-600 to-indigo-600",
      title: "Ultra-Low Latency Video Calling",
      description:
        "Crystal clear WebRTC conferencing powered by LiveKit Cloud. Screen sharing, active speaker detection, and low-latency audio.",
    },
    {
      badge: "AI Powered",
      icon: Sparkles,
      color: "from-indigo-600 to-purple-600",
      title: "Automated AI Interview Studio",
      description:
        "Upload resumes, auto-generate customized behavioral questions, and conduct automated mock interviews with instant scoring.",
    },
    {
      badge: "Enterprise Security",
      icon: ShieldCheck,
      color: "from-blue-700 to-cyan-600",
      title: "End-to-End Encrypted Team Chat",
      description:
        "Real-time pairwise and group message encryption with rich attachments, voice notes, polls, and instant presence.",
    },
  ];

  const nextSlide = () => setCurrentSlide((prev) => (prev + 1) % slides.length);
  const prevSlide = () => setCurrentSlide((prev) => (prev - 1 + slides.length) % slides.length);

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-8 animate-in fade-in-50 duration-300">
      {/* 1. WELCOME & OVERVIEW HEADER */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-card via-card to-blue-50/30 dark:to-blue-950/20 p-6 sm:p-8 shadow-xs">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-blue-600/10 text-blue-600 dark:text-blue-400 border border-blue-600/20 mb-2">
              <Zap className="h-3.5 w-3.5" />
              <span>Workspace Active</span>
              <span className="h-1 w-1 rounded-full bg-blue-600 dark:bg-blue-400" />
              <span>Cloud Enterprise</span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-foreground font-sans">
              Welcome back, {user?.firstName || "Team Lead"} 👋
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground font-normal leading-relaxed">
              Launch instant video meetings, schedule candidate interviews, and collaborate across team channels.
            </p>
          </div>

          {/* Quick Primary Actions in Banner */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {/* New Meeting Dropdown */}
            <div className="relative">
              <Button
                size="lg"
                className="bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-md shadow-blue-600/20 rounded-xl px-5 h-11 flex items-center gap-2 text-sm transition-all"
                onClick={() => setIsNewMeetingDropdownOpen(!isNewMeetingDropdownOpen)}
              >
                <Video className="h-4 w-4 fill-white" />
                <span>New Meeting</span>
              </Button>

              {isNewMeetingDropdownOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40 bg-transparent"
                    onClick={() => setIsNewMeetingDropdownOpen(false)}
                  />
                  <div className="absolute top-full right-0 mt-2 bg-popover text-popover-foreground border border-border shadow-xl rounded-xl py-1.5 w-64 z-50 text-sm font-medium animate-in fade-in-50 zoom-in-95 duration-150">
                    <button
                      onClick={handleCreateMeeting}
                      className="w-full text-left px-3.5 py-2.5 hover:bg-muted/70 transition-colors flex items-center gap-3 text-foreground"
                    >
                      <Video className="h-4 w-4 text-blue-600" />
                      <div>
                        <div className="font-semibold text-xs">Start instant meeting</div>
                        <div className="text-[11px] text-muted-foreground">Get into room immediately</div>
                      </div>
                    </button>
                    <button
                      onClick={handleCreateMeetingForLater}
                      className="w-full text-left px-3.5 py-2.5 hover:bg-muted/70 transition-colors flex items-center gap-3 text-foreground border-t border-border/60"
                    >
                      <Plus className="h-4 w-4 text-emerald-600" />
                      <div>
                        <div className="font-semibold text-xs">Create meeting for later</div>
                        <div className="text-[11px] text-muted-foreground">Generate link to share</div>
                      </div>
                    </button>
                    <button
                      onClick={() => {
                        setIsNewMeetingDropdownOpen(false);
                        router.push("/dashboard?tab=schedule");
                      }}
                      className="w-full text-left px-3.5 py-2.5 hover:bg-muted/70 transition-colors flex items-center gap-3 text-foreground border-t border-border/60"
                    >
                      <CalendarRange className="h-4 w-4 text-purple-600" />
                      <div>
                        <div className="font-semibold text-xs">Schedule on calendar</div>
                        <div className="text-[11px] text-muted-foreground">Set date, time & send invites</div>
                      </div>
                    </button>
                  </div>
                </>
              )}
            </div>

            <Button
              variant="outline"
              size="lg"
              className="rounded-xl h-11 px-4 border-border bg-card hover:bg-muted/60 text-sm font-medium flex items-center gap-2"
              onClick={() => router.push("/dashboard/interview")}
            >
              <Sparkles className="h-4 w-4 text-blue-600" />
              <span>AI Interview</span>
            </Button>
          </div>
        </div>
      </div>

      {/* 2. STATS & METRICS OVERVIEW CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1 */}
        <Card className="rounded-xl border border-border bg-card p-5 shadow-xs hover:border-blue-500/40 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Upcoming Meetings
            </span>
            <div className="h-9 w-9 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Calendar className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold tracking-tight text-foreground">
              {isLoadingUpcoming ? "--" : upcomingMeetings.length}
            </div>
            <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
              <span>Synchronized with calendar</span>
            </p>
          </div>
        </Card>

        {/* Metric 2 */}
        <Card className="rounded-xl border border-border bg-card p-5 shadow-xs hover:border-blue-500/40 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              AI Interview Studio
            </span>
            <div className="h-9 w-9 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Sparkles className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold tracking-tight text-foreground">Active</div>
            <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>Resume parsing & speech eval</span>
            </p>
          </div>
        </Card>

        {/* Metric 3 */}
        <Card className="rounded-xl border border-border bg-card p-5 shadow-xs hover:border-blue-500/40 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Team Chat & E2EE
            </span>
            <div className="h-9 w-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <MessageSquareText className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold tracking-tight text-foreground">Encrypted</div>
            <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>Zero-knowledge security</span>
            </p>
          </div>
        </Card>

        {/* Metric 4 */}
        <Card className="rounded-xl border border-border bg-card p-5 shadow-xs hover:border-blue-500/40 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Cloud Recordings
            </span>
            <div className="h-9 w-9 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <PlayCircle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold tracking-tight text-foreground">Available</div>
            <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-purple-500" />
              <span>Full playback & mp4 export</span>
            </p>
          </div>
        </Card>
      </div>

      {/* 3. JOIN WITH CODE & QUICK NAVIGATION BAR */}
      <div className="rounded-xl border border-border bg-card p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 max-w-xl">
            <div className="relative flex-1">
              <Keyboard className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground h-4 w-4" />
              <Input
                placeholder="Enter room code or link (e.g. meet-abc-123)"
                className="h-11 pl-10 pr-3 bg-background border border-border rounded-xl text-sm font-sans focus-visible:ring-1 focus-visible:ring-blue-600"
                value={meetingCode}
                onChange={(e) => setMeetingCode(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleJoinMeeting()}
              />
            </div>
            <Button
              onClick={handleJoinMeeting}
              disabled={!meetingCode.trim()}
              className="h-11 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm transition-all disabled:opacity-50"
            >
              Join Room
            </Button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push("/dashboard?tab=schedule")}
              className="rounded-lg h-9 text-xs font-medium border-border"
            >
              <CalendarRange className="h-3.5 w-3.5 mr-1.5 text-blue-600" />
              Schedule Event
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push("/dashboard/external-chat")}
              className="rounded-lg h-9 text-xs font-medium border-border"
            >
              <MessageSquareText className="h-3.5 w-3.5 mr-1.5 text-emerald-600" />
              Open Chats
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push("/dashboard?tab=recording")}
              className="rounded-lg h-9 text-xs font-medium border-border"
            >
              <PlayCircle className="h-3.5 w-3.5 mr-1.5 text-purple-600" />
              Recordings
            </Button>
          </div>
        </div>
      </div>

      {/* 4. MAIN CONTENT SPLIT: UPCOMING MEETINGS & FEATURE SHOWCASE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column (7 cols): Upcoming Meetings List */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between pb-1">
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-blue-600" />
              <h2 className="text-base sm:text-lg font-bold tracking-tight text-foreground font-sans">
                Upcoming Meetings & Schedule
              </h2>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground"
              onClick={fetchUpcomingMeetings}
              disabled={isLoadingUpcoming}
            >
              <RefreshCw className={cn("h-3.5 w-3.5 mr-1.5", isLoadingUpcoming && "animate-spin")} />
              Refresh
            </Button>
          </div>

          {upcomingError && (
            <Card className="p-4 border-destructive/20 bg-destructive/5 text-destructive rounded-xl text-sm">
              <p className="font-medium">Unable to load upcoming meetings.</p>
              <p className="text-xs opacity-90 mt-1">{upcomingError}</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3 text-xs h-7 border-destructive/30"
                onClick={fetchUpcomingMeetings}
              >
                Try Again
              </Button>
            </Card>
          )}

          {!upcomingError && isLoadingUpcoming && (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-20 rounded-xl bg-card border border-border animate-pulse p-4 flex items-center justify-between"
                >
                  <div className="space-y-2">
                    <div className="h-4 w-36 bg-muted rounded" />
                    <div className="h-3 w-48 bg-muted/60 rounded" />
                  </div>
                  <div className="h-8 w-20 bg-muted rounded-lg" />
                </div>
              ))}
            </div>
          )}

          {!upcomingError && !isLoadingUpcoming && upcomingPreview.length === 0 && (
            <Card className="rounded-2xl border border-dashed border-border p-8 text-center bg-card/60">
              <div className="h-12 w-12 rounded-2xl bg-blue-500/10 text-blue-600 mx-auto flex items-center justify-center mb-3">
                <CalendarRange className="h-6 w-6" />
              </div>
              <h3 className="text-base font-semibold text-foreground">No meetings scheduled</h3>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto mt-1 mb-4 leading-relaxed">
                You have no upcoming conferences. Use the scheduler to set a date, invite attendees, and configure waiting rooms.
              </p>
              <Button
                size="sm"
                className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
                onClick={() => router.push("/dashboard?tab=schedule")}
              >
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                Schedule a Meeting
              </Button>
            </Card>
          )}

          {!upcomingError && !isLoadingUpcoming && upcomingPreview.length > 0 && (
            <div className="space-y-3">
              {upcomingPreview.map((meeting) => {
                const isMeetingHost = !!(user && meeting.createdBy === user.id);
                const isCopied = copiedMeetingId === meeting.id;

                return (
                  <Card
                    key={meeting.id}
                    className="p-4 sm:p-5 rounded-xl border border-border bg-card hover:shadow-xs hover:border-blue-500/40 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 border border-blue-100 dark:border-blue-900/50">
                        <Video className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-sm font-semibold text-foreground truncate">
                            {meeting.title}
                          </h4>
                          {isMeetingHost && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-600/10 text-blue-600 dark:text-blue-400 border border-blue-600/20">
                              Host
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
                          <span className="flex items-center gap-1 font-medium">
                            <Clock className="h-3.5 w-3.5 text-blue-500" />
                            {describeMeetingTime(meeting.scheduledFor)}
                          </span>
                          <span className="text-border">•</span>
                          <span className="flex items-center gap-1">
                            <Users className="h-3.5 w-3.5" />
                            {summarizeAttendees(meeting.attendees)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted"
                        onClick={() => handleCopyMeetingLink(meeting.id, meeting.link)}
                        title="Copy meeting link"
                      >
                        {isCopied ? (
                          <Check className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </Button>

                      <Button
                        size="sm"
                        className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-4 h-8 transition-colors shadow-xs"
                        onClick={() =>
                          router.push(
                            isMeetingHost ? `${meeting.link}&host=true` : meeting.link
                          )
                        }
                      >
                        {isMeetingHost ? "Join as Host" : "Join"}
                      </Button>
                    </div>
                  </Card>
                );
              })}

              {upcomingMeetings.length > 4 && (
                <div className="pt-1 text-center">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs text-blue-600 hover:text-blue-700 dark:text-blue-400"
                    onClick={() => router.push("/dashboard?tab=schedule")}
                  >
                    View all {upcomingMeetings.length} meetings on schedule
                    <ArrowRight className="h-3.5 w-3.5 ml-1" />
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column (5 cols): AI Studio Spotlight & Interactive Carousel */}
        <div className="lg:col-span-5 space-y-6">
          {/* AI Interview Studio Feature Card */}
          <Card className="rounded-2xl border border-border bg-gradient-to-br from-card via-card to-blue-50/40 dark:to-blue-950/20 p-5 sm:p-6 shadow-xs relative overflow-hidden">
            <div className="flex items-center justify-between pb-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" />
                Featured Capability
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                Ready
              </span>
            </div>

            <h3 className="text-lg font-bold text-foreground font-sans">
              AI Interview & Screening Studio
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed mt-1.5 mb-4">
              Conduct realistic mock interviews powered by Gemini AI. Upload candidate resumes to generate tailored questions with automated speech evaluations.
            </p>

            <div className="space-y-2 mb-5 text-xs text-foreground/90 font-medium">
              <div className="flex items-center gap-2">
                <Check className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                <span>Resume PDF parsing & skill extraction</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                <span>Live speech-to-text response assessment</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                <span>Comprehensive candidate scorecard reports</span>
              </div>
            </div>

            <Button
              className="w-full rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs h-9 shadow-xs flex items-center justify-center gap-2"
              onClick={() => router.push("/dashboard/interview")}
            >
              <span>Launch Interview Studio</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Card>

          {/* Feature Highlights Slider */}
          <Card className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-xs text-center relative">
            <div className="h-10 w-10 rounded-xl bg-blue-600/10 text-blue-600 mx-auto flex items-center justify-center mb-3">
              {React.createElement(slides[currentSlide].icon, { className: "h-5 w-5" })}
            </div>

            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              {slides[currentSlide].badge}
            </span>

            <h4 className="text-base font-bold text-foreground mt-1 mb-1.5 font-sans">
              {slides[currentSlide].title}
            </h4>

            <p className="text-xs text-muted-foreground leading-relaxed max-w-sm mx-auto mb-4 min-h-[3rem]">
              {slides[currentSlide].description}
            </p>

            <div className="flex items-center justify-center gap-3 pt-2">
              <Button
                variant="outline"
                size="icon"
                className="rounded-full h-7 w-7 text-muted-foreground hover:text-foreground border-border"
                onClick={prevSlide}
                aria-label="Previous slide"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>

              <div className="flex items-center gap-1">
                {slides.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setCurrentSlide(i)}
                    aria-label={`Slide ${i + 1}`}
                    className={cn(
                      "h-1.5 rounded-full transition-all",
                      i === currentSlide ? "bg-blue-600 w-4" : "bg-muted-foreground/30 w-1.5"
                    )}
                  />
                ))}
              </div>

              <Button
                variant="outline"
                size="icon"
                className="rounded-full h-7 w-7 text-muted-foreground hover:text-foreground border-border"
                onClick={nextSlide}
                aria-label="Next slide"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </Card>
        </div>
      </div>

      {/* 5. COPY CREATED MEETING MODAL DIALOG */}
      {createdMeetingLink && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-card text-card-foreground border border-border rounded-2xl max-w-md w-full p-6 shadow-2xl relative animate-in zoom-in-95 duration-200">
            <div className="h-10 w-10 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center mb-3">
              <Video className="h-5 w-5" />
            </div>
            <h3 className="text-lg font-bold text-foreground">Here&apos;s your meeting link</h3>
            <p className="text-xs text-muted-foreground mb-4 leading-relaxed mt-1">
              Copy this link and share it with your attendees. You can join anytime from your dashboard or browser.
            </p>
            <div className="flex gap-2 items-center bg-muted/50 border border-border rounded-xl p-2.5">
              <span className="text-xs select-all break-all flex-1 font-mono text-foreground/90 pl-1.5">
                {createdMeetingLink}
              </span>
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8 rounded-lg hover:bg-muted shrink-0 text-muted-foreground hover:text-foreground"
                onClick={() => handleCopyCreatedLink(createdMeetingLink)}
                title="Copy link"
              >
                {copiedCreatedLink ? (
                  <Check className="h-4 w-4 text-emerald-600" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                onClick={() => setCreatedMeetingLink(null)}
                className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-5 h-9 text-xs font-medium"
              >
                Done
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
