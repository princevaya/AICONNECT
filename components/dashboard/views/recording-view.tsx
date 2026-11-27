"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  ArrowUpDown,
  Calendar,
  Clock,
  Download,
  PlayCircle,
  RefreshCw,
  Video,
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";

type Recording = {
  id: string;
  egressId: string;
  roomName: string;
  status?: string | number;
  statusCode?: number;
  startedAt?: number;
  endedAt?: number;
  updatedAt?: number;
  durationSeconds?: number;
  filename?: string;
  sizeBytes?: number;
  downloadUrl?: string | null;
  streamUrl?: string | null;
  storageLocation?: string | null;
};

type RangeFilter = "all" | "week" | "month";

const FILTER_OPTIONS: { id: RangeFilter; label: string }[] = [
  { id: "all", label: "All Recordings" },
  { id: "week", label: "This Week" },
  { id: "month", label: "This Month" },
];

const STATUS_META: Record<
  string,
  { label: string; badge: string; dot: string; description: string }
> = {
  EGRESS_STARTING: {
    label: "Starting",
    badge:
      "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200",
    dot: "bg-amber-500",
    description: "Preparing recorder",
  },
  EGRESS_ACTIVE: {
    label: "Recording",
    badge:
      "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200",
    dot: "bg-emerald-500",
    description: "Live capture in progress",
  },
  EGRESS_ENDING: {
    label: "Wrapping up",
    badge: "bg-sky-100 text-sky-800 dark:bg-sky-950/40 dark:text-sky-200",
    dot: "bg-sky-500",
    description: "Finalizing file",
  },
  EGRESS_COMPLETE: {
    label: "Ready",
    badge: "bg-primary/10 text-primary",
    dot: "bg-primary",
    description: "Recording available",
  },
  EGRESS_FAILED: {
    label: "Failed",
    badge: "bg-destructive/10 text-destructive",
    dot: "bg-destructive",
    description: "Recording encountered an error",
  },
  EGRESS_ABORTED: {
    label: "Canceled",
    badge:
      "bg-slate-200 text-slate-700 dark:bg-slate-900/60 dark:text-slate-200",
    dot: "bg-slate-400",
    description: "Recording was stopped",
  },
  EGRESS_LIMIT_REACHED: {
    label: "Limit reached",
    badge: "bg-rose-100 text-rose-800 dark:bg-rose-950/40 dark:text-rose-200",
    dot: "bg-rose-500",
    description: "Limit reached",
  },
  UNKNOWN: {
    label: "Pending",
    badge: "bg-muted text-muted-foreground",
    dot: "bg-muted-foreground",
    description: "Status unavailable",
  },
};

const LEGACY_STATUS_META: Record<number, string> = {
  1: "EGRESS_ACTIVE",
  2: "EGRESS_ENDING",
  3: "EGRESS_COMPLETE",
  4: "EGRESS_FAILED",
  5: "EGRESS_ABORTED",
  6: "EGRESS_LIMIT_REACHED",
};

