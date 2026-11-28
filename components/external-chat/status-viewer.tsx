// components/external-chat/status-viewer.tsx
"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { X, ChevronLeft, ChevronRight, MessageCircle, Send, Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import NextImage from "next/image";

type UserRow = { id: string; clerkId: string; name: string | null; email: string | null; imageUrl?: string | null };
type StatusAttachment = {
  id: string;
  fileName: string;
  mimeType?: string;
  sizeBytes?: number;
  downloadUrl: string;
};
type StatusComment = {
  id: string;
  content: string;
  createdAt: string;
  author: UserRow;
};
type StatusReaction = {
  emoji: string;
  userId: string;
  user: UserRow;
  createdAt: string;
};
type StatusItem = {
  id: string;
  userId: string;
  author: UserRow;
  text: string | null;
  visibility: string;
  publishedAt: string;
  expiresAt: string;
  viewedByViewer: boolean;
  viewerCount: number;
  reactions: Array<{ emoji: string; count: number; viewerReacted?: boolean }>;
  attachment: StatusAttachment | null;
};

interface StatusViewerProps {
  statuses: StatusItem[];
  initialIndex: number;
  onClose: () => void;
  onStatusViewed: (statusId: string) => void;
  onReact: (statusId: string, emoji: string) => void;
  onComment: (statusId: string, content: string) => void;
  onCreateStatus?: () => void;
  currentUserId: string;
}

