"use client";

import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useUser } from "@clerk/nextjs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Video, VideoOff, Mic, MicOff, Clock, AlertCircle, PhoneOff, Key } from "lucide-react";
import { copyToClipboard as utilCopyToClipboard } from "@/lib/utils";

interface PreJoinScreenProps {
  onJoin: (
    name: string,
    roomName?: string,
    videoEnabled?: boolean,
    audioEnabled?: boolean
  ) => void;
  meetingCode?: string;
  isHost?: boolean;
}

export default function PreJoinScreen({
  onJoin,
  meetingCode,
  isHost = false,
}: PreJoinScreenProps) {
  const { user } = useUser();
  const [participantName, setParticipantName] = useState(user?.fullName || user?.firstName || "");
  const [roomName, setRoomName] = useState(meetingCode || "");

  useEffect(() => {
    if (meetingCode && meetingCode !== roomName) {
      setRoomName(meetingCode);
    }
  }, [meetingCode]);

  useEffect(() => {
    if (user && !participantName) {
      setParticipantName(user.fullName || user.firstName || "");
    }
  }, [user]);

  const [waitingForApproval, setWaitingForApproval] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joinMessage, setJoinMessage] = useState<string | null>(null);
  const [copyMessage, setCopyMessage] = useState<string | null>(null);
  const [mediaBusy, setMediaBusy] = useState(false);

  // Time-based joining properties
  const [meetingDetails, setMeetingDetails] = useState<{
    status?: string;
    allowJoinBeforeHost?: boolean;
    waitingRoom?: boolean;
    scheduledFor?: string;
    endTime?: string | null;
    timezone?: string;
    duration?: string;
    isActive?: boolean;
    createdBy?: string | null;
    meetingPassword?: string | null;
  } | null>(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState(0);
  
  // Passcode settings
  const [passwordInput, setPasswordInput] = useState("");

  const inviteLink =
    typeof window !== "undefined" && meetingCode
      ? `${window.location.origin}/meeting/join?room=${meetingCode}`
      : "";

  const [isVideoEnabled, setIsVideoEnabled] = useState(false);
  const [isAudioEnabled, setIsAudioEnabled] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const canUseMediaApi = () =>
    typeof navigator !== "undefined" &&
    !!navigator.mediaDevices &&
    typeof navigator.mediaDevices.getUserMedia === "function";

  useEffect(() => {
    if (stream && videoRef.current) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  useEffect(() => {
    return () => {
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [stream]);

  const mergeStreamTracks = useCallback((nextTracks: MediaStreamTrack[], kind: "audio" | "video") => {
    setStream((prev) => {
      const keepTracks = (prev?.getTracks() || []).filter((track) => track.kind !== kind);
      return new MediaStream([...keepTracks, ...nextTracks]);
    });
  }, []);

  const toggleVideo = async () => {
    if (!canUseMediaApi()) {
      setJoinError("Camera access requires a secure context (HTTPS or localhost). Please run on localhost or configure HTTPS/Chrome flags.");
      return;
    }
    setJoinError(null);
    setMediaBusy(true);
    try {
      if (!isVideoEnabled) {
        const videoStream = await navigator.mediaDevices.getUserMedia({ video: true });
        const videoTracks = videoStream.getVideoTracks();
        mergeStreamTracks(videoTracks, "video");
        setIsVideoEnabled(videoTracks.length > 0);
      } else {
        stream?.getVideoTracks().forEach((track) => track.stop());
        setStream((prev) => {
          const keepTracks = (prev?.getTracks() || []).filter((track) => track.kind !== "video");
          return keepTracks.length ? new MediaStream(keepTracks) : null;
        });
        setIsVideoEnabled(false);
      }
    } catch {
      setJoinError("Camera permission was denied or unavailable.");
    } finally {
      setMediaBusy(false);
    }
  };

  const toggleAudio = async () => {
    if (!canUseMediaApi()) {
      setJoinError("Microphone access requires a secure context (HTTPS or localhost). Please run on localhost or configure HTTPS/Chrome flags.");
      return;
    }
    setJoinError(null);
    setMediaBusy(true);
    try {
      if (!isAudioEnabled) {
        const audioStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        const audioTracks = audioStream.getAudioTracks();
        mergeStreamTracks(audioTracks, "audio");
        setIsAudioEnabled(audioTracks.length > 0);
      } else {
        stream?.getAudioTracks().forEach((track) => track.stop());
        setStream((prev) => {
          const keepTracks = (prev?.getTracks() || []).filter((track) => track.kind !== "audio");
          return keepTracks.length ? new MediaStream(keepTracks) : null;
        });
        setIsAudioEnabled(false);
      }
    } catch {
      setJoinError("Microphone permission was denied or unavailable.");
    } finally {
      setMediaBusy(false);
    }
  };

  /* ---------- POLL MEETING STATUS ---------- */
  const fetchStatus = useCallback(async () => {
    if (!roomName.trim()) return;
    try {
      const res = await fetch(`/api/meetings/${encodeURIComponent(roomName)}/status`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.success) {
        setMeetingDetails(data);
        
        const scheduledTime = new Date(data.scheduledFor).getTime();
        const diff = Math.floor((scheduledTime - Date.now()) / 1000);
        if (diff > 0) {
          setSecondsLeft(diff);
        } else {
          setSecondsLeft(0);
        }
      }
    } catch (e) {
      console.warn("Failed to fetch meeting status:", e);
    } finally {
      setIsLoadingDetails(false);
    }
  }, [roomName]);

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 5000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  // Countdown timer ticking
  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  const formatCountdown = (secs: number) => {
    if (secs <= 0) return "";
    const d = Math.floor(secs / 86400);
    const h = Math.floor((secs % 86400) / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    
    const parts = [];
    if (d > 0) parts.push(`${d}d`);
    if (h > 0 || d > 0) parts.push(`${h}h`);
    if (m > 0 || h > 0 || d > 0) parts.push(`${m}m`);
    parts.push(`${String(s).padStart(2, "0")}s`);
    
    return parts.join(" ");
  };

  const viewerTz = useMemo(() => {
    return typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC";
  }, []);

  const formatScheduledTime = (isoString?: string) => {
    if (!isoString) return "";
    try {
      const d = new Date(isoString);
      const dateStr = d.toLocaleDateString(undefined, { dateStyle: "full" });
      const timeStr = d.toLocaleTimeString(undefined, { timeStyle: "long" });
      return `${dateStr} at ${timeStr} (${viewerTz})`;
    } catch {
      return isoString;
    }
  };

  /* ---------- JOIN FLOW ---------- */
  const handleJoinMeeting = async () => {
    setJoinError(null);
    setJoinMessage(null);

    if (!participantName.trim()) {
      setJoinError("Please enter your display name.");
      return;
    }

    if (!roomName.trim()) {
      setJoinError("Room code missing.");
      return;
    }

    // Fetch latest meeting status if not yet loaded so approval cannot be bypassed by clicking Join early
    let effectiveDetails = meetingDetails;
    if (!effectiveDetails && !isHost) {
      try {
        const res = await fetch(`/api/meetings/${encodeURIComponent(roomName)}/status`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.success) {
            effectiveDetails = data;
            setMeetingDetails(data);
          }
        }
      } catch {
        // Proceed with conservative waiting-room enforcement below
      }
    }

    // Passcode validation check (if required)
    if (effectiveDetails?.meetingPassword && !isHost) {
      if (passwordInput.trim() !== effectiveDetails.meetingPassword) {
        setJoinError("Incorrect meeting passcode password. Please try again.");
        return;
      }
    }

    // 🔥 HOST FLOW
    if (isHost) {
      onJoin(participantName, roomName, isVideoEnabled, isAudioEnabled);
      return;
    }

    // Require host approval unless waiting room is explicitly disabled
    const requiresApproval = effectiveDetails ? effectiveDetails.waitingRoom !== false : true;
    if (requiresApproval) {
      // 🔥 JOINER LOBBY FLOW (approval required)
      const joinRes = await fetch("/api/request-join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId: roomName,
          name: participantName,
        }),
      });

      if (!joinRes.ok) {
        const data = await joinRes.json().catch(() => ({}));
        setJoinError(data.error || "Unable to send join request. Please retry.");
        return;
      }

      const joinData = await joinRes.json().catch(() => ({}));
      if (joinData.status === "approved") {
        onJoin(participantName, roomName, isVideoEnabled, isAudioEnabled);
        return;
      }
      if (joinData.status === "rejected") {
        setJoinError("Host is not accepting new participants right now.");
        return;
      }

      setWaitingForApproval(true);
      setJoinMessage("Join request sent. Waiting for host approval.");
    } else {
      // Direct Join
      onJoin(participantName, roomName, isVideoEnabled, isAudioEnabled);
    }
  };

  /* ---------- LOBBY POLL APPROVAL ---------- */
  useEffect(() => {
    if (!waitingForApproval) return;

    let cancelled = false;

    const checkApproval = async () => {
      try {
        const res = await fetch(
          `/api/check-approval?roomId=${encodeURIComponent(roomName)}&name=${encodeURIComponent(
            participantName
          )}`,
          { cache: "no-store" }
        );
        const data = await res.json();

        if (cancelled) return;

        if (data.approved) {
          setWaitingForApproval(false);
          setJoinMessage("Approved. Joining now...");
          onJoin(participantName, roomName, isVideoEnabled, isAudioEnabled);
          return;
        }

        if (data.rejected) {
          setWaitingForApproval(false);
          setJoinError("Host rejected your join request.");
        }
      } catch {
        if (!cancelled) {
          setJoinError("Unable to check approval status. Please retry.");
          setWaitingForApproval(false);
        }
      }
    };

    void checkApproval();

    const interval = setInterval(async () => {
      void checkApproval();
    }, 700);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [waitingForApproval, participantName, roomName, isVideoEnabled, isAudioEnabled, onJoin]);

  const copyToClipboard = async (text: string, successLabel: string) => {
    try {
      const ok = await utilCopyToClipboard(text);
      if (!ok) throw new Error("Copy failed");
      setCopyMessage(successLabel);
      setTimeout(() => setCopyMessage(null), 1800);
    } catch {
      setCopyMessage("Copy failed. Please copy manually.");
      setTimeout(() => setCopyMessage(null), 2200);
    }
  };

  /* ---------- WAITING ROOM UI CONTROLLER ---------- */
  const waitState = useMemo(() => {
    if (isHost || isLoadingDetails || !meetingDetails) return null;
    
    // If allowJoinBeforeHost is true, they bypass waiting state
    if (meetingDetails.allowJoinBeforeHost) return null;

    const status = meetingDetails.status;

    // 1. Scheduled: Before meeting time
    if ((status === "Scheduled" || status === "WaitingForHost") && secondsLeft > 0) {
      return {
        type: "Scheduled",
        badge: "Scheduled",
        title: "This meeting has not started yet.",
        description: `Meeting starts at: ${formatScheduledTime(meetingDetails.scheduledFor)}`,
        showCountdown: true,
      };
    }

    // 2. Waiting for Host: At meeting time, but host has not joined (not Live)
    if (status === "Scheduled" || status === "WaitingForHost") {
      return {
        type: "WaitingForHost",
        badge: "Waiting for Host",
        title: "The meeting has not been started by the host yet.",
        description: "Please wait while the host starts the meeting.",
        showSpinner: true,
      };
    }

    // 3. Meeting Ended: Completed or closed
    if (status === "Completed") {
      return {
        type: "Completed",
        badge: "Meeting Ended",
        title: "This meeting has ended.",
        description: "Further entries to this meeting room have been disabled.",
      };
    }

    // 4. Cancelled
    if (status === "Cancelled") {
      return {
        type: "Cancelled",
        badge: "Cancelled",
        title: "Meeting cancelled.",
        description: "This scheduled meeting has been cancelled by the host.",
      };
    }

    return null;
  }, [meetingDetails, isLoadingDetails, secondsLeft, isHost]);

  /* ---------- WAITING SCREEN RENDER ---------- */
  if (waitState) {
    const isScheduled = waitState.type === "Scheduled";
    const isWaiting = waitState.type === "WaitingForHost";
    const isCompleted = waitState.type === "Completed";
    const isCancelled = waitState.type === "Cancelled";

    let color = "bg-blue-500/10 text-blue-500 border-blue-500/20";
    let Icon = Clock;

    if (isWaiting) {
      color = "bg-amber-500/10 text-amber-500 border-amber-500/20";
      Icon = Loader2;
    } else if (isCompleted) {
      color = "bg-muted text-muted-foreground border-border";
      Icon = PhoneOff;
    } else if (isCancelled) {
      color = "bg-rose-500/10 text-rose-500 border-rose-500/20";
      Icon = AlertCircle;
    }

    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
        <Card className="w-full max-w-md shadow-xl border-border bg-card text-center rounded-2xl overflow-hidden">
          <CardHeader className="flex flex-col items-center pb-2 pt-8">
            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${color} mb-3`}>
              {isWaiting ? <Loader2 className="h-3 w-3 animate-spin" /> : <Icon className="h-3 w-3" />}
              {waitState.badge}
            </span>
            <CardTitle className="text-xl font-bold tracking-tight text-foreground mt-1">
              {waitState.title}
            </CardTitle>
            <CardDescription className="text-sm text-muted-foreground mt-2 leading-relaxed max-w-xs">
              {waitState.description}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 pt-4 pb-8 px-6">
            {isScheduled && (
              <div className="bg-muted/40 border border-border/80 rounded-2xl p-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                  Starts In
                </p>
                <div className="font-mono text-3xl font-extrabold text-blue-600 dark:text-blue-400">
                  {formatCountdown(secondsLeft)}
                </div>
              </div>
            )}

            {isWaiting && (
              <div className="flex flex-col items-center py-6">
                <div className="relative">
                  <div className="h-16 w-16 rounded-full border-4 border-blue-500/20 border-t-blue-600 animate-spin" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Loader2 className="h-6 w-6 text-blue-600 animate-pulse" />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mt-4 animate-pulse">
                  Auto-refreshing status...
                </p>
              </div>
            )}

            {(isCompleted || isCancelled) && (
              <div className="py-6 flex flex-col items-center">
                <div className="h-14 w-14 rounded-2xl bg-muted/60 flex items-center justify-center">
                  <AlertCircle className="h-7 w-7 text-muted-foreground" />
                </div>
              </div>
            )}

            <Button
              className="w-full mt-4 h-11 rounded-xl bg-muted text-muted-foreground font-semibold"
              disabled={true}
            >
              Waiting for Host
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  /* ---------- STANDARD PRE-JOIN SCREEN ---------- */
  return (
    <div className="min-h-screen bg-background px-4 py-6 sm:px-8 sm:py-10 flex flex-col justify-center">
      <div className="mx-auto w-full max-w-5xl space-y-6">
        <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-border pb-5">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
              <Video className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Ready to Join?
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                Set up your audio and video before entering the meeting
              </p>
            </div>
          </div>
          {meetingDetails && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border bg-emerald-500/10 text-emerald-500 border-emerald-500/20">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Live Room
            </span>
          )}
        </header>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* Video Preview */}
          <div className="lg:col-span-7">
            <Card className="rounded-2xl border-border bg-card shadow-sm overflow-hidden">
              <CardContent className="p-4 sm:p-5">
                <div className="relative aspect-video bg-muted/30 border border-border/80 rounded-xl overflow-hidden flex items-center justify-center shadow-inner">
                  {isVideoEnabled ? (
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover scale-x-[-1]"
                    />
                  ) : (
                    <div className="text-center p-6">
                      <div className="h-16 w-16 rounded-2xl bg-muted/60 flex items-center justify-center mx-auto mb-3">
                        <VideoOff className="h-8 w-8 text-muted-foreground" />
                      </div>
                      <p className="text-foreground font-medium text-sm">
                        Camera is turned off
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Turn on your camera to preview your video
                      </p>
                    </div>
                  )}

                  {/* Overlay Controls */}
                  <div className="absolute bottom-4 inset-x-0 flex justify-center gap-3 z-10">
                    <Button
                      variant={isVideoEnabled ? "default" : "outline"}
                      onClick={toggleVideo}
                      disabled={mediaBusy}
                      className={`h-11 w-11 rounded-full p-0 shadow-md transition-all ${
                        isVideoEnabled
                          ? "bg-blue-600 hover:bg-blue-700 text-white"
                          : "bg-card/90 hover:bg-muted text-foreground border-border backdrop-blur-sm"
                      }`}
                      title={isVideoEnabled ? "Turn off camera" : "Turn on camera"}
                    >
                      {isVideoEnabled ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5 text-rose-500" />}
                    </Button>

                    <Button
                      variant={isAudioEnabled ? "default" : "outline"}
                      onClick={toggleAudio}
                      disabled={mediaBusy}
                      className={`h-11 w-11 rounded-full p-0 shadow-md transition-all ${
                        isAudioEnabled
                          ? "bg-blue-600 hover:bg-blue-700 text-white"
                          : "bg-card/90 hover:bg-muted text-foreground border-border backdrop-blur-sm"
                      }`}
                      title={isAudioEnabled ? "Mute microphone" : "Unmute microphone"}
                    >
                      {isAudioEnabled ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5 text-rose-500" />}
                    </Button>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground px-1">
                  <span>Microphone: {isAudioEnabled ? "Active" : "Muted"}</span>
                  <span>Camera: {isVideoEnabled ? "Active" : "Off"}</span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Panel / Join Card */}
          <div className="lg:col-span-5 space-y-4">
            <Card className="rounded-2xl border-border bg-card shadow-sm">
              <CardHeader className="pb-3 border-b border-border/60">
                <CardTitle className="text-base sm:text-lg font-bold text-foreground">
                  {isHost ? "Host Meeting" : "Join Details"}
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  Enter your name to be identified in the meeting
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 pt-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Your Display Name
                  </Label>
                  <Input
                    value={participantName}
                    onChange={(e) => setParticipantName(e.target.value)}
                    placeholder="e.g. Sarah Connor"
                    className="h-10 rounded-xl border-border bg-background/80 focus-visible:ring-blue-600"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Room Code
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      value={roomName}
                      disabled={true}
                      onChange={(e) => setRoomName(e.target.value)}
                      className="h-10 font-mono text-xs rounded-xl bg-muted/40 border-border"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        void copyToClipboard(roomName.trim(), "Room code copied.");
                      }}
                      disabled={!roomName.trim()}
                      className="h-10 px-3 rounded-xl border-border hover:bg-muted shrink-0 text-xs"
                    >
                      Copy
                    </Button>
                  </div>

                  {isHost && meetingCode && (
                    <div className="mt-3 p-3 rounded-xl border border-border/70 bg-muted/20 space-y-2">
                      <p className="text-xs font-medium text-muted-foreground flex items-center justify-between">
                        <span>Invite link for participants:</span>
                      </p>
                      <div className="flex gap-2">
                        <Input
                          value={inviteLink}
                          readOnly
                          className="h-9 text-xs font-mono rounded-lg bg-background/80 border-border"
                        />
                        <Button
                          size="sm"
                          onClick={() => {
                            void copyToClipboard(inviteLink, "Invite link copied.");
                          }}
                          className="h-9 px-3 rounded-lg bg-blue-600 text-white hover:bg-blue-700 shrink-0 text-xs font-semibold"
                        >
                          Copy
                        </Button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Password Passcode input if required */}
                {meetingDetails?.meetingPassword && !isHost && (
                  <div className="space-y-1.5 pt-1">
                    <Label className="text-xs font-semibold text-amber-500 uppercase tracking-wider flex items-center gap-1.5">
                      <Key className="h-3.5 w-3.5" />
                      Meeting Passcode Required
                    </Label>
                    <Input
                      type="password"
                      placeholder="Enter room passcode"
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      className="h-10 rounded-xl border-amber-500/40 bg-amber-500/5 focus-visible:ring-amber-500"
                    />
                  </div>
                )}

                {joinError ? (
                  <div className="flex items-center gap-2 border border-rose-500/30 bg-rose-500/10 p-3 rounded-xl text-xs text-rose-500 font-medium">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{joinError}</span>
                  </div>
                ) : null}

                {joinMessage ? (
                  <div className="flex items-center gap-2 border border-emerald-500/30 bg-emerald-500/10 p-3 rounded-xl text-xs text-emerald-500 font-semibold">
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                    <span>{joinMessage}</span>
                  </div>
                ) : null}

                {copyMessage ? (
                  <p className="text-xs text-muted-foreground font-medium text-center">{copyMessage}</p>
                ) : null}

                <Button
                  className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-md shadow-blue-500/20 text-sm mt-2 transition-transform active:scale-[0.99]"
                  onClick={handleJoinMeeting}
                  disabled={waitingForApproval || mediaBusy}
                >
                  {waitingForApproval ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  {isHost ? "Start Meeting as Host" : "Join Meeting"}
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