export default function RecordingView() {
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [activeFilter, setActiveFilter] = useState<RangeFilter>("all");
  const [sortDescending, setSortDescending] = useState(true);
  const [playingRecording, setPlayingRecording] = useState<Recording | null>(
    null
  );
  const [videoUrl, setVideoUrl] = useState("");
  const [loadingVideo, setLoadingVideo] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);

  const fetchRecordings = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const res = await fetch("/api/livekit/recordings", { cache: "no-store" });
      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(errorText || "Failed to load recordings");
      }

      const payload = await res.json();
      const normalized = Array.isArray(payload) ? payload : [];
      setRecordings(normalized);
      setErrorMessage(null);
      setLastUpdated(Date.now());
    } catch (error) {
      console.error("Failed to load recordings", error);
      setErrorMessage(
        error instanceof Error ? error.message : "Failed to load recordings"
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchRecordings();
    const interval = setInterval(fetchRecordings, 15000);
    return () => clearInterval(interval);
  }, [fetchRecordings]);

  const handleStreamVideo = useCallback((recording: Recording) => {
    const playableUrl = recording.streamUrl ?? recording.downloadUrl;
    if (!playableUrl) {
      alert("Recording is not ready yet. Please try again later.");
      return;
    }
    setVideoError(null);
    setPlayingRecording(recording);
    setVideoUrl(playableUrl);
    setLoadingVideo(true);
  }, []);

  const handleDownload = useCallback((recording: Recording) => {
    const targetUrl = recording.downloadUrl || recording.streamUrl;
    if (!targetUrl) {
      alert("Download is not available yet.");
      return;
    }
    const anchor = document.createElement("a");
    anchor.href = targetUrl;
    anchor.download = recording.filename || `recording-${recording.roomName}.webm`;
    anchor.rel = "noopener noreferrer";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  }, []);

  const filteredRecordings = useMemo(() => {
    if (activeFilter === "all") {
      return recordings;
    }

    const now = Date.now();
    const cutoff =
      activeFilter === "week"
        ? now - 7 * 24 * 60 * 60 * 1000
        : now - 30 * 24 * 60 * 60 * 1000;

    return recordings.filter((recording) => {
      const timestamp = recording.startedAt ?? recording.updatedAt;
      if (!timestamp) {
        return false;
      }
      return timestamp >= cutoff;
    });
  }, [recordings, activeFilter]);

  const sortedRecordings = useMemo(() => {
    return [...filteredRecordings].sort((a, b) => {
      const aTime = a.startedAt ?? a.updatedAt ?? 0;
      const bTime = b.startedAt ?? b.updatedAt ?? 0;
      return sortDescending ? bTime - aTime : aTime - bTime;
    });
  }, [filteredRecordings, sortDescending]);

  const stats = useMemo(() => {
    let active = 0;
    let completed = 0;

    recordings.forEach((recording) => {
      if (isActiveStatus(recording)) {
        active += 1;
      } else if (
        recording.status === "EGRESS_COMPLETE" ||
        recording.statusCode === 3
      ) {
        completed += 1;
      }
    });

    return { total: recordings.length, active, completed };
  }, [recordings]);

  const refresh = () => fetchRecordings();

  const hasRecordings = sortedRecordings.length > 0;

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Header */}
      <header className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-600/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 shadow-xs">
            <PlayCircle className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Meeting Recordings
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm text-muted-foreground">
              Stream past video sessions, download mp4/webm archives, and review egress status.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1.5 font-medium text-foreground">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            {stats.active} recording
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1.5 font-medium text-foreground">
            <span className="h-2 w-2 rounded-full bg-blue-500" />
            {stats.completed} ready
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1.5 font-medium text-foreground">
            {stats.total} total
          </span>
        </div>
      </header>

      {/* Filter and Sorting Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {FILTER_OPTIONS.map((filter) => (
            <Button
              key={filter.id}
              variant={filter.id === activeFilter ? "default" : "outline"}
              size="sm"
              onClick={() => setActiveFilter(filter.id)}
              className={
                filter.id === activeFilter
                  ? "h-9 rounded-xl bg-blue-600 text-white hover:bg-blue-700 font-semibold shadow-xs"
                  : "h-9 rounded-xl border-border bg-card hover:bg-muted text-muted-foreground hover:text-foreground text-xs"
              }
            >
              {filter.label}
            </Button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          {lastUpdated && (
            <span className="text-xs text-muted-foreground hidden sm:inline">
              Updated{" "}
              {formatDistanceToNow(new Date(lastUpdated), { addSuffix: true })}
            </span>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={refresh}
            disabled={isRefreshing}
            className="h-9 rounded-xl border-border bg-card hover:bg-muted text-xs gap-1.5"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-9 rounded-xl border-border bg-card hover:bg-muted text-xs gap-1.5"
            onClick={() => setSortDescending((prev) => !prev)}
          >
            <ArrowUpDown className="h-3.5 w-3.5" />
            {sortDescending ? "Newest" : "Oldest"}
          </Button>
        </div>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs sm:text-sm text-destructive font-medium">
          {errorMessage}
        </div>
      )}

      {isLoading ? (
        <LoadingState />
      ) : hasRecordings ? (
        <section className="grid gap-4">
          {sortedRecordings.map((recording) => {
            const meta = getStatusMeta(recording);
            const durationLabel = formatDuration(recording.durationSeconds);
            const startedAt = recording.startedAt;

            const date = startedAt == null ? null : new Date(startedAt);

            const isValidDate = date !== null && !Number.isNaN(date.getTime());

            const startedDate = isValidDate
              ? format(date, "PPP")
              : "Unknown date";

            const startedTime = isValidDate ? format(date, "p") : "--";

            const relative = isValidDate
              ? formatDistanceToNow(date, { addSuffix: true })
              : "Unknown";

            return (
              <Card
                key={recording.id}
                className="rounded-2xl border-border bg-card shadow-sm hover:shadow-md hover:border-blue-500/40 transition-all overflow-hidden"
              >
                <CardContent className="p-0">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-4 sm:p-5">
                    <div className="h-24 w-full sm:w-44 rounded-xl bg-muted/60 border border-border flex items-center justify-center shrink-0 relative overflow-hidden shadow-inner">
                      <Video className="h-8 w-8 text-muted-foreground/60" />
                      <div className="absolute bottom-2 right-2 bg-black/80 font-mono text-white text-[11px] px-2 py-0.5 rounded-md backdrop-blur-xs">
                        {durationLabel}
                      </div>
                    </div>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                          {recording.roomName || "Untitled Meeting"}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${meta.badge}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${meta.dot}`}
                          />
                          {meta.label}
                        </span>
                      </div>
                      <h3 className="font-bold text-base text-foreground truncate">
                        {recording.filename ||
                          `Recording ${recording.egressId}`}
                      </h3>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground pt-0.5">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                          {startedDate}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                          {startedTime}
                        </span>
                        <span>• {relative}</span>
                        {recording.sizeBytes && (
                          <span>• {formatBytes(recording.sizeBytes)}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex gap-2 shrink-0 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-0 border-border">
                      {recording.streamUrl || recording.downloadUrl ? (
                        <>
                          <Button
                            size="sm"
                            disabled={
                              !(recording.streamUrl || recording.downloadUrl)
                            }
                            onClick={() => handleStreamVideo(recording)}
                            className="h-9 rounded-xl bg-blue-600 text-white hover:bg-blue-700 font-semibold px-3.5 shadow-md shadow-blue-500/20 text-xs"
                          >
                            <PlayCircle className="mr-1.5 h-4 w-4" />
                            Stream
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={!recording.downloadUrl}
                            onClick={() => handleDownload(recording)}
                            className="h-9 rounded-xl border-border hover:bg-muted text-xs"
                            title="Download file"
                          >
                            <Download className="h-4 w-4" />
                          </Button>
                        </>
                      ) : (
                        <Button size="sm" variant="outline" disabled className="h-9 rounded-xl text-xs">
                          {meta.description}
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </section>
      ) : (
        <EmptyState />
      )}

      <Dialog
        open={!!playingRecording}
        onOpenChange={(open) => {
          if (!open) {
            setPlayingRecording(null);
            setVideoUrl("");
            setLoadingVideo(false);
            setVideoError(null);
          }
        }}
      >
        <DialogContent className="max-w-4xl rounded-2xl border-border bg-card p-6 shadow-2xl">
          <DialogHeader className="border-b border-border/60 pb-3">
            <DialogTitle className="text-base sm:text-lg font-bold text-foreground">
              {playingRecording?.filename || playingRecording?.roomName}
            </DialogTitle>
          </DialogHeader>
          <div className="aspect-video bg-black rounded-xl overflow-hidden relative shadow-inner">
            {videoUrl ? (
              <>
                {loadingVideo && !videoError && (
                  <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/50 text-white text-sm font-medium">
                    Loading video stream...
                  </div>
                )}
                {videoError && (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-black/80 text-white px-6 text-center">
                    <span className="text-rose-400 font-semibold text-sm">Playback Error</span>
                    <span className="text-xs text-white/70">{videoError}</span>
                  </div>
                )}
                <video
                  key={videoUrl}
                  src={videoUrl}
                  controls
                  autoPlay
                  playsInline
                  preload="metadata"
                  className="w-full h-full"
                  onLoadedMetadata={() => setLoadingVideo(false)}
                  onLoadedData={() => setLoadingVideo(false)}
                  onCanPlay={() => setLoadingVideo(false)}
                  onError={(e) => {
                    setLoadingVideo(false);
                    const mediaError = (e.currentTarget as HTMLVideoElement).error;
                    let msg = "Unable to play recording.";
                    if (mediaError) {
                      const codeMap: Record<number, string> = {
                        1: "MEDIA_ERR_ABORTED (Playback aborted by user)",
                        2: "MEDIA_ERR_NETWORK (Network error occurred)",
                        3: "MEDIA_ERR_DECODE (Decoding error / Corrupt file)",
                        4: "MEDIA_ERR_SRC_NOT_SUPPORTED (Format not supported by browser / server MIME type mismatch)",
                      };
                      const codeText = codeMap[mediaError.code] || `Unknown error code ${mediaError.code}`;
                      msg = `Playback error (${codeText}): ${mediaError.message || "No detailed message from browser"}`;
                    }
                    setVideoError(msg);
                  }}
                />
              </>
            ) : (
              <div className="w-full h-full flex items-center justify-center text-white/70 text-xs">
                Recording is not available yet.
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="grid gap-4">
      {Array.from({ length: 3 }).map((_, index) => (
        <Card key={index} className="rounded-2xl border-dashed border-border bg-card">
          <CardContent className="p-6">
            <div className="flex flex-col gap-3 animate-pulse">
              <div className="h-6 w-1/3 rounded-lg bg-muted" />
              <div className="h-4 w-2/3 rounded-lg bg-muted" />
              <div className="h-4 w-1/2 rounded-lg bg-muted" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function EmptyState() {
  return (
    <Card className="rounded-2xl border-border bg-card shadow-sm">
      <CardHeader className="text-center py-12">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600/10 text-blue-600 dark:text-blue-400 mb-2">
          <Video className="h-8 w-8" />
        </div>
        <CardTitle className="text-lg font-bold text-foreground">No Recordings Yet</CardTitle>
        <CardDescription className="text-xs sm:text-sm text-muted-foreground max-w-sm mx-auto mt-1">
          Meetings you record during live sessions will automatically appear here once finalized.
        </CardDescription>
      </CardHeader>
    </Card>
  );
}

function getStatusMeta(recording: Recording) {
  if (typeof recording.status === "string" && STATUS_META[recording.status]) {
    return STATUS_META[recording.status];
  }

  if (
    typeof recording.status === "number" &&
    STATUS_META[STATUS_META_KEY_LIST[recording.status]]
  ) {
    return STATUS_META[STATUS_META_KEY_LIST[recording.status]];
  }

  if (recording.statusCode !== undefined) {
    const key = LEGACY_STATUS_META[recording.statusCode];
    if (key && STATUS_META[key]) {
      return STATUS_META[key];
    }
  }

  return STATUS_META.UNKNOWN;
}

const STATUS_META_KEY_LIST: Record<number, string> = {
  0: "EGRESS_STARTING",
  1: "EGRESS_ACTIVE",
  2: "EGRESS_ENDING",
  3: "EGRESS_COMPLETE",
  4: "EGRESS_FAILED",
  5: "EGRESS_ABORTED",
  6: "EGRESS_LIMIT_REACHED",
};

function isActiveStatus(recording: Recording) {
  if (typeof recording.status === "string") {
    return (
      recording.status === "EGRESS_STARTING" ||
      recording.status === "EGRESS_ACTIVE" ||
      recording.status === "EGRESS_ENDING"
    );
  }

  if (typeof recording.status === "number") {
    return recording.status >= 0 && recording.status <= 2;
  }

  if (recording.statusCode !== undefined) {
    return recording.statusCode === 1 || recording.statusCode === 2;
  }

  return false;
}

function formatDuration(durationSeconds?: number) {
  if (!durationSeconds || durationSeconds <= 0) {
    return "--:--";
  }

  const hours = Math.floor(durationSeconds / 3600);
  const minutes = Math.floor((durationSeconds % 3600) / 60);
  const seconds = Math.floor(durationSeconds % 60);

  if (hours > 0) {
    return `${hours}h ${minutes.toString().padStart(2, "0")}m`;
  }

  return `${minutes.toString().padStart(2, "0")}m ${seconds
    .toString()
    .padStart(2, "0")}s`;
}

function formatBytes(bytes?: number) {
  if (!bytes || bytes <= 0) {
    return undefined;
  }

  const units = ["B", "KB", "MB", "GB"];
  let index = 0;
  let value = bytes;

  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }

  return `${value.toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}