export default function StatusViewer({
  statuses,
  initialIndex,
  onClose,
  onStatusViewed,
  onReact,
  onComment,
  onCreateStatus,
  currentUserId,
}: StatusViewerProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [comments, setComments] = useState<StatusComment[]>([]);
  const [reactions, setReactions] = useState<StatusReaction[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const progressIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const status = statuses[currentIndex];
  const isOwnStatus = status?.userId === currentUserId;

  // Load comments when comments panel opens
  useEffect(() => {
    if (!status || !showComments) return;
    let cancelled = false;
    fetch(`/api/external-chat/statuses/${status.id}/comments`)
      .then(res => res.json())
      .then(data => {
        if (!cancelled) setComments(data.comments || []);
      })
      .catch(console.error)
      .finally(() => {
        if (!cancelled) setLoadingComments(false);
      });
    return () => {
      cancelled = true;
    };
  }, [status, showComments]);

  // Load reactions
  useEffect(() => {
    if (!status) return;
    let cancelled = false;
    fetch(`/api/external-chat/statuses/${status.id}/reactions`)
      .then(res => res.json())
      .then(data => {
        if (!cancelled) setReactions(data.reactions || []);
      })
      .catch(console.error);
    return () => {
      cancelled = true;
    };
  }, [status]);

  // Mark as viewed
  useEffect(() => {
    if (!status || status.viewedByViewer || isOwnStatus) return;
    onStatusViewed(status.id);
  }, [status, onStatusViewed, isOwnStatus]);

  const nextStatus = useCallback(() => {
    if (currentIndex < statuses.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setProgress(0);
      setShowComments(false);
      setCommentText("");
    } else {
      onClose();
    }
  }, [currentIndex, statuses.length, onClose]);

  const prevStatus = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
      setProgress(0);
      setShowComments(false);
      setCommentText("");
    }
  }, [currentIndex]);

  // Progress bar animation
  useEffect(() => {
    if (!status || isPaused || showComments) return;

    if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);

    const duration = status.attachment?.mimeType?.startsWith("video/") ? 30000 : 5000;
    const interval = 100;
    const step = (interval / duration) * 100;

    progressIntervalRef.current = setInterval(() => {
      setProgress(prev => {
        if (prev >= 100) {
          nextStatus();
          return 0;
        }
        return prev + step;
      });
    }, interval);

    return () => {
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
    };
  }, [currentIndex, isPaused, showComments, status, nextStatus]);

  // Video playback control
  useEffect(() => {
    if (!videoRef.current || !status?.attachment?.mimeType?.startsWith("video/")) return;
    if (isPaused || showComments) {
      videoRef.current.pause();
    } else {
      videoRef.current.play().catch(console.error);
    }
  }, [isPaused, showComments, status]);

  const handleReact = async (emoji: string) => {
    if (!status) return;
    await onReact(status.id, emoji);
    // Refresh reactions
    const res = await fetch(`/api/external-chat/statuses/${status.id}/reactions`);
    const data = await res.json();
    setReactions(data.reactions || []);
  };

  const handleComment = async () => {
    if (!status || !commentText.trim()) return;
    try {
      const response = await fetch(`/api/external-chat/statuses/${status.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: commentText.trim() }),
      });
      const data = await response.json();
      if (response.ok) {
        setComments(prev => [data.comment, ...prev]);
        setCommentText("");
        onComment(status.id, commentText.trim());
      }
    } catch (error) {
      console.error("Failed to comment:", error);
    }
  };

  // Group reactions by emoji for display
  const groupedReactions = reactions.reduce((acc, r) => {
    const existing = acc.find(a => a.emoji === r.emoji);
    if (existing) {
      existing.count++;
      existing.users.push(r.user);
    } else {
      acc.push({ emoji: r.emoji, count: 1, users: [r.user] });
    }
    return acc;
  }, [] as Array<{ emoji: string; count: number; users: UserRow[] }>);

  // If no statuses
  if (statuses.length === 0) {
    return (
      <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center">
        <div className="w-[92vw] max-w-md rounded-2xl border border-border/70 bg-[#FFFFFF] dark:bg-[#1F2C33] p-6 text-center shadow-2xl">
          <Camera className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <h3 className="text-lg font-semibold mb-2 text-foreground">No Status Updates</h3>
          <p className="text-sm text-muted-foreground mb-4">
            There are no status updates to show right now.
          </p>
          {onCreateStatus && (
            <Button onClick={onCreateStatus} className="bg-[#25D366] hover:bg-[#128C7E] text-white">
              Add Your Status
            </Button>
          )}
        </div>
      </div>
    );
  }

  if (!status) return null;

  const isVideo = status.attachment?.mimeType?.startsWith("video/");
  const isImage = status.attachment?.mimeType?.startsWith("image/");

  return (
    <div className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center">
      {/* Close button */}
      <button
        onClick={onClose}
        className="absolute top-[calc(1rem+env(safe-area-inset-top))] right-3 sm:right-4 z-10 p-2 rounded-full bg-black/50 text-white hover:bg-black/70"
        aria-label="Close status viewer"
      >
        <X className="h-5 w-5 sm:h-6 sm:w-6" />
      </button>

      {/* Navigation buttons */}
      {currentIndex > 0 && (
        <button
          onClick={prevStatus}
          className="absolute left-1.5 sm:left-4 top-1/2 -translate-y-1/2 z-10 p-1.5 sm:p-2 rounded-full bg-black/35 sm:bg-black/50 text-white hover:bg-black/70"
          aria-label="Previous status"
        >
          <ChevronLeft className="h-6 w-6 sm:h-8 sm:w-8" />
        </button>
      )}
      {currentIndex < statuses.length - 1 && (
        <button
          onClick={nextStatus}
          className="absolute right-1.5 sm:right-4 top-1/2 -translate-y-1/2 z-10 p-1.5 sm:p-2 rounded-full bg-black/35 sm:bg-black/50 text-white hover:bg-black/70"
          aria-label="Next status"
        >
          <ChevronRight className="h-6 w-6 sm:h-8 sm:w-8" />
        </button>
      )}

      {/* Progress bars */}
      <div className="absolute top-0 left-0 right-0 z-10 flex gap-1 p-2 pt-[calc(0.5rem+env(safe-area-inset-top))]">
        {statuses.map((_, idx) => (
          <div
            key={idx}
            className="flex-1 h-1 bg-white/30 rounded-full overflow-hidden"
          >
            <div
              className="h-full bg-white transition-all duration-100"
              style={{
                width: idx < currentIndex ? "100%" : idx === currentIndex ? `${progress}%` : "0%",
              }}
            />
          </div>
        ))}
      </div>

      {/* Status content */}
      <div
        className="absolute inset-0 flex items-center justify-center cursor-pointer px-10 py-20 sm:px-16 sm:py-24"
        onClick={() => !showComments && setIsPaused(!isPaused)}
      >
        {isVideo && status.attachment && (
          <video
            ref={videoRef}
            src={status.attachment.downloadUrl}
            className="max-h-full max-w-full object-contain"
            autoPlay
            playsInline
            muted={false}
          />
        )}
        {isImage && status.attachment && (
          <NextImage
            src={status.attachment.downloadUrl}
            alt="Status"
            width={800}
            height={800}
            className="max-h-full max-w-full object-contain"
            unoptimized
          />
        )}
        {status.text && !isVideo && !isImage && (
          <div className="max-w-[calc(100%-2rem)] sm:max-w-[75%] text-center">
            <p className="text-white text-lg sm:text-2xl leading-relaxed break-words">{status.text}</p>
          </div>
        )}
      </div>

      {/* Header info */}
      <div className="absolute top-[calc(1rem+env(safe-area-inset-top))] left-3 right-14 sm:left-4 sm:right-20 z-10 flex items-center gap-2.5 sm:gap-3 min-w-0">
        <div className="h-10 w-10 sm:h-12 sm:w-12 shrink-0 rounded-full overflow-hidden bg-white/20">
          {status.author.imageUrl ? (
            <NextImage
              src={status.author.imageUrl}
              alt={status.author.name || "User"}
              width={48}
              height={48}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="h-full w-full flex items-center justify-center text-white text-base sm:text-lg font-semibold">
              {(status.author.name?.[0] || status.author.email?.[0] || "U").toUpperCase()}
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm sm:text-base text-white font-semibold">{status.author.name || status.author.email || "User"}</p>
          <p className="truncate text-white/70 text-xs">
            {new Date(status.publishedAt).toLocaleTimeString()} • {status.viewerCount} views
          </p>
        </div>
      </div>

      {/* Reactions display */}
      {groupedReactions.length > 0 && (
        <div className="absolute bottom-[4.75rem] sm:bottom-24 left-0 right-0 z-10 flex justify-center px-3">
          <div className="flex flex-wrap justify-center gap-2 bg-black/50 rounded-full px-3 sm:px-4 py-1.5 sm:py-2 max-w-full">
            {groupedReactions.map((reaction, idx) => (
              <div key={idx} className="flex items-center gap-1">
                <span className="text-lg sm:text-xl">{reaction.emoji}</span>
                <span className="text-white text-xs">{reaction.count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Action buttons */}
      <div className="absolute bottom-4 pb-[env(safe-area-inset-bottom)] sm:bottom-8 left-0 right-0 z-10 flex justify-center px-3">
        <div className="flex flex-wrap justify-center gap-1.5 sm:gap-2 bg-black/55 rounded-full p-1.5 sm:p-2 max-w-[calc(100vw-1.5rem)] backdrop-blur-sm">
          {["👍", "❤️", "😂", "😮", "😢"].map(emoji => (
            <button
              key={emoji}
              onClick={() => handleReact(emoji)}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/10 hover:bg-white/20 text-lg sm:text-2xl transition-colors"
            >
              {emoji}
            </button>
          ))}
          <button
            onClick={() => {
              const next = !showComments;
              setShowComments(next);
              if (next) {
                setIsPaused(true);
                setLoadingComments(true);
              }
            }}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"
            aria-label="Toggle comments"
          >
            <MessageCircle className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>
        </div>
      </div>

      {/* Comments panel - pauses status when open */}
      {showComments && (
        <div className="absolute bottom-0 left-0 right-0 z-20 bg-[#FFFFFF] dark:bg-[#1F2C33] rounded-t-2xl max-h-[60vh] overflow-hidden flex flex-col">
          <div className="p-4 border-b border-border/60 flex items-center justify-between">
            <h3 className="text-foreground font-semibold">Comments</h3>
            <button onClick={() => setShowComments(false)} className="text-muted-foreground hover:text-foreground">
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {loadingComments && <p className="text-muted-foreground text-center">Loading...</p>}
            {!loadingComments && comments.length === 0 && (
              <p className="text-muted-foreground text-center">No comments yet</p>
            )}
            {comments.map(comment => (
              <div key={comment.id} className="flex gap-3">
                <div className="h-8 w-8 rounded-full overflow-hidden bg-[#25D366]/15 flex-shrink-0 flex items-center justify-center">
                  {comment.author.imageUrl ? (
                    <NextImage
                      src={comment.author.imageUrl}
                      alt=""
                      width={32}
                      height={32}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-xs font-semibold text-[#25D366]">
                      {(comment.author.name?.[0] || comment.author.email?.[0] || "U").toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="flex-1">
                  <p className="text-foreground text-sm">
                    <span className="font-semibold">{comment.author.name || comment.author.email || "User"}</span>
                    {" "}{comment.content}
                  </p>
                  <p className="text-muted-foreground text-xs mt-1">
                    {new Date(comment.createdAt).toLocaleTimeString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
          <div className="p-4 border-t border-border/60 flex gap-2 bg-[#F0F2F5] dark:bg-[#2A3942]">
            <Input
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Send a message..."
              className="flex-1 bg-[#FFFFFF] dark:bg-[#1F2C33] border-[#E9EDEF] dark:border-[#2A3942] text-foreground placeholder:text-muted-foreground"
              onKeyDown={(e) => e.key === "Enter" && handleComment()}
            />
            <Button onClick={handleComment} size="icon" className="bg-[#25D366] hover:bg-[#128C7E] text-white">
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Pause indicator */}
      {isPaused && !showComments && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10">
          <div className="w-16 h-16 rounded-full bg-black/50 flex items-center justify-center">
            <div className="w-0 h-0 border-t-[12px] border-t-transparent border-l-[20px] border-l-white border-b-[12px] border-b-transparent ml-1" />
          </div>
        </div>
      )}
    </div>
  );
}