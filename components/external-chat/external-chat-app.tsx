"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Bell,
  CalendarPlus,
  ChevronRight,
  ChevronLeft,
  Download,
  FileImage,
  HelpCircle,
  Info,
  LogIn,
  Loader2,
  MessageSquare,
  Mic,
  MoreVertical,
  PanelLeft,
  Paperclip,
  Pin,
  Upload,
  Phone,
  PlusCircle,
  Settings2,
  Shield,
  Reply,
  Search,
  Send,
  Smile,
  Star,
  StarOff,
  UserPlus,
  UserX,
  Video,
  Vote,
  X,
  Type,
  Trash2,
  Lock,
  Unlock,
  ShieldCheck,
  Languages,
  CircleDot,
  PhoneIncoming,
  PhoneOutgoing,
  PhoneMissed,
  Palette,
  Pause,
  Play,
  XCircle,
  History,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { copyToClipboard } from "@/lib/utils";
import ThemeToggle from "@/components/navigation/theme-toggle";
import { ChatPanel, ChatShell, OnlineDot, SidebarFilterTabs, type FilterTab } from "@/components/external-chat/chat-system";
import CallSelectorModal from "@/components/external-chat/call-selector-modal";
import DirectCallModal from "@/components/external-chat/direct-call-modal";
import IncomingCallModal from "@/components/external-chat/incoming-call-modal";
import StatusTabContent from "@/components/external-chat/status-tab-content";
import StatusViewer from "@/components/external-chat/status-viewer";
import InviteFriendsPanel from "@/components/invitations/invite-friends-panel";
import {
  computeKeyFingerprint,
  decryptMessageText,
  derivePairwiseAesKey,
  encryptMessageText,
  ensureIdentityKeyPair,
  generateGroupAesKey,
  isWebCryptoSupported,
  unwrapGroupKey,
  wrapGroupKeyForMember,
  type E2EEEnvelope,
} from "@/lib/e2ee-crypto";

type Room = {
  id: string;
  code: string;
  name: string;
  type: "direct" | "group" | "channel";
  unreadCount: number;
  description?: string | null;
  isPrivate?: boolean;
  e2eeEnabled?: boolean;
  avatarUrl?: string | null;
  archivedAt?: string | null;
  hiddenAt?: string | null;
  canSend?: boolean;
  viewerMembership?: { role: string; leftAt?: string | null; removedAt?: string | null } | null;
  members?: Array<{ id: string; userId: string; role: string; user: UserRow }>;
};
type UserRow = {
  id: string;
  clerkId: string;
  name: string | null;
  email: string | null;
  imageUrl?: string | null;
  e2eePublicKey?: string | null;
};
type OutgoingPending = { id: string; receiver: UserRow };
type CallHistoryItem = {
  id: string;
  roomId: string;
  type: "audio" | "video";
  status: string;
  livekitRoomName: string;
  startedBy: string;
  startedAt: string;
  endedAt: string | null;
  durationSec: number | null;
  room?: { id: string; code: string; name: string; type: string };
  starter?: UserRow;
  participants?: Array<{ userId: string; state: string; user: UserRow }>;
};
type IncomingCallData = {
  id: string;
  type: "audio" | "video";
  livekitRoomName: string;
  starter: {
    id: string;
    name: string | null;
    email: string | null;
    imageUrl?: string | null;
  };
  roomCode: string;
};
type ServerStarredItem = {
  id: string;
  starredAt: string;
  roomCode: string;
  roomName: string;
  content: string;
  createdAt: string;
  sender: UserRow;
  attachment: { id: string; fileName: string; downloadUrl: string } | null;
};
type WallpaperPresetId = "doodle" | "minimal" | "emerald" | "ocean" | "sunset" | "custom";
type MultipartUploadProgress = {
  active: boolean;
  paused: boolean;
  fileName: string;
  fileSize: number;
  uploadedBytes: number;
  completedParts: number;
  totalParts: number;
  sessionId: string | null;
  roomCode: string;
};
type TranslatedState = {
  translatedText: string;
  detectedSourceLanguage?: string;
  targetLanguage: string;
  loading?: boolean;
  showOriginal?: boolean;
};
type Pending = { id: string; sender: UserRow; receiver: UserRow };
type Connection = {
  id: string;
  userA: UserRow;
  userB: UserRow;
  directRoom: { id: string; code: string; name: string };
};
type Message = {
  id: string;
  roomId?: string;
  sender: UserRow;
  content: string;
  type: "text" | "note" | "poll";
  metadata: unknown;
  mentions?: string[];
  replyToId: string | null;
  editedAt: string | null;
  pinnedAt: string | null;
  createdAt: string;
  attachment: { id: string; fileName: string; mimeType?: string; sizeBytes?: number; downloadUrl: string } | null;
  reactions?: Array<{ emoji: string; user: UserRow }>;
  seenBy: Array<{ userId: string; seenAt?: string; user?: UserRow }>;
  optimistic?: boolean;
  failed?: boolean;
};

type LinkPreview = {
  url: string;
  title: string;
  description?: string;
  image?: string;
  siteName?: string;
};

type InAppNotification = {
  id: string;
  level: "info" | "success" | "error";
  title: string;
  message?: string;
  createdAt: number;
};
type ActivityLog = {
  id: string;
  action: string;
  details?: Record<string, unknown> | null;
  createdAt: string;
  user: UserRow;
};
type InvitePreview = {
  room: { id: string; code: string; name: string; description?: string | null; avatarUrl?: string | null; memberCount: number };
  alreadyMember: boolean;
};

const REACTIONS = ["👍", "❤️", "😂", "🎉", "🔥"];
const MESSAGE_PAGE_SIZE = 60;
const TIMELINE_WINDOW_SIZE = 260;
const NOTE_COLORS = [
  { id: "amber", label: "Amber", className: "border-amber-500/40 bg-amber-500/18" },
  { id: "emerald", label: "Emerald", className: "border-emerald-500/40 bg-emerald-500/16" },
  { id: "sky", label: "Sky", className: "border-sky-500/40 bg-sky-500/16" },
  { id: "rose", label: "Rose", className: "border-rose-500/40 bg-rose-500/16" },
  { id: "violet", label: "Violet", className: "border-violet-500/40 bg-violet-500/16" },
] as const;
type NoteColorId = (typeof NOTE_COLORS)[number]["id"];

const WALLPAPER_PRESETS: Array<{ id: WallpaperPresetId; label: string; preview: string }> = [
  { id: "doodle", label: "Classic Doodle", preview: "#efeae2" },
  { id: "minimal", label: "Minimal Slate", preview: "#111b21" },
  { id: "emerald", label: "Emerald Mist", preview: "linear-gradient(135deg, #064e3b, #0f172a)" },
  { id: "ocean", label: "Deep Ocean", preview: "linear-gradient(135deg, #0f172a, #164e63)" },
  { id: "sunset", label: "Warm Horizon", preview: "linear-gradient(135deg, #3b0764, #7c2d12)" },
  { id: "custom", label: "Custom", preview: "#1f2937" },
];

const TRANSLATION_LANGUAGES = [
  { code: "en", label: "English" },
  { code: "es", label: "Spanish" },
  { code: "fr", label: "French" },
  { code: "de", label: "German" },
  { code: "hi", label: "Hindi" },
  { code: "pt", label: "Portuguese" },
  { code: "ar", label: "Arabic" },
  { code: "ja", label: "Japanese" },
  { code: "zh", label: "Chinese" },
];

function isE2EEEnvelope(value: unknown): value is { e2ee: E2EEEnvelope } {
  if (!value || typeof value !== "object") return false;
  const candidate = (value as { e2ee?: E2EEEnvelope }).e2ee;
  return Boolean(candidate && candidate.alg === "AES-GCM" && candidate.iv && candidate.ciphertext);
}

async function api<T>(url: string, init?: RequestInit) {
  const method = (init?.method || "GET").toUpperCase();
  const requestInit: RequestInit = {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
    credentials: "same-origin",
    cache: "no-store",
  };
  let res = await fetch(url, requestInit);
  if (res.status === 401 && (method === "GET" || method === "HEAD")) {
    await new Promise((resolve) => setTimeout(resolve, 300));
    res = await fetch(url, requestInit);
  }
  const body = (await res.json().catch(() => ({}))) as T & { error?: string; setupRequired?: boolean };
  if (!res.ok) {
    const e = new Error(body.error || "Request failed");
    (e as Error & { setupRequired?: boolean }).setupRequired = body.setupRequired;
    (e as Error & { status?: number }).status = res.status;
    throw e;
  }
  return body;
}

type ApiError = Error & { setupRequired?: boolean; status?: number };

function pollMeta(metadata: unknown) {
  if (!metadata || typeof metadata !== "object") return null;
  const poll = (metadata as { poll?: { question?: string; options?: Array<{ id: string; text: string; voters?: string[] }> } }).poll;
  if (!poll?.options) return null;
  return poll;
}

function userLabel(user: Pick<UserRow, "name" | "email">) {
  return user.name || user.email || "Unknown user";
}

function userInitials(label: string) {
  return label
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("") || "U";
}

function UserAvatar({
  user,
  className,
  fallbackClassName,
}: {
  user: Pick<UserRow, "name" | "email" | "imageUrl"> | null | undefined;
  className: string;
  fallbackClassName?: string;
}) {
  const label = userLabel(user || { name: null, email: null });
  if (user?.imageUrl) {
    return <img src={user.imageUrl} alt={label} className={className} />;
  }

  return <div className={fallbackClassName || className}>{userInitials(label)}</div>;
}

function roomAvatarUser(room: Room, selfUserId: string | null) {
  if (room.type !== "direct" || !selfUserId) return null;
  return room.members?.find((member) => member.user.id !== selfUserId)?.user || null;
}

function noteColorFromMetadata(metadata: unknown): NoteColorId {
  if (!metadata || typeof metadata !== "object") return "amber";
  const value = (metadata as { noteColor?: string }).noteColor;
  return NOTE_COLORS.some((item) => item.id === value) ? (value as NoteColorId) : "amber";
}

function roomAvatarImage(room: Room, selfUserId: string | null) {
  const directPeer = roomAvatarUser(room, selfUserId);
  if (directPeer?.imageUrl) return directPeer.imageUrl;
  if (room.type !== "direct" && room.avatarUrl) return room.avatarUrl;
  return null;
}

function firstUrl(content: string) {
  const match = content.match(/https?:\/\/[^\s]+/i);
  return match?.[0] || null;
}

function isAudioAttachment(attachment: Message["attachment"]) {
  if (!attachment) return false;
  const lower = attachment.fileName.toLowerCase();
  return (
    lower.endsWith(".mp3") ||
    lower.endsWith(".wav") ||
    lower.endsWith(".webm") ||
    lower.endsWith(".ogg") ||
    lower.endsWith(".m4a") ||
    (attachment.mimeType || "").startsWith("audio/")
  );
}

function isImageAttachment(attachment: Message["attachment"]) {
  if (!attachment) return false;
  const lower = attachment.fileName.toLowerCase();
  return (
    lower.endsWith(".png") ||
    lower.endsWith(".jpg") ||
    lower.endsWith(".jpeg") ||
    lower.endsWith(".webp") ||
    lower.endsWith(".gif") ||
    (attachment.mimeType || "").startsWith("image/")
  );
}

function mentionToken(user: UserRow) {
  const fromName = (user.name || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "");
  if (fromName.length >= 2) return fromName;
  const fromEmail = (user.email || "").split("@")[0]?.toLowerCase().replace(/[^a-z0-9._-]+/g, "") || "";
  if (fromEmail.length >= 2) return fromEmail;
  return user.clerkId.toLowerCase().replace(/[^a-z0-9._-]+/g, "").slice(0, 20) || "user";
}

function highlightContent(content: string, q: string): ReactNode {
  const term = q.trim();
  if (!term) return content;
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(${escaped})`, "ig");
  const parts = content.split(re);
  const lower = term.toLowerCase();
  return parts.map((part, idx) =>
    part.toLowerCase() === lower ? (
      <mark key={`m-${idx}`} className="rounded bg-amber-400/35 px-0.5 text-foreground">
        {part}
      </mark>
    ) : (
      <span key={`t-${idx}`}>{part}</span>
    )
  );
}

function renderMessageContent(content: string, q: string): ReactNode {
  const parts = content.split(/(https?:\/\/[^\s]+)/gi);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (/^https?:\/\/[^\s]+$/i.test(part)) {
      return (
        <a
          key={`url-${idx}`}
          href={part}
          target="_blank"
          rel="noreferrer"
          className="break-all underline decoration-primary/50 underline-offset-2 hover:text-primary"
        >
          {part}
        </a>
      );
    }
    return <span key={`txt-${idx}`}>{highlightContent(part, q)}</span>;
  });
}

function formatDuration(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60)
    .toString()
    .padStart(2, "0");
  const s = (total % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, idx);
  return `${value.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

function preferredAudioMimeType() {
  if (typeof MediaRecorder === "undefined") return "";
  const supported = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"];
  return supported.find((type) => MediaRecorder.isTypeSupported(type)) || "";
}

function reactionSummary(reactions: Array<{ emoji: string; user: UserRow }> | undefined) {
  const map = new Map<string, number>();
  for (const r of reactions || []) {
    map.set(r.emoji, (map.get(r.emoji) || 0) + 1);
  }
  return [...map.entries()].map(([emoji, count]) => ({ emoji, count }));
}

async function imageFileToDataUrl(file: File, maxDimension = 720, quality = 0.82) {
  const source = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(new Error("Failed to read image"));
    reader.readAsDataURL(file);
  });
  if (!source) throw new Error("Failed to read image");

  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to decode image"));
    img.src = source;
  });

  const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.drawImage(image, 0, 0, width, height);
  return canvas.toDataURL("image/jpeg", quality);
}

function dayLabel(value: string) {
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export default function ExternalChatApp() {
  const router = useRouter();
  const { isLoaded: authLoaded, userId: authUserId } = useAuth();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [activeRoomCode, setActiveRoomCode] = useState("");
  const [search, setSearch] = useState("");
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [loadingOlderMessages, setLoadingOlderMessages] = useState(false);
  const [messagesHasMore, setMessagesHasMore] = useState(false);
  const [messagesNextCursor, setMessagesNextCursor] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [setupRequired, setSetupRequired] = useState(false);
  const [authCooldownUntil, setAuthCooldownUntil] = useState(0);

  const [incoming, setIncoming] = useState<Pending[]>([]);
  const [outgoingRequests, setOutgoingRequests] = useState<OutgoingPending[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [navSection, setNavSection] = useState<"chats" | "calls" | "status" | "friends" | "invite">("chats");
  const [directoryUsers, setDirectoryUsers] = useState<UserRow[]>([]);
  const [directorySearch, setDirectorySearch] = useState("");
  const [loadingDirectory, setLoadingDirectory] = useState(false);
  const [desktopChatSearch, setDesktopChatSearch] = useState("");
  const [callHistory, setCallHistory] = useState<CallHistoryItem[]>([]);
  const [loadingCalls, setLoadingCalls] = useState(false);
  const [callHistoryFilter, setCallHistoryFilter] = useState<"all" | "missed" | "incoming" | "outgoing" | "audio" | "video">("all");
  const [incomingCall, setIncomingCall] = useState<IncomingCallData | null>(null);
  const [statusViewer, setStatusViewer] = useState<{
    statuses: Parameters<typeof StatusViewer>[0]["statuses"];
    initialIndex: number;
  } | null>(null);
  const [remoteTypingByRoom, setRemoteTypingByRoom] = useState<Record<string, Record<string, { name: string; expiresAt: number }>>>({});
  const [wallpaperPreset, setWallpaperPreset] = useState<WallpaperPresetId>("doodle");
  const [customWallpaperColor, setCustomWallpaperColor] = useState("#0f172a");
  const [customWallpaperImage, setCustomWallpaperImage] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState("en");
  const [autoTranslate, setAutoTranslate] = useState(false);
  const [browserNotifications, setBrowserNotifications] = useState(false);
  const [pushPermission, setPushPermission] = useState<string>("default");
  const [e2eeFingerprint, setE2eeFingerprint] = useState<string | null>(null);
  const [serverStarred, setServerStarred] = useState<ServerStarredItem[]>([]);
  const [translatedByMsgId, setTranslatedByMsgId] = useState<Record<string, TranslatedState>>({});
  const [uploadLimits, setUploadLimits] = useState({
    directUploadLimitBytes: 25 * 1024 * 1024,
    maxMultipartUploadBytes: 10 * 1024 * 1024 * 1024,
    recommendedChunkSizeBytes: 16 * 1024 * 1024,
    supportsMultipartUploads: true,
  });
  const [multipartProgress, setMultipartProgress] = useState<MultipartUploadProgress | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<UserRow[]>([]);
  const [selectedGroupMemberIds, setSelectedGroupMemberIds] = useState<string[]>([]);
  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [createGroupName, setCreateGroupName] = useState("");
  const [searching, setSearching] = useState(false);
  const [messageSearchIndex, setMessageSearchIndex] = useState(0);
  const [messageSearchOpen, setMessageSearchOpen] = useState(false);
  const [emojiTrayOpen, setEmojiTrayOpen] = useState(false);
  const [menuOpenForRoomCode, setMenuOpenForRoomCode] = useState<string | null>(null);
  const [messageMenuOpenId, setMessageMenuOpenId] = useState<string | null>(null);
  const [infoPanelCollapsed, setInfoPanelCollapsed] = useState(true);
  const [filterTab, setFilterTab] = useState<FilterTab>("all");
  const [starredRoomCodes, setStarredRoomCodes] = useState<string[]>([]);
  const [starredPanelOpen, setStarredPanelOpen] = useState(false);
  const [mobileChatSearch, setMobileChatSearch] = useState("");
  const [incomingPanelOpen, setIncomingPanelOpen] = useState(false);
  const [archivedOpen, setArchivedOpen] = useState(true);
  const [hiddenRoomCodes, setHiddenRoomCodes] = useState<string[]>([]);
  const [threadParentId, setThreadParentId] = useState<string | null>(null);
  const [threadOpen, setThreadOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [actionSheetOpen, setActionSheetOpen] = useState(false);
  const [actionSheetMessageId, setActionSheetMessageId] = useState<string | null>(null);
  const [profileSettingsOpen, setProfileSettingsOpen] = useState(false);
  const [groupSettingsOpen, setGroupSettingsOpen] = useState(false);
  const [groupSettingsTab, setGroupSettingsTab] = useState<"general" | "members" | "activity">("general");
  const [groupNameDraft, setGroupNameDraft] = useState("");
  const [groupDescriptionDraft, setGroupDescriptionDraft] = useState("");
  const [groupAvatarDraft, setGroupAvatarDraft] = useState("");
  const [groupActivityLogs, setGroupActivityLogs] = useState<ActivityLog[]>([]);
  const [loadingGroupActivity, setLoadingGroupActivity] = useState(false);
  const [createGroupQuery, setCreateGroupQuery] = useState("");
  const [createGroupResults, setCreateGroupResults] = useState<UserRow[]>([]);
  const [creatingGroupSearch, setCreatingGroupSearch] = useState(false);
  const [groupMemberSearch, setGroupMemberSearch] = useState("");
  const [groupMemberSearchResults, setGroupMemberSearchResults] = useState<UserRow[]>([]);
  const [groupMemberSearchLoading, setGroupMemberSearchLoading] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [inAppNotifications, setInAppNotifications] = useState<InAppNotification[]>([]);
  const [inviteShareOpen, setInviteShareOpen] = useState(false);
  const [inviteShareText, setInviteShareText] = useState("");
  const [inviteJoinOpen, setInviteJoinOpen] = useState(false);
  const [inviteJoinCode, setInviteJoinCode] = useState("");
  const [invitePreview, setInvitePreview] = useState<InvitePreview | null>(null);
  const [inviteLoading, setInviteLoading] = useState(false);
  const [selfUser, setSelfUser] = useState<UserRow | null>(null);
  const [callOverlayOpen, setCallOverlayOpen] = useState(false);
  const [callSelectorOpen, setCallSelectorOpen] = useState(false);
  const [activeCall, setActiveCall] = useState<{ type: "audio" | "video"; targetUser: UserRow | null } | null>(null);
  const [meetingCodeInput, setMeetingCodeInput] = useState("");
  const [notificationSoundOn, setNotificationSoundOn] = useState(true);
  const [privacyModeOn, setPrivacyModeOn] = useState(false);
  const [compactMode, setCompactMode] = useState(false);
  const [profileImageUrl, setProfileImageUrl] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordingMs, setRecordingMs] = useState(0);
  const [mentionOpen, setMentionOpen] = useState(false);
  const [mentionTerm, setMentionTerm] = useState("");
  const [mentionResults, setMentionResults] = useState<UserRow[]>([]);
  const [mentionLoading, setMentionLoading] = useState(false);
  const [mentionIndex, setMentionIndex] = useState(0);
  const [linkPreviews, setLinkPreviews] = useState<Record<string, LinkPreview | null>>({});
  const [pendingNewCount, setPendingNewCount] = useState(0);
  const [draftByRoom, setDraftByRoom] = useState<Record<string, string>>({});
  const [lightboxImage, setLightboxImage] = useState<{ src: string; alt: string } | null>(null);
  const [realtimeConnected, setRealtimeConnected] = useState(true);
  const [networkOnline, setNetworkOnline] = useState(true);
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [bookmarkedMessageIds, setBookmarkedMessageIds] = useState<string[]>([]);
  const [fontScale, setFontScale] = useState<"sm" | "md" | "lg">("md");
  const [helpOpen, setHelpOpen] = useState(false);
  const [dropActive, setDropActive] = useState(false);
  const [undoSend, setUndoSend] = useState<{ tempId: string; until: number } | null>(null);

  const [messageType, setMessageType] = useState<"text" | "note" | "poll">("text");
  const [text, setText] = useState("");
  const [replyToId, setReplyToId] = useState<string | null>(null);
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState(["", ""]);
  const [noteColor, setNoteColor] = useState<NoteColorId>("amber");
  const [attachment, setAttachment] = useState<{ id: string; fileName: string; downloadUrl: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const profileImageInputRef = useRef<HTMLInputElement>(null);
  const groupAvatarInputRef = useRef<HTMLInputElement>(null);
  const composerFormRef = useRef<HTMLFormElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const draftByRoomRef = useRef<Record<string, string>>({});
  const roomsRef = useRef<Room[]>([]);
  const skipNextDraftPersistRef = useRef(false);
  const messageListRef = useRef<HTMLDivElement | null>(null);
  const messageNodeRefs = useRef<Record<string, HTMLElement | null>>({});
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordingChunksRef = useRef<BlobPart[]>([]);
  const recordingStreamRef = useRef<MediaStream | null>(null);
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const undoBannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingEmitRef = useRef<number>(0);
  const lastSeenMessageIdRef = useRef<string | null>(null);
  const shouldStickToBottomRef = useRef(true);
  const eventRef = useRef<EventSource | null>(null);
  const realtimeRefreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const swipeStartXRef = useRef<number | null>(null);
  const lastGroupSettingsRoomRef = useRef<string | null>(null);
  const inviteParamHandledRef = useRef(false);
  const e2eeIdentityRef = useRef<{ publicKeyJwkString: string; privateKey: CryptoKey } | null>(null);
  const e2eeRoomKeysRef = useRef<Map<string, CryptoKey>>(new Map());
  const multipartPauseRef = useRef(false);
  const multipartAbortRef = useRef(false);
  const dismissedCallIdsRef = useRef<Set<string>>(new Set());
  const notifiedCallIdsRef = useRef<Set<string>>(new Set());

  const activeRoom = useMemo(() => rooms.find((r) => r.code === activeRoomCode) || null, [rooms, activeRoomCode]);
  const selfUserId = selfUser?.id || null;
  const connectedPeerUsers = useMemo(() => {
    if (!selfUserId) return [] as UserRow[];
    return connections.map((c) => (c.userA.id === selfUserId ? c.userB : c.userA));
  }, [connections, selfUserId]);
  const activeRoomTypingUsers = useMemo(() => {
    if (!activeRoomCode) return [] as string[];
    const now = Date.now();
    const roomMap = remoteTypingByRoom[activeRoomCode] || {};
    return Object.entries(roomMap)
      .filter(([, entry]) => entry.expiresAt > now)
      .map(([, entry]) => entry.name);
  }, [activeRoomCode, remoteTypingByRoom]);
  const pushNotification = useCallback((entry: Omit<InAppNotification, "id" | "createdAt">) => {
    const id = `n-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setInAppNotifications((prev) => [{ ...entry, id, createdAt: Date.now() }, ...prev].slice(0, 30));
  }, []);
  const dismissNotification = useCallback((id: string) => {
    setInAppNotifications((prev) => prev.filter((item) => item.id !== id));
  }, []);
  const activeRoomPeer = useMemo(() => {
    if (!activeRoom || activeRoom.type !== "direct" || !selfUserId) return null;
    return activeRoom.members?.find((member) => member.user.id !== selfUserId)?.user || null;
  }, [activeRoom, selfUserId]);
  const replying = useMemo(() => (replyToId ? messages.find((m) => m.id === replyToId) || null : null), [messages, replyToId]);
  const visibleRooms = useMemo(() => rooms.filter((room) => !hiddenRoomCodes.includes(room.code)), [rooms, hiddenRoomCodes]);
  const archivedRooms = useMemo(() => visibleRooms.filter((room) => Boolean(room.archivedAt)), [visibleRooms]);
  const starredRoomCodeSet = useMemo(() => {
    const codes = new Set(starredRoomCodes);
    for (const s of serverStarred) codes.add(s.roomCode);
    return codes;
  }, [starredRoomCodes, serverStarred]);
  const filteredRooms = useMemo(() => {
    const term = desktopChatSearch.trim().toLowerCase();
    return visibleRooms.filter((room) => {
      if (room.archivedAt) return false;
      if (term && !room.name?.toLowerCase().includes(term)) return false;
      if (filterTab === "unread") return room.unreadCount > 0;
      if (filterTab === "groups") return room.type === "group";
      if (filterTab === "starred") return starredRoomCodeSet.has(room.code);
      return true;
    });
  }, [visibleRooms, desktopChatSearch, filterTab, starredRoomCodeSet]);
  const sharedMedia = useMemo(
    () => messages.filter((m) => Boolean(m.attachment)).slice(-6),
    [messages]
  );
  const messageMatches = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return [] as string[];
    return messages.filter((m) => m.content.toLowerCase().includes(term)).map((m) => m.id);
  }, [messages, search]);
  const mentionNotifications = useMemo(() => {
    if (!selfUserId) return [] as Message[];
    return messages
      .filter((m) => (m.mentions || []).some((token) => token))
      .filter((m) => m.sender.id !== selfUserId)
      .slice(-5)
      .reverse();
  }, [messages, selfUserId]);
  const firstUnreadMessageId = useMemo(() => {
    if (!selfUserId) return null;
    return (
      messages.find(
        (m) =>
          m.sender.id !== selfUserId &&
          m.sender.clerkId !== "self" &&
          !m.seenBy.some((s) => s.userId === selfUserId)
      )?.id || null
    );
  }, [messages, selfUserId]);
  const timelineItems = useMemo(() => {
    const items: Array<{ kind: "day"; key: string; label: string } | { kind: "unread"; key: string } | { kind: "message"; key: string; message: Message }> = [];
    let lastDay = "";
    for (const m of messages) {
      const label = dayLabel(m.createdAt);
      if (label !== lastDay) {
        items.push({ kind: "day", key: `day-${new Date(m.createdAt).toDateString()}`, label });
        lastDay = label;
      }
      if (firstUnreadMessageId && m.id === firstUnreadMessageId) {
        items.push({ kind: "unread", key: `unread-${m.id}` });
      }
      items.push({ kind: "message", key: m.id, message: m });
    }
    return items;
  }, [messages, firstUnreadMessageId]);
  const visibleTimelineItems = useMemo(() => {
    if (search.trim() || pinnedOnly) return timelineItems;
    const offset = Math.max(0, timelineItems.length - TIMELINE_WINDOW_SIZE);
    return timelineItems.slice(offset);
  }, [timelineItems, search, pinnedOnly]);
  const bookmarkedMessages = useMemo(
    () => messages.filter((m) => bookmarkedMessageIds.includes(m.id)),
    [messages, bookmarkedMessageIds]
  );
  const mutualGroups = useMemo(() => {
    if (!selfUserId || !activeRoomPeer) return [] as Room[];
    return rooms.filter(
      (room) =>
        room.type === "group" &&
        room.members?.some((member) => member.user.id === selfUserId) &&
        room.members?.some((member) => member.user.id === activeRoomPeer.id)
    );
  }, [activeRoomPeer, rooms, selfUserId]);
  const messageTextClass = fontScale === "sm" ? "text-[13px]" : fontScale === "lg" ? "text-[15px]" : "text-sm";
  const pinnedMessages = useMemo(
    () => messages.filter((m) => Boolean(m.pinnedAt)).slice(-4),
    [messages]
  );
  const actionSheetMessage = useMemo(
    () => (actionSheetMessageId ? messages.find((m) => m.id === actionSheetMessageId) || null : null),
    [messages, actionSheetMessageId]
  );
  const threadParent = useMemo(
    () => (threadParentId ? messages.find((m) => m.id === threadParentId) || null : null),
    [messages, threadParentId]
  );
  const threadReplies = useMemo(
    () => (threadParentId ? messages.filter((m) => m.replyToId === threadParentId) : []),
    [messages, threadParentId]
  );
  const messageById = useMemo(() => {
    const map = new Map<string, Message>();
    for (const m of messages) map.set(m.id, m);
    return map;
  }, [messages]);
  const activeRoomSubtitle = useMemo(() => {
    if (!activeRoom) return "No conversation selected";
    if (activeRoom.type === "direct" && activeRoomPeer) return activeRoomPeer.email || "Direct chat";
    if (activeRoom.type === "group") return "Group chat";
    if (activeRoom.type === "channel") return "Channel";
    return "Direct chat";
  }, [activeRoom, activeRoomPeer]);
  const activeViewerRole = activeRoom?.viewerMembership?.role || null;
  const canManageMembers = activeRoom?.type === "group" && (activeViewerRole === "owner" || activeViewerRole === "admin");
  const isOwnerInActiveRoom = activeViewerRole === "owner";
  const canSendInActiveRoom = Boolean(activeRoom?.canSend);
  const isFormerMemberInActiveRoom = Boolean(
    activeRoom?.viewerMembership && (activeRoom.viewerMembership.leftAt || activeRoom.viewerMembership.removedAt)
  );
  const authCoolingDown = authCooldownUntil > Date.now();
  const authReady = authLoaded && Boolean(authUserId);

  useEffect(() => {
    roomsRef.current = rooms;
  }, [rooms]);

  const handleApiError = useCallback((err: unknown, fallback: string) => {
    const e = err as ApiError;
    if (e?.status === 401) {
      // Pause background refresh briefly to avoid 401 storms during auth refresh windows.
      setAuthCooldownUntil(Date.now() + 8000);
      setError("");
      eventRef.current?.close();
      eventRef.current = null;
      return;
    }
    const message = e?.message || fallback;
    setError(message);
    pushNotification({ level: "error", title: "Action failed", message });
    const needsSetup = Boolean(e?.setupRequired);
    setSetupRequired(needsSetup);
    if (needsSetup) {
      eventRef.current?.close();
      eventRef.current = null;
      setRooms([]);
      setMessages([]);
      setIncoming([]);
      setConnections([]);
      setActiveRoomCode("");
    }
  }, [pushNotification]);

  const showBrowserNotification = useCallback(
    async (title: string, body: string, tag?: string, url = "/dashboard/external-chat") => {
      if (typeof window === "undefined" || !("Notification" in window)) return;
      if (Notification.permission !== "granted") return;
      try {
        if ("serviceWorker" in navigator) {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) {
            await reg.showNotification(title, {
              body,
              tag,
              icon: "/favicon.ico",
              data: { url },
            });
            return;
          }
        }
        new Notification(title, { body, tag, icon: "/favicon.ico" });
      } catch {
        // Ignore notification errors in restricted browser contexts
      }
    },
    []
  );

  const requestBrowserPushPermission = useCallback(async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      pushNotification({ level: "error", title: "Not supported", message: "Browser notifications are unavailable here." });
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setPushPermission(perm);
      if (perm !== "granted") {
        setBrowserNotifications(false);
        return;
      }
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.register("/sw.js");
        let endpoint = `browser://${selfUserId || "web"}`;
        let keys: { p256dh?: string; auth?: string } | undefined;
        try {
          const meta = await api<{ vapidPublicKey?: string | null }>("/api/external-chat/notifications/subscribe");
          if (meta.vapidPublicKey && reg.pushManager) {
            const sub = await reg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: meta.vapidPublicKey,
            });
            const json = sub.toJSON();
            if (json.endpoint) endpoint = json.endpoint;
            keys = { p256dh: json.keys?.p256dh, auth: json.keys?.auth };
          }
        } catch {
          // VAPID optional; browser Notification + ServiceWorker still works
        }
        await api("/api/external-chat/notifications/subscribe", {
          method: "POST",
          body: JSON.stringify({ endpoint, keys }),
        }).catch(() => undefined);
        await reg.showNotification("AIConnect Alerts Active", {
          body: "You will be notified of incoming messages and calls.",
          icon: "/favicon.ico",
        });
      }
      setBrowserNotifications(true);
      await api("/api/external-chat/profile", {
        method: "PATCH",
        body: JSON.stringify({ chatPreferences: { browserNotifications: true } }),
      }).catch(() => undefined);
    } catch (err) {
      handleApiError(err, "Failed to enable browser alerts");
    }
  }, [handleApiError, pushNotification, selfUserId]);

  const resolveRoomAesKey = useCallback(async (roomCode: string): Promise<CryptoKey | null> => {
    if (!isWebCryptoSupported()) return null;
    const cached = e2eeRoomKeysRef.current.get(roomCode);
    if (cached) return cached;

    let identity = e2eeIdentityRef.current;
    if (!identity && selfUserId) {
      try {
        const generated = await ensureIdentityKeyPair(selfUserId);
        identity = { publicKeyJwkString: generated.publicKeyJwkString, privateKey: generated.privateKey };
        e2eeIdentityRef.current = identity;
      } catch {
        return null;
      }
    }
    if (!identity) return null;

    const room = roomsRef.current.find((r) => r.code === roomCode) || null;
    if (room?.type === "direct" && selfUserId) {
      const peer = room.members?.find((m) => m.user.id !== selfUserId)?.user;
      if (peer?.e2eePublicKey) {
        try {
          const derived = await derivePairwiseAesKey(identity.privateKey, peer.e2eePublicKey, `dm:${room.code}`);
          e2eeRoomKeysRef.current.set(roomCode, derived);
          return derived;
        } catch {
          // Fall through to wrapped room keys lookup
        }
      }
    }

    try {
      const res = await api<{
        room: { id: string; code: string; type: string; e2eeEnabled: boolean };
        myKeys: Array<{ wrappedKey: string; senderPublicKey: string; keyVersion: number }>;
        memberKeys: Array<{ id: string; e2eePublicKey: string | null }>;
      }>(`/api/external-chat/rooms/${encodeURIComponent(roomCode)}/keys`);

      const latestKey = res.myKeys?.[0];
      if (latestKey) {
        const unwrapped = await unwrapGroupKey({
          wrappedKeyJson: latestKey.wrappedKey,
          myPrivateKey: identity.privateKey,
          senderPublicKeyJwkString: latestKey.senderPublicKey,
          roomCode,
        });
        e2eeRoomKeysRef.current.set(roomCode, unwrapped);
        return unwrapped;
      }

      if (res.room?.e2eeEnabled) {
        const newKey = await generateGroupAesKey();
        const entries: Array<{ userId: string; wrappedKey: string }> = [];
        const targets = (res.memberKeys || []).filter((m) => Boolean(m.e2eePublicKey));
        for (const target of targets) {
          if (!target.e2eePublicKey) continue;
          const wrappedKey = await wrapGroupKeyForMember({
            groupKey: newKey,
            myPrivateKey: identity.privateKey,
            memberPublicKeyJwkString: target.e2eePublicKey,
            roomCode,
          });
          entries.push({ userId: target.id, wrappedKey });
        }
        if (entries.length > 0) {
          await api(`/api/external-chat/rooms/${encodeURIComponent(roomCode)}/keys`, {
            method: "POST",
            body: JSON.stringify({
              e2eeEnabled: true,
              senderPublicKey: identity.publicKeyJwkString,
              keyVersion: 1,
              entries,
            }),
          });
        }
        e2eeRoomKeysRef.current.set(roomCode, newKey);
        return newKey;
      }
    } catch {
      // Ignore unavailable key exchange
    }
    return null;
  }, [selfUserId]);

  const decryptMessagesForRoom = useCallback(async (items: Message[], roomCode: string): Promise<Message[]> => {
    if (!items.some((m) => isE2EEEnvelope(m.metadata))) return items;
    const roomKey = await resolveRoomAesKey(roomCode);
    const identity = e2eeIdentityRef.current;

    return Promise.all(
      items.map(async (m) => {
        if (!isE2EEEnvelope(m.metadata)) return m;
        const envelope = m.metadata.e2ee;
        try {
          if (roomKey) {
            const decrypted = await decryptMessageText(envelope, roomKey);
            return { ...m, content: decrypted };
          }
          if (identity && envelope.senderPublicKey) {
            const fallbackKey = await derivePairwiseAesKey(identity.privateKey, envelope.senderPublicKey, `dm:${roomCode}`);
            const decrypted = await decryptMessageText(envelope, fallbackKey);
            return { ...m, content: decrypted };
          }
        } catch {
          // Try pairwise senderPublicKey if room key rotated
          if (identity && envelope.senderPublicKey) {
            try {
              const fallbackKey = await derivePairwiseAesKey(identity.privateKey, envelope.senderPublicKey, `dm:${roomCode}`);
              const decrypted = await decryptMessageText(envelope, fallbackKey);
              return { ...m, content: decrypted };
            } catch {
              return { ...m, content: "[Encrypted message — key unavailable on this device]" };
            }
          }
        }
        return { ...m, content: "[Encrypted message — waiting for key]" };
      })
    );
  }, [resolveRoomAesKey]);

  const loadProfile = useCallback(async () => {
    if (!authLoaded || !authUserId || authCooldownUntil > Date.now()) return false;
    try {
      const data = await api<{
        user: UserRow & { preferredLanguage?: string | null; chatPreferences?: Record<string, unknown> | null };
      }>("/api/external-chat/profile");
      setSelfUser(data.user);
      setProfileImageUrl((prev) => {
        if (prev?.startsWith("blob:")) URL.revokeObjectURL(prev);
        return data.user.imageUrl || null;
      });
      if (data.user.preferredLanguage) {
        setPreferredLanguage(data.user.preferredLanguage);
      }
      const prefs = data.user.chatPreferences;
      if (prefs && typeof prefs === "object") {
        if (typeof prefs.wallpaperPreset === "string") {
          setWallpaperPreset(prefs.wallpaperPreset as WallpaperPresetId);
        }
        if (typeof prefs.customWallpaperColor === "string") {
          setCustomWallpaperColor(prefs.customWallpaperColor);
        }
        if (typeof prefs.customWallpaperImage === "string") {
          setCustomWallpaperImage(prefs.customWallpaperImage);
        }
        if (typeof prefs.browserNotifications === "boolean") {
          setBrowserNotifications(prefs.browserNotifications);
        }
        if (typeof prefs.compactMode === "boolean") {
          setCompactMode(prefs.compactMode);
        }
      }
      if (isWebCryptoSupported()) {
        try {
          const identity = await ensureIdentityKeyPair(data.user.id);
          e2eeIdentityRef.current = {
            publicKeyJwkString: identity.publicKeyJwkString,
            privateKey: identity.privateKey,
          };
          const fp = await computeKeyFingerprint(identity.publicKeyJwkString);
          setE2eeFingerprint(fp);
          if (data.user.e2eePublicKey !== identity.publicKeyJwkString) {
            await api("/api/external-chat/keys", {
              method: "PUT",
              body: JSON.stringify({ e2eePublicKey: identity.publicKeyJwkString }),
            }).catch(() => undefined);
          }
        } catch {
          // Web Crypto unavailable in non-secure context
        }
      }
      return true;
    } catch (err) {
      handleApiError(err, "Failed to load profile");
      return false;
    }
  }, [authCooldownUntil, authLoaded, authUserId, handleApiError]);

  const loadConnections = useCallback(async () => {
    if (!authLoaded || !authUserId || authCooldownUntil > Date.now()) return;
    try {
      const data = await api<{ incoming: Pending[]; outgoing: OutgoingPending[]; connections: Connection[] }>("/api/external-chat/connections");
      setIncoming(data.incoming || []);
      setOutgoingRequests(data.outgoing || []);
      setConnections(data.connections || []);
    } catch (err) {
      handleApiError(err, "Failed to load connections");
    }
  }, [authCooldownUntil, authLoaded, authUserId, handleApiError]);

  const loadCallHistory = useCallback(async () => {
    if (!authLoaded || !authUserId || authCooldownUntil > Date.now()) return;
    setLoadingCalls(true);
    try {
      const data = await api<{ sessions: CallHistoryItem[] }>("/api/external-chat/calls?scope=all");
      setCallHistory(data.sessions || []);
    } catch {
      // Ignore background call history load errors
    } finally {
      setLoadingCalls(false);
    }
  }, [authCooldownUntil, authLoaded, authUserId]);

  const loadStarredMessages = useCallback(async () => {
    if (!authLoaded || !authUserId || authCooldownUntil > Date.now()) return;
    try {
      const data = await api<{ starred: ServerStarredItem[] }>("/api/external-chat/starred");
      const items = data.starred || [];
      setServerStarred(items);
      setBookmarkedMessageIds(items.map((item) => item.id));
    } catch {
      // Fall back to local bookmarks if offline
    }
  }, [authCooldownUntil, authLoaded, authUserId]);

  const loadUploadHints = useCallback(async () => {
    try {
      const data = await api<typeof uploadLimits>("/api/external-chat/uploads/sessions");
      if (data?.maxMultipartUploadBytes) {
        setUploadLimits(data);
      }
    } catch {
      // Default upload limits already initialized
    }
  }, []);

  const loadRooms = useCallback(async (options?: { silent?: boolean }) => {
    if (!authLoaded || !authUserId || authCooldownUntil > Date.now()) return;
    if (!options?.silent) setLoadingRooms(true);
    try {
      const data = await api<{ rooms: Room[]; archivedRooms?: Room[] }>("/api/external-chat/rooms");
      const nextRooms = [...(data.rooms || []), ...(data.archivedRooms || [])];
      const serverHiddenCodes = nextRooms.filter((room) => Boolean(room.hiddenAt)).map((room) => room.code);
      const effectiveHidden = new Set([...hiddenRoomCodes, ...serverHiddenCodes]);
      if (serverHiddenCodes.length > 0) {
        setHiddenRoomCodes((prev) => Array.from(new Set([...prev, ...serverHiddenCodes])));
      }
      const nextVisibleRooms = nextRooms.filter((room) => !effectiveHidden.has(room.code));
      setRooms(nextRooms);
      if (!activeRoomCode && nextVisibleRooms[0]) setActiveRoomCode(nextVisibleRooms[0].code);
      if (activeRoomCode && !nextVisibleRooms.find((r) => r.code === activeRoomCode)) setActiveRoomCode(nextVisibleRooms[0]?.code || "");
      setError("");
      setSetupRequired(false);
    } catch (err) {
      handleApiError(err, "Failed to load rooms");
    } finally {
      if (!options?.silent) setLoadingRooms(false);
    }
  }, [activeRoomCode, authCooldownUntil, authLoaded, authUserId, handleApiError, hiddenRoomCodes]);

  const emit = useCallback(async (payload: unknown) => {
    if (!activeRoomCode) return;
    await fetch(`/api/external-chat/realtime/${encodeURIComponent(activeRoomCode)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ payload }),
    }).catch(() => undefined);
  }, [activeRoomCode]);

  const loadMessages = useCallback(async (
    roomCode: string,
    options?: { before?: string; appendOlder?: boolean; silent?: boolean }
  ) => {
    if (!authLoaded || !authUserId || authCooldownUntil > Date.now()) return;
    if (!roomCode) return;
    const appendOlder = Boolean(options?.appendOlder);
    const list = messageListRef.current;
    const prevScrollHeight = appendOlder && list ? list.scrollHeight : 0;
    const prevScrollTop = appendOlder && list ? list.scrollTop : 0;
    if (list && !appendOlder) {
      const distanceFromBottom = list.scrollHeight - list.scrollTop - list.clientHeight;
      shouldStickToBottomRef.current = distanceFromBottom < 120;
    }
    if (appendOlder) {
      setLoadingOlderMessages(true);
    } else if (!options?.silent) {
      setLoadingMessages(true);
    }
    try {
      const q = new URLSearchParams();
      if (search.trim()) q.set("search", search.trim());
      if (pinnedOnly) q.set("pinned", "1");
      if (options?.before) q.set("before", options.before);
      q.set("limit", String(MESSAGE_PAGE_SIZE));
      const data = await api<{ messages: Message[]; hasMore?: boolean; nextCursor?: string | null }>(
        `/api/external-chat/rooms/${encodeURIComponent(roomCode)}/messages?${q.toString()}`
      );
      const rawMessages = data.messages || [];
      const nextMessages = await decryptMessagesForRoom(rawMessages, roomCode);
      if (appendOlder) {
        setMessages((prev) => [...nextMessages, ...prev]);
      } else {
        setMessages(nextMessages);
      }
      setMessagesHasMore(Boolean(data.hasMore));
      setMessagesNextCursor(data.nextCursor || null);
      requestAnimationFrame(() => {
        if (!messageListRef.current) return;
        if (appendOlder) {
          const nextHeight = messageListRef.current.scrollHeight;
          messageListRef.current.scrollTop = Math.max(0, nextHeight - prevScrollHeight + prevScrollTop);
          return;
        }
        if (shouldStickToBottomRef.current) {
          messageListRef.current.scrollTop = messageListRef.current.scrollHeight;
          setPendingNewCount(0);
        }
      });
      const roomCanReceiveNew = roomsRef.current.find((room) => room.code === roomCode)?.canSend !== false;
      if (selfUserId && roomCanReceiveNew) {
        const unseenForViewer = nextMessages.filter(
          (msg) => msg.sender.id !== selfUserId && !msg.seenBy.some((s) => s.userId === selfUserId)
        );
        if (unseenForViewer.length > 0) {
          await Promise.all(
            unseenForViewer.map((msg) =>
              fetch(`/api/external-chat/messages/${msg.id}/seen`, { method: "POST" }).catch(() => undefined)
            )
          );
          await emit({ type: "seen" });
        }
      }
    } catch (err) {
      handleApiError(err, "Failed to load messages");
    } finally {
      if (appendOlder) {
        setLoadingOlderMessages(false);
      } else if (!options?.silent) {
        setLoadingMessages(false);
      }
    }
  }, [authCooldownUntil, authLoaded, authUserId, decryptMessagesForRoom, emit, handleApiError, pinnedOnly, search, selfUserId]);

  const scheduleRealtimeRefresh = useCallback(() => {
    if (!authLoaded || !authUserId || authCooldownUntil > Date.now()) return;
    if (realtimeRefreshTimerRef.current) clearTimeout(realtimeRefreshTimerRef.current);
    realtimeRefreshTimerRef.current = setTimeout(() => {
      void loadConnections();
      void loadRooms({ silent: true });
      if (activeRoomCode) {
        void loadMessages(activeRoomCode, { silent: true });
      }
    }, 420);
  }, [activeRoomCode, authCooldownUntil, authLoaded, authUserId, loadConnections, loadMessages, loadRooms]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      if (new URLSearchParams(window.location.search).get("tab") === "invite") {
        setNavSection("invite");
      }
      if ("Notification" in window) {
        setPushPermission(Notification.permission);
      }
    }
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    if (!authReady || setupRequired || authCoolingDown) return;
    let cancelled = false;
    const bootstrap = async () => {
      const profileLoaded = await loadProfile();
      if (!profileLoaded || cancelled) return;
      await fetch("/api/invitations/claim", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      }).catch(() => undefined);
      if (cancelled) return;
      await Promise.all([
        loadConnections(),
        loadRooms(),
        loadStarredMessages(),
        loadUploadHints(),
        loadCallHistory(),
      ]);
    };
    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [authCoolingDown, authReady, loadCallHistory, loadConnections, loadProfile, loadRooms, loadStarredMessages, loadUploadHints, setupRequired]);

  useEffect(() => {
    if (!authReady || setupRequired || authCoolingDown) return;
    let cancelled = false;
    const checkIncoming = async () => {
      try {
        const res = await fetch("/api/external-chat/calls/receiver", { credentials: "same-origin", cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { activeCall: IncomingCallData | null };
        if (cancelled) return;
        const next = data.activeCall;
        if (next && !dismissedCallIdsRef.current.has(next.id)) {
          setIncomingCall((cur) => (cur?.id === next.id ? cur : next));
          if (!notifiedCallIdsRef.current.has(next.id)) {
            notifiedCallIdsRef.current.add(next.id);
            const callerName = next.starter?.name || next.starter?.email || "Someone";
            void showBrowserNotification(
              `Incoming ${next.type === "video" ? "Video" : "Audio"} Call`,
              `${callerName} is calling you`,
              `call-${next.id}`,
              `/external-chat/calls/${next.id}?video=${next.type === "video" ? "1" : "0"}&audio=1`
            );
          }
        } else if (!next) {
          setIncomingCall(null);
        }
      } catch {
        // Ignore transient poll failures
      }
    };
    void checkIncoming();
    const timer = setInterval(() => void checkIncoming(), 4000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [authCoolingDown, authReady, setupRequired, showBrowserNotification]);

  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      setRemoteTypingByRoom((prev) => {
        let changed = false;
        const next: typeof prev = {};
        for (const [rc, users] of Object.entries(prev)) {
          const active: Record<string, { name: string; expiresAt: number }> = {};
          for (const [uid, entry] of Object.entries(users)) {
            if (entry.expiresAt > now) {
              active[uid] = entry;
            } else {
              changed = true;
            }
          }
          if (Object.keys(active).length > 0) next[rc] = active;
        }
        return changed ? next : prev;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!authReady || !activeRoomCode || setupRequired || authCoolingDown) return;
    void loadMessages(activeRoomCode);
  }, [activeRoomCode, authCoolingDown, authReady, loadMessages, setupRequired]);

  useEffect(() => {
    if (!authReady || !activeRoomCode || setupRequired || authCoolingDown) return;
    const t = setTimeout(() => void loadMessages(activeRoomCode, { silent: !search.trim() }), 300);
    return () => clearTimeout(t);
  }, [activeRoomCode, authCoolingDown, authReady, loadMessages, search, setupRequired]);

  useEffect(() => {
    if (!authReady || setupRequired || authCoolingDown) return;
    const timer = setInterval(() => {
      void loadConnections();
      void loadRooms({ silent: true });
      if (activeRoomCode) {
        void loadMessages(activeRoomCode, { silent: true });
      }
    }, 10000);
    return () => clearInterval(timer);
  }, [activeRoomCode, authCoolingDown, authReady, loadConnections, loadMessages, loadRooms, setupRequired]);

  useEffect(() => {
    if (!authReady || !activeRoomCode || setupRequired || authCoolingDown) return;
    const currentRoom = rooms.find((room) => room.code === activeRoomCode);
    if (currentRoom?.canSend === false) {
      setRealtimeConnected(true);
      eventRef.current?.close();
      eventRef.current = null;
      return;
    }
    eventRef.current?.close();
    const s = new EventSource(`/api/external-chat/realtime/${encodeURIComponent(activeRoomCode)}`);
    eventRef.current = s;
    s.onopen = () => setRealtimeConnected(true);
    s.onerror = () => setRealtimeConnected(false);
    s.onmessage = (event) => {
      let eventType = "";
      try {
        const body = JSON.parse(event.data) as {
          senderId?: string;
          payload?: {
            type?: string;
            user?: UserRow;
            isTyping?: boolean;
            callId?: string;
          };
        };
        eventType = body.payload?.type || "";

        if (eventType === "typing" && body.senderId && selfUserId && body.senderId !== selfUserId) {
          const typingName = body.payload?.user ? userLabel(body.payload.user) : "Someone";
          const isTyping = body.payload?.isTyping !== false;
          setRemoteTypingByRoom((prev) => {
            const roomEntry = { ...(prev[activeRoomCode] || {}) };
            if (!isTyping) {
              delete roomEntry[body.senderId!];
            } else {
              roomEntry[body.senderId!] = { name: typingName, expiresAt: Date.now() + 3500 };
            }
            return { ...prev, [activeRoomCode]: roomEntry };
          });
          return;
        }

        if (eventType === "call_ringing" && body.senderId !== selfUserId) {
          fetch("/api/external-chat/calls/receiver", { credentials: "same-origin", cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((d: { activeCall?: IncomingCallData | null } | null) => {
              if (d?.activeCall && !dismissedCallIdsRef.current.has(d.activeCall.id)) {
                setIncomingCall(d.activeCall);
              }
            })
            .catch(() => undefined);
          return;
        }

        if ((eventType === "call_ended" || eventType === "call_declined") && body.payload?.callId) {
          const endedCallId = body.payload.callId;
          setIncomingCall((cur) => (cur?.id === endedCallId ? null : cur));
          void loadCallHistory();
          return;
        }

        if (body.senderId && selfUserId && body.senderId !== selfUserId && body.payload?.type) {
          const titleMap: Record<string, string> = {
            message: "New message",
            reaction: "New reaction",
          };
          const title = titleMap[body.payload.type] || "New activity";
          if (body.payload.type === "message" || body.payload.type === "reaction") {
            pushNotification({
              level: "info",
              title,
              message: activeRoom?.name || "Current room",
            });
            if (body.payload.type === "message" && typeof document !== "undefined" && document.hidden && browserNotifications) {
              void showBrowserNotification(
                activeRoom?.name || "New message",
                "You received a new message in AIConnect",
                `msg-${activeRoomCode}`
              );
            }
          }
        }
        if (body.payload?.type === "profile" && body.payload.user) {
          const nextUser = body.payload.user;
          setMessages((prev) =>
            prev.map((message) => ({
              ...message,
              sender: message.sender.id === nextUser.id ? { ...message.sender, ...nextUser } : message.sender,
              reactions: message.reactions?.map((reaction) =>
                reaction.user.id === nextUser.id ? { ...reaction, user: { ...reaction.user, ...nextUser } } : reaction
              ),
              seenBy: message.seenBy.map((entry) =>
                entry.userId === nextUser.id
                  ? {
                    ...entry,
                    user: {
                      ...(entry.user || { id: nextUser.id, clerkId: nextUser.clerkId, name: null, email: null }),
                      ...nextUser,
                    },
                  }
                  : entry
              ),
            }))
          );
          setConnections((prev) =>
            prev.map((connection) => ({
              ...connection,
              userA: connection.userA.id === nextUser.id ? { ...connection.userA, ...nextUser } : connection.userA,
              userB: connection.userB.id === nextUser.id ? { ...connection.userB, ...nextUser } : connection.userB,
            }))
          );
          if (selfUserId === nextUser.id) {
            setSelfUser(nextUser);
            setProfileImageUrl((prev) => {
              if (prev?.startsWith("blob:")) URL.revokeObjectURL(prev);
              return nextUser.imageUrl || null;
            });
          }
        }
      } catch {
        // Ignore malformed realtime payloads and fall back to full reloads.
      }
      if (eventType === "profile") return;
      if (eventType === "seen") {
        void loadMessages(activeRoomCode, { silent: true });
        return;
      }
      scheduleRealtimeRefresh();
    };
    return () => {
      s.close();
      eventRef.current = null;
    };
  }, [activeRoom?.name, activeRoomCode, authCoolingDown, authReady, browserNotifications, loadCallHistory, loadMessages, pushNotification, rooms, scheduleRealtimeRefresh, selfUserId, setupRequired, showBrowserNotification]);

  const loadDirectory = useCallback(
    async (searchText: string, forceRefresh = false) => {
      if (!authReady || setupRequired || authCoolingDown) return;
      setLoadingDirectory(true);
      try {
        const params = new URLSearchParams();
        if (searchText.trim()) params.set("q", searchText.trim());
        if (forceRefresh) params.set("refresh", "1");
        const suffix = params.toString() ? `?${params.toString()}` : "";
        const data = await api<{ users: UserRow[] }>(`/api/external-chat/users${suffix}`);
        setDirectoryUsers(data.users || []);
      } catch (err) {
        handleApiError(err, "Failed to load application members");
      } finally {
        setLoadingDirectory(false);
      }
    },
    [authCoolingDown, authReady, handleApiError, setupRequired]
  );

  useEffect(() => {
    if (navSection !== "friends" || !authReady || setupRequired || authCoolingDown) return;
    const delay = directorySearch.trim() ? 220 : 0;
    const t = setTimeout(() => {
      void loadDirectory(directorySearch, !directorySearch.trim());
    }, delay);
    return () => clearTimeout(t);
  }, [authCoolingDown, authReady, directorySearch, loadDirectory, navSection, setupRequired]);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults([]);
      return;
    }
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const data = await api<{ users: UserRow[] }>(`/api/external-chat/users?q=${encodeURIComponent(q)}`);
        setResults(data.users || []);
      } catch (err) {
        handleApiError(err, "Failed to search");
      } finally {
        setSearching(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [handleApiError, query]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("external-chat-drafts");
      if (raw) setDraftByRoom(JSON.parse(raw) as Record<string, string>);
    } catch {
      // ignore bad local draft cache
    }
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("external-chat-prefs");
      if (!raw) {
        setPrefsLoaded(true);
        return;
      }
      const prefs = JSON.parse(raw) as {
        starred?: string[];
        hiddenRoomCodes?: string[];
        filterTab?: FilterTab;
        compactMode?: boolean;
        notificationSoundOn?: boolean;
        privacyModeOn?: boolean;
        bookmarkedMessageIds?: string[];
        fontScale?: "sm" | "md" | "lg";
        wallpaperPreset?: WallpaperPresetId;
        customWallpaperColor?: string;
        customWallpaperImage?: string;
        preferredLanguage?: string;
        autoTranslate?: boolean;
        browserNotifications?: boolean;
      };
      if (Array.isArray(prefs.starred)) setStarredRoomCodes(prefs.starred);
      if (Array.isArray(prefs.hiddenRoomCodes)) setHiddenRoomCodes(prefs.hiddenRoomCodes);
      if (prefs.filterTab) setFilterTab(prefs.filterTab);
      if (typeof prefs.compactMode === "boolean") setCompactMode(prefs.compactMode);
      if (typeof prefs.notificationSoundOn === "boolean") setNotificationSoundOn(prefs.notificationSoundOn);
      if (typeof prefs.privacyModeOn === "boolean") setPrivacyModeOn(prefs.privacyModeOn);
      if (Array.isArray(prefs.bookmarkedMessageIds)) setBookmarkedMessageIds(prefs.bookmarkedMessageIds);
      if (prefs.fontScale) setFontScale(prefs.fontScale);
      if (prefs.wallpaperPreset) setWallpaperPreset(prefs.wallpaperPreset);
      if (typeof prefs.customWallpaperColor === "string") setCustomWallpaperColor(prefs.customWallpaperColor);
      if (typeof prefs.customWallpaperImage === "string") setCustomWallpaperImage(prefs.customWallpaperImage);
      if (typeof prefs.preferredLanguage === "string") setPreferredLanguage(prefs.preferredLanguage);
      if (typeof prefs.autoTranslate === "boolean") setAutoTranslate(prefs.autoTranslate);
      if (typeof prefs.browserNotifications === "boolean") setBrowserNotifications(prefs.browserNotifications);
    } catch {
      // ignore bad local prefs
    } finally {
      setPrefsLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!prefsLoaded) return;
    try {
      localStorage.setItem(
        "external-chat-prefs",
        JSON.stringify({
          starred: starredRoomCodes,
          hiddenRoomCodes,
          filterTab,
          compactMode,
          notificationSoundOn,
          privacyModeOn,
          bookmarkedMessageIds,
          fontScale,
          wallpaperPreset,
          customWallpaperColor,
          customWallpaperImage,
          preferredLanguage,
          autoTranslate,
          browserNotifications,
        })
      );
    } catch {
      // ignore localStorage failures
    }
  }, [prefsLoaded, starredRoomCodes, hiddenRoomCodes, filterTab, compactMode, notificationSoundOn, privacyModeOn, bookmarkedMessageIds, fontScale, wallpaperPreset, customWallpaperColor, customWallpaperImage, preferredLanguage, autoTranslate, browserNotifications]);

  useEffect(() => {
    draftByRoomRef.current = draftByRoom;
  }, [draftByRoom]);

  useEffect(() => {
    if (!activeRoomCode) return;
    const draft = draftByRoomRef.current[activeRoomCode] ?? "";
    skipNextDraftPersistRef.current = true;
    setText(draft);
    requestAnimationFrame(() => textareaRef.current?.focus());
  }, [activeRoomCode, prefsLoaded]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMentionOpen(false);
        setMenuOpenForRoomCode(null);
        setMessageMenuOpenId(null);
        setActionSheetOpen(false);
        setThreadOpen(false);
        setMobileSidebarOpen(false);
        setProfileSettingsOpen(false);
        setGroupSettingsOpen(false);
        setCreateGroupOpen(false);
        setCallOverlayOpen(false);
        setHelpOpen(false);
        setLightboxImage(null);
        return;
      }
      const isMetaK = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k";
      const slashFocus =
        e.key === "/" &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement) &&
        !(e.target instanceof HTMLSelectElement);
      if (!isMetaK && !slashFocus) return;
      e.preventDefault();
      setMessageSearchOpen(true);
      requestAnimationFrame(() => {
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!activeRoomCode) return;
    if (skipNextDraftPersistRef.current) {
      skipNextDraftPersistRef.current = false;
      return;
    }
    setDraftByRoom((prev) => {
      const current = prev[activeRoomCode] ?? "";
      if (current === text) return prev;
      const next = { ...prev, [activeRoomCode]: text };
      try {
        localStorage.setItem("external-chat-drafts", JSON.stringify(next));
      } catch {
        // ignore storage quota issues
      }
      return next;
    });
  }, [text, activeRoomCode]);

  useEffect(() => {
    const onOnline = () => setNetworkOnline(true);
    const onOffline = () => setNetworkOnline(false);
    setNetworkOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    if (!error || setupRequired) return;
    const t = setTimeout(() => setError(""), 6000);
    return () => clearTimeout(t);
  }, [error, setupRequired]);

  useEffect(() => {
    if (inAppNotifications.length === 0) return;
    const timer = setInterval(() => {
      setInAppNotifications((prev) => {
        const cutoff = Date.now() - 12000;
        return prev.filter((item) => notificationsOpen || item.createdAt >= cutoff);
      });
    }, 1500);
    return () => clearInterval(timer);
  }, [inAppNotifications.length, notificationsOpen]);

  useEffect(() => {
    if (!activeRoom || activeRoom.type !== "group") return;
    if (lastGroupSettingsRoomRef.current !== activeRoom.code) {
      setGroupSettingsTab("general");
      setGroupMemberSearch("");
      setGroupMemberSearchResults([]);
      setSelectedGroupMemberIds([]);
      lastGroupSettingsRoomRef.current = activeRoom.code;
    }
    setGroupNameDraft(activeRoom.name || "");
    setGroupDescriptionDraft(activeRoom.description || "");
    setGroupAvatarDraft((activeRoom as Room & { avatarUrl?: string | null }).avatarUrl || "");
  }, [activeRoom]);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
      if (realtimeRefreshTimerRef.current) clearTimeout(realtimeRefreshTimerRef.current);
      if (recordingStreamRef.current) {
        recordingStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (profileImageUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(profileImageUrl);
      }
    };
  }, [profileImageUrl]);

  useEffect(() => {
    setMessageSearchIndex(0);
  }, [search, activeRoomCode]);

  useEffect(() => {
    if (!messageMatches.length) return;
    if (messageSearchIndex > messageMatches.length - 1) {
      setMessageSearchIndex(messageMatches.length - 1);
    }
  }, [messageMatches, messageSearchIndex]);

  useEffect(() => {
    const id = messageMatches[messageSearchIndex];
    if (!id) return;
    const node = messageNodeRefs.current[id];
    if (!node) return;
    node.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [messageSearchIndex, messageMatches]);

  useEffect(() => {
    if (!messages.length || typeof window === "undefined") return;
    const hash = window.location.hash || "";
    const match = hash.match(/m=([^&]+)/);
    const id = match?.[1];
    if (!id) return;
    requestAnimationFrame(() => scrollToMessageById(decodeURIComponent(id)));
  }, [messages]);

  useEffect(() => {
    if (!authReady || !rooms.length || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const room = params.get("room");
    const invite = params.get("invite");
    if (room && rooms.some((r) => r.code === room)) {
      setActiveRoomCode(room);
    }
    if (invite && !inviteParamHandledRef.current) {
      inviteParamHandledRef.current = true;
      setInviteJoinCode(invite);
      setInviteJoinOpen(true);
      setInviteLoading(true);
      void api<InvitePreview>(`/api/external-chat/invite/join?inviteCode=${encodeURIComponent(invite)}`)
        .then((data) => setInvitePreview(data))
        .catch(() => setInvitePreview(null))
        .finally(() => setInviteLoading(false));
    }
  }, [authReady, rooms]);

  useEffect(() => {
    const urls = Array.from(new Set(messages.map((m) => firstUrl(m.content)).filter((u): u is string => Boolean(u))));
    for (const url of urls) {
      if (url in linkPreviews) continue;
      void fetch(`/api/external-chat/link-preview?url=${encodeURIComponent(url)}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((body) => {
          setLinkPreviews((prev) => ({
            ...prev,
            [url]: (body?.preview as LinkPreview | undefined) || null,
          }));
        })
        .catch(() => {
          setLinkPreviews((prev) => ({ ...prev, [url]: null }));
        });
    }
  }, [messages, linkPreviews]);

  useEffect(() => {
    const term = mentionTerm.trim();
    if (!mentionOpen || !term) {
      setMentionResults([]);
      setMentionIndex(0);
      return;
    }
    const t = setTimeout(async () => {
      setMentionLoading(true);
      try {
        const data = await api<{ users: UserRow[] }>(`/api/external-chat/users?q=${encodeURIComponent(term)}`);
        setMentionResults(data.users || []);
      } catch {
        setMentionResults([]);
      } finally {
        setMentionLoading(false);
      }
    }, 180);
    return () => clearTimeout(t);
  }, [mentionOpen, mentionTerm]);

  useEffect(() => {
    if (mentionResults.length === 0) {
      setMentionIndex(0);
      return;
    }
    if (mentionIndex > mentionResults.length - 1) {
      setMentionIndex(mentionResults.length - 1);
    }
  }, [mentionResults, mentionIndex]);

  useEffect(() => {
    if (!messages.length) return;
    const latestId = messages[messages.length - 1]?.id || null;
    if (!latestId) return;
    if (lastSeenMessageIdRef.current && latestId !== lastSeenMessageIdRef.current && !shouldStickToBottomRef.current) {
      setPendingNewCount((n) => n + 1);
    }
    lastSeenMessageIdRef.current = latestId;
  }, [messages]);

  useEffect(() => {
    if (!createGroupOpen) return;
    const term = createGroupQuery.trim();
    if (!term) {
      setCreateGroupResults([]);
      setCreatingGroupSearch(false);
      return;
    }
    const t = setTimeout(async () => {
      setCreatingGroupSearch(true);
      try {
        const data = await api<{ users: UserRow[] }>(`/api/external-chat/users?q=${encodeURIComponent(term)}`);
        setCreateGroupResults(data.users || []);
      } catch {
        setCreateGroupResults([]);
      } finally {
        setCreatingGroupSearch(false);
      }
    }, 220);
    return () => clearTimeout(t);
  }, [createGroupOpen, createGroupQuery]);

  useEffect(() => {
    if (!groupSettingsOpen || groupSettingsTab !== "members") return;
    const term = groupMemberSearch.trim();
    if (!term) {
      setGroupMemberSearchResults([]);
      setGroupMemberSearchLoading(false);
      return;
    }
    const t = setTimeout(async () => {
      setGroupMemberSearchLoading(true);
      try {
        const data = await api<{ users: UserRow[] }>(`/api/external-chat/users?q=${encodeURIComponent(term)}`);
        const currentUserIds = new Set((activeRoom?.members || []).map((member) => member.user.id));
        setGroupMemberSearchResults((data.users || []).filter((user) => !currentUserIds.has(user.id)));
      } catch {
        setGroupMemberSearchResults([]);
      } finally {
        setGroupMemberSearchLoading(false);
      }
    }, 220);
    return () => clearTimeout(t);
  }, [activeRoom?.members, groupMemberSearch, groupSettingsOpen, groupSettingsTab]);

  useEffect(() => {
    if (!groupSettingsOpen || groupSettingsTab !== "activity" || !activeRoomCode) return;
    let cancelled = false;
    setLoadingGroupActivity(true);
    void api<{ logs: ActivityLog[] }>(`/api/external-chat/rooms/${encodeURIComponent(activeRoomCode)}/activity?limit=80`)
      .then((data) => {
        if (cancelled) return;
        setGroupActivityLogs(data.logs || []);
      })
      .catch(() => {
        if (cancelled) return;
        setGroupActivityLogs([]);
      })
      .finally(() => {
        if (cancelled) return;
        setLoadingGroupActivity(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeRoomCode, groupSettingsOpen, groupSettingsTab]);

  const sendRequest = async (clerkId: string) => {
    if (!clerkId) {
      setError("Invalid user ID");
      return;
    }
    try {
      await api("/api/external-chat/connections", {
        method: "POST",
        body: JSON.stringify({ targetClerkId: clerkId })
      });
      await loadConnections();
      await loadRooms();
      pushNotification({
        level: "success",
        title: "Connection request sent",
        message: "The user will receive your request."
      });
    } catch (e) {
      handleApiError(e, "Failed to send request");
    }
  };

  const toggleGroupMember = (clerkId: string) => {
    setSelectedGroupMemberIds((prev) =>
      prev.includes(clerkId) ? prev.filter((id) => id !== clerkId) : [...prev, clerkId]
    );
  };

  const createGroup = async () => {
    const name = createGroupName.trim();
    if (!name) {
      setError("Group name is required");
      return;
    }
    if (selectedGroupMemberIds.length === 0) {
      setError("Select at least one member for the group");
      return;
    }

    try {
      const data = await api<{ room: Room }>("/api/external-chat/rooms", {
        method: "POST",
        body: JSON.stringify({
          name,
          type: "group",
          memberClerkIds: selectedGroupMemberIds,
        }),
      });
      setCreateGroupOpen(false);
      setCreateGroupName("");
      setCreateGroupQuery("");
      setCreateGroupResults([]);
      setSelectedGroupMemberIds([]);
      await loadRooms();
      await loadConnections();
      setActiveRoomCode(data.room.code);
      pushNotification({ level: "success", title: "Group created", message: data.room.name });
    } catch (err) {
      handleApiError(err, "Failed to create group");
    }
  };

  const toggleArchiveRoom = async (archive: boolean, roomCodeOverride?: string) => {
    const targetRoomCode = roomCodeOverride || activeRoomCode;
    if (!targetRoomCode) return;
    try {
      await api(`/api/external-chat/rooms/${encodeURIComponent(targetRoomCode)}`, {
        method: "PATCH",
        body: JSON.stringify({ archive }),
      });
      await loadRooms();
      if (activeRoomCode === targetRoomCode) {
        await loadMessages(activeRoomCode);
      }
      pushNotification({ level: "success", title: archive ? "Group archived" : "Group unarchived" });
    } catch (err) {
      handleApiError(err, archive ? "Failed to archive group" : "Failed to unarchive group");
    }
  };

  const leaveActiveGroup = async () => {
    if (!activeRoomCode) return;
    if (!window.confirm("Leave this group? You will keep chat history but cannot send or receive new messages.")) return;
    try {
      const leavingRoomCode = activeRoomCode;
      await api(`/api/external-chat/rooms/${encodeURIComponent(activeRoomCode)}/members/leave`, {
        method: "POST",
      });
      if (activeRoomCode === leavingRoomCode) {
        setActiveRoomCode("");
        setMessages([]);
      }
      await loadRooms();
      pushNotification({ level: "info", title: "Left group", message: "You can still view old messages in read-only mode." });
    } catch (err) {
      handleApiError(err, "Failed to leave group");
    }
  };

  const addSelectedMembersToActiveGroup = async () => {
    if (!activeRoomCode) return;
    if (selectedGroupMemberIds.length === 0) {
      setError("Select users first");
      return;
    }
    try {
      await api(`/api/external-chat/rooms/${encodeURIComponent(activeRoomCode)}/members`, {
        method: "POST",
        body: JSON.stringify({ memberClerkIds: selectedGroupMemberIds }),
      });
      await emit({ type: "room_updated" });
      setSelectedGroupMemberIds([]);
      await loadRooms();
      await loadMessages(activeRoomCode);
      pushNotification({ level: "success", title: "Members added" });
    } catch (err) {
      handleApiError(err, "Failed to add members");
    }
  };

  const removeGroupMember = async (targetUserId: string) => {
    if (!activeRoomCode) return;
    if (!window.confirm("Remove this member from the group?")) return;
    try {
      await api(`/api/external-chat/rooms/${encodeURIComponent(activeRoomCode)}/members/manage`, {
        method: "DELETE",
        body: JSON.stringify({ targetUserId }),
      });
      await loadRooms();
      await loadMessages(activeRoomCode);
      pushNotification({ level: "info", title: "Member removed" });
    } catch (err) {
      handleApiError(err, "Failed to remove member");
    }
  };

  const changeGroupMemberRole = async (targetUserId: string, newRole: "admin" | "member") => {
    if (!activeRoomCode) return;
    try {
      await api(`/api/external-chat/rooms/${encodeURIComponent(activeRoomCode)}/members/manage`, {
        method: "PATCH",
        body: JSON.stringify({
          action: "changeRole",
          targetUserId,
          newRole,
        }),
      });
      await loadRooms();
      pushNotification({ level: "success", title: newRole === "admin" ? "Admin assigned" : "Admin removed" });
    } catch (err) {
      handleApiError(err, "Failed to update role");
    }
  };

  const transferGroupOwnership = async (targetUserId: string) => {
    if (!activeRoomCode) return;
    if (!window.confirm("Transfer ownership to this member?")) return;
    try {
      await api(`/api/external-chat/rooms/${encodeURIComponent(activeRoomCode)}/members/manage`, {
        method: "PATCH",
        body: JSON.stringify({
          action: "transfer",
          targetUserId,
        }),
      });
      await loadRooms();
      pushNotification({ level: "success", title: "Ownership transferred" });
    } catch (err) {
      handleApiError(err, "Failed to transfer ownership");
    }
  };

  const deassignSelfLeadership = async () => {
    if (!activeRoomCode) return;
    if (!window.confirm("Remove your owner/admin role and continue as a member?")) return;
    try {
      await api(`/api/external-chat/rooms/${encodeURIComponent(activeRoomCode)}/members/remove-leader`, {
        method: "POST",
      });
      await loadRooms();
      pushNotification({ level: "success", title: "Leadership removed" });
    } catch (err) {
      handleApiError(err, "Failed to deassign leadership");
    }
  };

  const saveGroupSettings = async () => {
    if (!activeRoomCode) return;
    try {
      await api(`/api/external-chat/rooms/${encodeURIComponent(activeRoomCode)}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: groupNameDraft.trim() || activeRoom?.name,
          description: groupDescriptionDraft.trim(),
          avatarUrl: groupAvatarDraft.trim() || null,
        }),
      });
      await emit({ type: "room_updated" });
      setGroupSettingsOpen(false);
      await loadRooms();
      pushNotification({ level: "success", title: "Group settings saved" });
    } catch (err) {
      handleApiError(err, "Failed to update group settings");
    }
  };

  const openInviteShareComposer = async () => {
    if (!activeRoom || activeRoom.type !== "group") return;
    try {
      const data = await api<{ inviteCode: string }>(`/api/external-chat/rooms/${encodeURIComponent(activeRoom.code)}/invite`, {
        method: "POST",
      });
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const link = `${origin}/dashboard/external-chat?invite=${encodeURIComponent(data.inviteCode)}`;
      setInviteShareText(`Hey join my group: ${link}`);
      setInviteShareOpen(true);
    } catch (err) {
      handleApiError(err, "Failed to generate group invite");
    }
  };

  const joinInviteGroup = async () => {
    if (!inviteJoinCode.trim()) return;
    try {
      const joined = await api<{ room: Room }>(`/api/external-chat/invite/join`, {
        method: "POST",
        body: JSON.stringify({ inviteCode: inviteJoinCode.trim() }),
      });
      await loadRooms({ silent: true });
      setActiveRoomCode(joined.room.code);
      setInviteJoinOpen(false);
      setInvitePreview(null);
      setInviteJoinCode("");
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.delete("invite");
        window.history.replaceState({}, "", `${url.pathname}${url.search}`);
      }
      pushNotification({ level: "success", title: "Joined group", message: joined.room.name });
    } catch (err) {
      handleApiError(err, "Failed to join invite");
    }
  };

  const deleteChatForMe = async (roomCode: string) => {
    try {
      await api(`/api/external-chat/rooms/${encodeURIComponent(roomCode)}/visibility`, { method: "POST" });
      setHiddenRoomCodes((prev) => {
        if (prev.includes(roomCode)) return prev;
        const nextHidden = [...prev, roomCode];
        if (activeRoomCode === roomCode) {
          const nextVisible = rooms.find((room) => !nextHidden.includes(room.code));
          setActiveRoomCode(nextVisible?.code || "");
          setMessages([]);
        }
        return nextHidden;
      });
      pushNotification({ level: "success", title: "Chat removed", message: "This group is deleted from your side." });
    } catch (err) {
      handleApiError(err, "Failed to delete chat for you");
    }
  };

  const deleteGroupForEveryone = async () => {
    if (!activeRoom || activeRoom.type !== "group") return;
    if (!window.confirm("Delete this group for all members? This cannot be undone.")) return;
    try {
      await api(`/api/external-chat/rooms/${encodeURIComponent(activeRoom.code)}`, { method: "DELETE" });
      setGroupSettingsOpen(false);
      setRooms((prev) => prev.filter((room) => room.code !== activeRoom.code));
      setMessages([]);
      const nextRoom = rooms.find((room) => room.code !== activeRoom.code && !hiddenRoomCodes.includes(room.code));
      setActiveRoomCode(nextRoom?.code || "");
      pushNotification({ level: "success", title: "Group deleted", message: "Deleted for all members." });
    } catch (err) {
      handleApiError(err, "Failed to delete group");
    }
  };

  const actRequest = async (id: string, action: "accept" | "decline") => {
    try {
      const res = await api<{ result?: { roomCode?: string } }>(`/api/external-chat/connections/requests/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ action }),
      });
      await loadConnections();
      await loadRooms();
      if (action === "accept" && res.result?.roomCode) {
        setActiveRoomCode(res.result.roomCode);
        setNavSection("chats");
        setIncomingPanelOpen(false);
      }
    } catch (e) {
      handleApiError(e, "Failed request action");
    }
  };

  const removeConnection = async (connectionId: string) => {
    try {
      await api(`/api/external-chat/connections/${connectionId}`, { method: "DELETE" });
      setMenuOpenForRoomCode(null);
      await loadConnections();
      await loadRooms();
    } catch (e) {
      handleApiError(e, "Failed to remove connection");
    }
  };

  const abortMultipartUpload = async () => {
    multipartAbortRef.current = true;
    multipartPauseRef.current = false;
    const sessionId = multipartProgress?.sessionId;
    if (sessionId) {
      await fetch(`/api/external-chat/uploads/sessions/${encodeURIComponent(sessionId)}/abort`, {
        method: "POST",
        credentials: "same-origin",
      }).catch(() => undefined);
    }
    setMultipartProgress(null);
    setUploading(false);
  };

  const uploadFileAttachment = async (file: File) => {
    if (!file || !activeRoom) return;
    if (!canSendInActiveRoom) {
      setError("This conversation is read-only for you.");
      return;
    }
    if (file.size > uploadLimits.maxMultipartUploadBytes) {
      setError("File exceeds maximum allowed limit of 10 GB.");
      return;
    }

    if (file.size <= uploadLimits.directUploadLimitBytes) {
      setUploading(true);
      try {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("roomId", activeRoom.id);
        fd.append("roomCode", activeRoom.code);
        const res = await fetch("/api/external-chat/upload", { method: "POST", body: fd });
        const body = (await res.json().catch(() => ({}))) as { attachment?: { id: string; fileName: string; downloadUrl: string }; error?: string };
        if (!res.ok || !body.attachment) throw new Error(body.error || "Upload failed");
        setAttachment(body.attachment);
      } catch (err) {
        handleApiError(err, "Upload failed");
      } finally {
        setUploading(false);
      }
      return;
    }

    // Large file (up to 10 GB): Resumable chunked streaming multipart upload
    const resumeStorageKey = `aiconnect-upload:${activeRoom.code}:${file.name}:${file.size}:${file.lastModified}`;
    multipartAbortRef.current = false;
    multipartPauseRef.current = false;
    setUploading(true);

    try {
      let sessionId: string | null = null;
      let chunkSizeBytes = uploadLimits.recommendedChunkSizeBytes || 16 * 1024 * 1024;
      let totalChunks = Math.ceil(file.size / chunkSizeBytes);
      const uploadedPartNumbers = new Set<number>();

      try {
        const savedId = localStorage.getItem(resumeStorageKey);
        if (savedId) {
          const progressRes = await fetch(`/api/external-chat/uploads/sessions/${encodeURIComponent(savedId)}`, {
            credentials: "same-origin",
            cache: "no-store",
          });
          if (progressRes.ok) {
            const pData = (await progressRes.json()) as {
              sessionId: string;
              status: string;
              chunkSizeBytes: number;
              totalChunks: number;
              uploadedParts?: Array<{ partNumber: number }>;
            };
            if (pData.status === "initiated" || pData.status === "uploading") {
              sessionId = pData.sessionId;
              chunkSizeBytes = pData.chunkSizeBytes;
              totalChunks = pData.totalChunks;
              for (const part of pData.uploadedParts || []) {
                uploadedPartNumbers.add(part.partNumber);
              }
            }
          }
        }
      } catch {
        // Ignore stale resume lookup and start fresh session
      }

      if (!sessionId) {
        const startRes = await api<{
          session: { id: string; chunkSizeBytes: number; totalChunks: number };
        }>("/api/external-chat/uploads/sessions", {
          method: "POST",
          body: JSON.stringify({
            roomCode: activeRoom.code,
            fileName: file.name,
            mimeType: file.type || "application/octet-stream",
            totalSizeBytes: file.size,
            chunkSizeBytes,
          }),
        });
        sessionId = startRes.session.id;
        chunkSizeBytes = startRes.session.chunkSizeBytes;
        totalChunks = startRes.session.totalChunks;
        try {
          localStorage.setItem(resumeStorageKey, sessionId);
        } catch {
          // ignore quota error
        }
      }

      let completedParts = uploadedPartNumbers.size;
      let uploadedBytes = Math.min(file.size, completedParts * chunkSizeBytes);
      setMultipartProgress({
        active: true,
        paused: false,
        fileName: file.name,
        fileSize: file.size,
        uploadedBytes,
        completedParts,
        totalParts: totalChunks,
        sessionId,
        roomCode: activeRoom.code,
      });

      const missingParts: number[] = [];
      for (let p = 1; p <= totalChunks; p += 1) {
        if (!uploadedPartNumbers.has(p)) missingParts.push(p);
      }

      const uploadOnePart = async (partNumber: number) => {
        const start = (partNumber - 1) * chunkSizeBytes;
        const end = Math.min(file.size, start + chunkSizeBytes);
        const slice = file.slice(start, end);

        let attempts = 0;
        while (attempts < 3) {
          if (multipartAbortRef.current) throw new Error("Upload canceled");
          while (multipartPauseRef.current) {
            if (multipartAbortRef.current) throw new Error("Upload canceled");
            await new Promise((r) => setTimeout(r, 300));
          }
          try {
            const partRes = await fetch(
              `/api/external-chat/uploads/sessions/${encodeURIComponent(sessionId!)}/parts/${partNumber}`,
              {
                method: "PUT",
                headers: { "Content-Type": "application/octet-stream" },
                body: slice,
                credentials: "same-origin",
              }
            );
            if (!partRes.ok) {
              const errData = (await partRes.json().catch(() => ({}))) as { error?: string };
              throw new Error(errData.error || `Chunk ${partNumber} failed`);
            }
            completedParts += 1;
            uploadedBytes = Math.min(file.size, uploadedBytes + slice.size);
            setMultipartProgress((cur) =>
              cur ? { ...cur, completedParts, uploadedBytes } : cur
            );
            return;
          } catch (chunkErr) {
            attempts += 1;
            if (attempts >= 3 || multipartAbortRef.current) throw chunkErr;
            await new Promise((r) => setTimeout(r, 700 * attempts));
          }
        }
      };

      const concurrency = 2;
      let cursor = 0;
      const workers = Array.from({ length: Math.min(concurrency, missingParts.length) }, async () => {
        while (cursor < missingParts.length) {
          if (multipartAbortRef.current) return;
          const idx = cursor;
          cursor += 1;
          await uploadOnePart(missingParts[idx]);
        }
      });
      await Promise.all(workers);

      if (multipartAbortRef.current) return;

      const completeData = await api<{ attachment: { id: string; fileName: string; downloadUrl: string } }>(
        `/api/external-chat/uploads/sessions/${encodeURIComponent(sessionId)}/complete`,
        {
          method: "POST",
          body: JSON.stringify({}),
        }
      );
      try {
        localStorage.removeItem(resumeStorageKey);
      } catch {
        // ignore
      }
      setAttachment(completeData.attachment);
      setMultipartProgress(null);
      pushNotification({ level: "success", title: "Large upload ready", message: file.name });
    } catch (err) {
      if (!multipartAbortRef.current) {
        handleApiError(err, "Resumable upload failed (you can re-select the file to resume)");
      }
      setMultipartProgress(null);
    } finally {
      setUploading(false);
    }
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await uploadFileAttachment(file);
  };

  const sendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeRoomCode) return;
    if (!canSendInActiveRoom) {
      setError("This conversation is read-only for you.");
      return;
    }
    if (undoSend && undoTimerRef.current) {
      clearTimeout(undoTimerRef.current);
      if (undoBannerTimerRef.current) clearTimeout(undoBannerTimerRef.current);
      const pending = messages.find((m) => m.id === undoSend.tempId);
      if (pending) {
        const queuedPoll = pending.type === "poll" ? (pollMeta(pending.metadata) as { question: string; options: string[] } | null) : null;
        void submitQueuedMessage({
          tempId: pending.id,
          roomCode: activeRoomCode,
          content: pending.content,
          type: pending.type,
          noteColor: pending.type === "note" ? noteColorFromMetadata(pending.metadata) : undefined,
          replyToId: pending.replyToId,
          attachment: pending.attachment,
          poll: queuedPoll,
        });
      }
      setUndoSend(null);
    }
    const content = text.trim();
    const poll = messageType === "poll"
      ? { question: pollQuestion.trim(), options: pollOptions.map((x) => x.trim()).filter(Boolean) }
      : null;
    if (!content && !attachment && !poll) return;
    if (poll && (!poll.question || poll.options.length < 2)) {
      setError("Poll needs question and 2 options");
      return;
    }
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const optimisticMessage: Message = {
      id: tempId,
      sender: selfUser || { id: "self", clerkId: "self", name: "You", email: null, imageUrl: profileImageUrl },
      content,
      type: messageType,
      metadata: poll ? { poll } : messageType === "note" ? { noteColor } : null,
      mentions: [],
      replyToId,
      editedAt: null,
      pinnedAt: null,
      createdAt: new Date().toISOString(),
      attachment: attachment || null,
      reactions: [],
      seenBy: [],
      optimistic: true,
      failed: false,
    };
    setMessages((prev) => [...prev, optimisticMessage]);
    setUndoSend({ tempId, until: Date.now() + 4000 });
    if (undoBannerTimerRef.current) clearTimeout(undoBannerTimerRef.current);
    undoBannerTimerRef.current = setTimeout(() => setUndoSend((cur) => (cur?.tempId === tempId ? null : cur)), 4000);
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    undoTimerRef.current = setTimeout(() => {
      void submitQueuedMessage({
        tempId,
        roomCode: activeRoomCode,
        content,
        type: messageType,
        noteColor: messageType === "note" ? noteColor : undefined,
        replyToId,
        attachment,
        poll,
      });
    }, 4000);
  };

  const mutateMessage = async (id: string, body: Record<string, unknown>) => {
    const snapshot = messages;
    if (typeof body.content === "string") {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === id ? { ...m, content: String(body.content), editedAt: new Date().toISOString() } : m
        )
      );
    }
    if (typeof body.pinned === "boolean") {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === id ? { ...m, pinnedAt: body.pinned ? new Date().toISOString() : null } : m
        )
      );
    }
    try {
      await api(`/api/external-chat/messages/${id}`, { method: "PATCH", body: JSON.stringify(body) });
      await emit({ type: "message_mutation" });
      await loadMessages(activeRoomCode);
    } catch (err) {
      handleApiError(err, "Update failed");
      setMessages(snapshot);
    }
  };

  const retryOptimisticMessage = async (tempId: string) => {
    const msg = messages.find((m) => m.id === tempId);
    if (!msg || !activeRoomCode) return;
    if (!canSendInActiveRoom) {
      setError("This conversation is read-only for you.");
      return;
    }
    try {
      setSending(true);
      setMessages((prev) =>
        prev.map((m) => (m.id === tempId ? { ...m, failed: false, optimistic: true } : m))
      );
      let outgoingContent = msg.content;
      let e2eeEnvelope: E2EEEnvelope | null = null;
      if (activeRoom?.e2eeEnabled && msg.content && msg.type !== "poll") {
        const roomKey = await resolveRoomAesKey(activeRoomCode);
        if (roomKey) {
          e2eeEnvelope = await encryptMessageText(msg.content, roomKey, {
            senderPublicKey: e2eeIdentityRef.current?.publicKeyJwkString,
          });
          outgoingContent = "[Encrypted message]";
        }
      }
      await api(`/api/external-chat/rooms/${encodeURIComponent(activeRoomCode)}/messages`, {
        method: "POST",
        body: JSON.stringify({
          content: outgoingContent,
          type: msg.type,
          replyToId: msg.replyToId,
          attachmentId: msg.attachment?.id || null,
          noteColor: msg.type === "note" ? noteColorFromMetadata(msg.metadata) : undefined,
          poll: msg.type === "poll" ? pollMeta(msg.metadata) : null,
          e2ee: e2eeEnvelope,
        }),
      });
      await emit({ type: "message" });
      await loadRooms();
      await loadMessages(activeRoomCode);
    } catch (err) {
      handleApiError(err, "Retry failed");
      setMessages((prev) =>
        prev.map((m) => (m.id === tempId ? { ...m, failed: true, optimistic: false } : m))
      );
    } finally {
      setSending(false);
    }
  };

  const openThread = (message: Message) => {
    const parentId = message.replyToId || message.id;
    setThreadParentId(parentId);
    setThreadOpen(true);
  };

  const deleteMessage = async (id: string) => {
    if (id.startsWith("temp-")) {
      setMessages((prev) => prev.filter((m) => m.id !== id));
      return;
    }
    const snapshot = messages;
    setMessages((prev) => prev.filter((m) => m.id !== id));
    try {
      await api(`/api/external-chat/messages/${id}`, { method: "DELETE" });
      await emit({ type: "delete" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Delete failed");
      setMessages(snapshot);
    }
  };

  const startLongPress = (messageId: string) => {
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = setTimeout(() => {
      setActionSheetMessageId(messageId);
      setActionSheetOpen(true);
    }, 450);
  };

  const clearLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const onConversationTouchStart = (x: number) => {
    swipeStartXRef.current = x;
  };

  const onConversationTouchEnd = (x: number, roomCode: string) => {
    if (swipeStartXRef.current === null) return;
    const delta = x - swipeStartXRef.current;
    swipeStartXRef.current = null;
    if (delta < -70) {
      setStarredRoomCodes((prev) =>
        prev.includes(roomCode) ? prev.filter((c) => c !== roomCode) : [...prev, roomCode]
      );
      return;
    }
    if (delta > 70) {
      setMobileSidebarOpen(false);
    }
  };

  const getPeerRelation = useCallback(
    (targetUser: UserRow) => {
      const conn = connections.find(
        (c) => c.userA.id === targetUser.id || c.userB.id === targetUser.id
      );
      if (conn) {
        return { kind: "connected" as const, roomCode: conn.directRoom.code, connectionId: conn.id };
      }
      const inc = incoming.find((r) => r.sender.id === targetUser.id);
      if (inc) {
        return { kind: "incoming" as const, requestId: inc.id };
      }
      const out = outgoingRequests.find((r) => r.receiver.id === targetUser.id);
      if (out) {
        return { kind: "outgoing" as const, requestId: out.id };
      }
      return { kind: "none" as const };
    },
    [connections, incoming, outgoingRequests]
  );

  const startDirectMessageWithUser = async (targetUser: UserRow) => {
    if (!targetUser || !targetUser.clerkId) {
      setError("Invalid user");
      return;
    }
    const rel = getPeerRelation(targetUser);
    if (rel.kind === "connected") {
      setActiveRoomCode(rel.roomCode);
      setQuery("");
      setNavSection("chats");
      setMobileSidebarOpen(false);
      return;
    }
    if (rel.kind === "incoming") {
      await actRequest(rel.requestId, "accept");
      setQuery("");
      return;
    }
    if (rel.kind === "outgoing") {
      pushNotification({
        level: "info",
        title: "Request already sent",
        message: `Waiting for ${userLabel(targetUser)} to accept your message request.`,
      });
      return;
    }
    await sendRequest(targetUser.clerkId);
  };

  const createMeeting = () => {
    const code = Math.random().toString(36).slice(2, 8);
    setCallOverlayOpen(false);
    router.push(`/meeting/${code}`);
  };

  const joinMeeting = () => {
    const code = meetingCodeInput.trim();
    setCallOverlayOpen(false);
    if (!code) {
      router.push("/meeting");
      return;
    }
    router.push(`/meeting/${encodeURIComponent(code)}`);
  };

  const scheduleMeeting = () => {
    setCallOverlayOpen(false);
    router.push("/dashboard");
  };

  const onProfileImageChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file");
      return;
    }
    if (file.size > 4_000_000) {
      setError("Profile image is too large");
      return;
    }

    void (async () => {
      try {
        setSavingProfile(true);
        const imageDataUrl = await imageFileToDataUrl(file, 640, 0.82);
        const data = await api<{ user: UserRow }>("/api/external-chat/profile", {
          method: "PATCH",
          body: JSON.stringify({ imageDataUrl }),
        });
        setSelfUser(data.user);
        setProfileImageUrl((prev) => {
          if (prev?.startsWith("blob:")) URL.revokeObjectURL(prev);
          return data.user.imageUrl || null;
        });
        await loadConnections();
        await loadRooms({ silent: true });
        if (activeRoomCode) await loadMessages(activeRoomCode, { silent: true });
      } catch (err) {
        handleApiError(err, "Failed to update profile");
      } finally {
        setSavingProfile(false);
        if (profileImageInputRef.current) profileImageInputRef.current.value = "";
      }
    })();
  };

  const onGroupAvatarChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file");
      return;
    }
    if (file.size > 700_000) {
      setError("Group image is too large");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const imageDataUrl = typeof reader.result === "string" ? reader.result : "";
      if (!imageDataUrl) {
        setError("Failed to read image");
        return;
      }
      setGroupAvatarDraft(imageDataUrl);
    };
    reader.onerror = () => setError("Failed to read image");
    reader.readAsDataURL(file);
  };

  const isOwnMessage = (m: Message) => {
    if (m.sender.clerkId === "self") return true;
    if (selfUserId && m.sender.id === selfUserId) return true;
    return false;
  };

  const replyPreview = (replyToId: string | null) => {
    if (!replyToId) return null;
    const ref = messageById.get(replyToId);
    if (!ref) return "Replying to message";
    const label = userLabel(ref.sender);
    const excerpt = (ref.content || "").trim();
    if (!excerpt) return `Replying to ${label}`;
    return `Replying to ${label}: ${excerpt.slice(0, 48)}${excerpt.length > 48 ? "..." : ""}`;
  };

  const scrollToMessageById = (id: string) => {
    const node = messageNodeRefs.current[id];
    if (!node) return;
    node.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const jumpMatch = (dir: 1 | -1) => {
    if (!messageMatches.length) return;
    setMessageSearchIndex((prev) => {
      const next = (prev + dir + messageMatches.length) % messageMatches.length;
      return next;
    });
  };

  const onTextChange = (value: string) => {
    const cmd = value.trim().toLowerCase();
    if (cmd === "/poll") {
      setMessageType("poll");
      setText("");
      setMentionOpen(false);
      return;
    }
    if (cmd === "/note") {
      setMessageType("note");
      setText("");
      setMentionOpen(false);
      return;
    }
    if (cmd === "/text") {
      setMessageType("text");
      setText("");
      setMentionOpen(false);
      return;
    }
    if (cmd === "/call") {
      setCallSelectorOpen(true);
      setText("");
      setMentionOpen(false);
      return;
    }
    setText(value);
    if (activeRoomCode && canSendInActiveRoom) {
      const now = Date.now();
      if (!value.trim()) {
        lastTypingEmitRef.current = 0;
        void emit({ type: "typing", isTyping: false, user: selfUser });
      } else if (now - lastTypingEmitRef.current > 1400) {
        lastTypingEmitRef.current = now;
        void emit({ type: "typing", isTyping: true, user: selfUser });
      }
    }
    const ta = textareaRef.current;
    if (!ta) {
      setMentionOpen(false);
      return;
    }
    const caret = ta.selectionStart ?? value.length;
    const head = value.slice(0, caret);
    const at = head.lastIndexOf("@");
    if (at < 0) {
      setMentionOpen(false);
      return;
    }
    const token = head.slice(at + 1);
    if (!token || /\s/.test(token)) {
      setMentionOpen(false);
      return;
    }
    setMentionTerm(token);
    setMentionOpen(true);
  };

  const pickMention = (user: UserRow) => {
    const ta = textareaRef.current;
    const token = mentionToken(user);
    if (!ta) {
      setText((prev) => `${prev} @${token} `);
      setMentionOpen(false);
      return;
    }
    const cursor = ta.selectionStart ?? text.length;
    const left = text.slice(0, cursor);
    const right = text.slice(cursor);
    const at = left.lastIndexOf("@");
    if (at < 0) return;
    const next = `${left.slice(0, at)}@${token} ${right}`;
    setText(next);
    setMentionOpen(false);
    requestAnimationFrame(() => {
      ta.focus();
      const caret = at + token.length + 2;
      ta.setSelectionRange(caret, caret);
    });
  };

  const onTextKeyDown = (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      composerFormRef.current?.requestSubmit();
      return;
    }
    if (!mentionOpen || mentionResults.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setMentionIndex((idx) => (idx + 1) % mentionResults.length);
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setMentionIndex((idx) => (idx - 1 + mentionResults.length) % mentionResults.length);
      return;
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      pickMention(mentionResults[mentionIndex] || mentionResults[0]);
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      setMentionOpen(false);
    }
  };

  const messageStatus = (m: Message) => {
    if (!isOwnMessage(m)) return null;
    if (m.failed) return <span className="inline-flex items-center gap-1 text-[11px] text-red-500">Failed</span>;
    if (m.optimistic) return <span className="inline-flex items-center gap-1 text-[11px] text-amber-500">Sending...</span>;
    if (m.seenBy.length > 0) return <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600"><CheckCheck className="h-3.5 w-3.5" /> Seen</span>;
    return <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Check className="h-3.5 w-3.5" /> Delivered</span>;
  };

  const scrollToLatest = () => {
    if (!messageListRef.current) return;
    messageListRef.current.scrollTo({ top: messageListRef.current.scrollHeight, behavior: "smooth" });
    shouldStickToBottomRef.current = true;
    setPendingNewCount(0);
  };

  const loadOlderMessages = async () => {
    if (!activeRoomCode || !messagesHasMore || !messagesNextCursor || loadingOlderMessages) return;
    await loadMessages(activeRoomCode, { before: messagesNextCursor, appendOlder: true });
  };

  const copyMessageContent = async (m: Message) => {
    if (!m.content?.trim()) return;
    try {
      const ok = await copyToClipboard(m.content);
      if (!ok) throw new Error("Copy failed");
    } catch {
      setError("Copy failed");
    }
  };

  const undoLastSend = () => {
    if (!undoSend) return;
    setMessages((prev) => prev.filter((m) => m.id !== undoSend.tempId));
    setUndoSend(null);
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    if (undoBannerTimerRef.current) clearTimeout(undoBannerTimerRef.current);
  };

  const submitQueuedMessage = useCallback(
    async (payload: {
      tempId: string;
      roomCode: string;
      content: string;
      type: "text" | "note" | "poll";
      noteColor?: NoteColorId;
      replyToId: string | null;
      attachment: { id: string; fileName: string; downloadUrl: string } | null;
      poll: { question: string; options: string[] } | null;
    }) => {
      if (!canSendInActiveRoom) {
        setError("This conversation is read-only for you.");
        return;
      }
      try {
        setSending(true);
        const targetRoom = roomsRef.current.find((r) => r.code === payload.roomCode);
        let outgoingContent = payload.content;
        let e2eeEnvelope: E2EEEnvelope | null = null;

        if (targetRoom?.e2eeEnabled && payload.content && payload.type !== "poll") {
          const roomKey = await resolveRoomAesKey(payload.roomCode);
          if (roomKey) {
            e2eeEnvelope = await encryptMessageText(payload.content, roomKey, {
              senderPublicKey: e2eeIdentityRef.current?.publicKeyJwkString,
            });
            outgoingContent = "[Encrypted message]";
          }
        }

        await api(`/api/external-chat/rooms/${encodeURIComponent(payload.roomCode)}/messages`, {
          method: "POST",
          body: JSON.stringify({
            content: outgoingContent,
            type: payload.type,
            replyToId: payload.replyToId,
            attachmentId: payload.attachment?.id || null,
            noteColor: payload.type === "note" ? payload.noteColor || "amber" : undefined,
            poll: payload.poll,
            e2ee: e2eeEnvelope,
          }),
        });
        setMessages((prev) => prev.filter((m) => m.id !== payload.tempId));
        setText("");
        lastTypingEmitRef.current = 0;
        void emit({ type: "typing", isTyping: false, user: selfUser });
        setDraftByRoom((prev) => {
          const next = { ...prev, [payload.roomCode]: "" };
          try {
            localStorage.setItem("external-chat-drafts", JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
        setReplyToId(null);
        setAttachment(null);
        setMessageType("text");
        setPollQuestion("");
        setPollOptions(["", ""]);
        if (fileInputRef.current) fileInputRef.current.value = "";
        await emit({ type: "message" });
        await loadRooms();
        await loadMessages(payload.roomCode);
      } catch (err) {
        handleApiError(err, "Send failed");
        setMessages((prev) =>
          prev.map((m) => (m.id === payload.tempId ? { ...m, failed: true, optimistic: false } : m))
        );
      } finally {
        setSending(false);
        setUndoSend((cur) => (cur?.tempId === payload.tempId ? null : cur));
      }
    },
    [canSendInActiveRoom, emit, handleApiError, loadMessages, loadRooms, resolveRoomAesKey, selfUser]
  );

  const toggleRoomE2ee = async () => {
    if (!activeRoom) return;
    const nextEnabled = !Boolean(activeRoom.e2eeEnabled);
    try {
      const entries: Array<{ userId: string; wrappedKey: string }> = [];
      let senderPublicKey = e2eeIdentityRef.current?.publicKeyJwkString;
      if (nextEnabled && isWebCryptoSupported() && selfUserId) {
        let identity = e2eeIdentityRef.current;
        if (!identity) {
          const generated = await ensureIdentityKeyPair(selfUserId);
          identity = { publicKeyJwkString: generated.publicKeyJwkString, privateKey: generated.privateKey };
          e2eeIdentityRef.current = identity;
        }
        senderPublicKey = identity.publicKeyJwkString;
        const roomKey = await generateGroupAesKey();
        e2eeRoomKeysRef.current.set(activeRoom.code, roomKey);

        const keysRes = await api<{ memberKeys: Array<{ id: string; e2eePublicKey: string | null }> }>(
          `/api/external-chat/rooms/${encodeURIComponent(activeRoom.code)}/keys`
        );
        for (const member of keysRes.memberKeys || []) {
          if (!member.e2eePublicKey) continue;
          const wrappedKey = await wrapGroupKeyForMember({
            groupKey: roomKey,
            myPrivateKey: identity.privateKey,
            memberPublicKeyJwkString: member.e2eePublicKey,
            roomCode: activeRoom.code,
          });
          entries.push({ userId: member.id, wrappedKey });
        }
      }

      await api(`/api/external-chat/rooms/${encodeURIComponent(activeRoom.code)}/keys`, {
        method: "POST",
        body: JSON.stringify({
          e2eeEnabled: nextEnabled,
          senderPublicKey,
          keyVersion: 1,
          entries,
        }),
      });
      await loadRooms({ silent: true });
      pushNotification({
        level: "success",
        title: nextEnabled ? "End-to-End Encryption Enabled" : "End-to-End Encryption Disabled",
        message: nextEnabled ? "Messages are encrypted locally in your browser." : "Standard transport encryption active.",
      });
    } catch (err) {
      handleApiError(err, "Failed to update encryption setting");
    }
  };

  const translateMessageById = async (m: Message) => {
    const existing = translatedByMsgId[m.id];
    if (existing && existing.targetLanguage === preferredLanguage && !existing.loading) {
      setTranslatedByMsgId((prev) => ({
        ...prev,
        [m.id]: { ...existing, showOriginal: !existing.showOriginal },
      }));
      return;
    }
    setTranslatedByMsgId((prev) => ({
      ...prev,
      [m.id]: { translatedText: "", targetLanguage: preferredLanguage, loading: true, showOriginal: false },
    }));
    try {
      const res = await api<{ translatedText: string; detectedSourceLanguage?: string; targetLanguage: string }>(
        "/api/external-chat/messages/translate",
        {
          method: "POST",
          body: JSON.stringify({
            messageId: m.id.startsWith("temp-") ? undefined : m.id,
            text: m.content,
            targetLanguage: preferredLanguage,
          }),
        }
      );
      setTranslatedByMsgId((prev) => ({
        ...prev,
        [m.id]: {
          translatedText: res.translatedText,
          detectedSourceLanguage: res.detectedSourceLanguage,
          targetLanguage: res.targetLanguage,
          loading: false,
          showOriginal: false,
        },
      }));
    } catch (err) {
      setTranslatedByMsgId((prev) => {
        const next = { ...prev };
        delete next[m.id];
        return next;
      });
      handleApiError(err, "Translation failed");
    }
  };

  const persistProfilePreferences = useCallback(
    async (patch: Record<string, unknown>, lang?: string) => {
      try {
        await api("/api/external-chat/profile", {
          method: "PATCH",
          body: JSON.stringify({
            ...(lang ? { preferredLanguage: lang } : {}),
            chatPreferences: patch,
          }),
        });
      } catch {
        // Ignore transient profile save issues; local cache still holds prefs
      }
    },
    []
  );

  const markRoomRead = async () => {
    if (!selfUserId) return;
    const targets = messages.filter(
      (m) => m.sender.id !== selfUserId && m.sender.clerkId !== "self" && !m.seenBy.some((s) => s.userId === selfUserId)
    );
    try {
      await Promise.all(
        targets.map((m) =>
          fetch(`/api/external-chat/messages/${m.id}/seen`, { method: "POST" }).catch(() => undefined)
        )
      );
      await loadRooms();
      await loadMessages(activeRoomCode);
    } catch (err) {
      handleApiError(err, "Failed to mark read");
    }
  };

  const toggleBookmark = (messageId: string) => {
    setBookmarkedMessageIds((prev) =>
      prev.includes(messageId) ? prev.filter((id) => id !== messageId) : [...prev, messageId]
    );
    if (!messageId.startsWith("temp-")) {
      void api("/api/external-chat/starred", {
        method: "POST",
        body: JSON.stringify({ messageId }),
      })
        .then(() => loadStarredMessages())
        .catch(() => undefined);
    }
  };

  const openMessageActions = (messageId: string) => {
    setActionSheetMessageId(messageId);
    setActionSheetOpen(true);
  };

  const cycleFontScale = () => {
    setFontScale((prev) => (prev === "sm" ? "md" : prev === "md" ? "lg" : "sm"));
  };

  const exportCurrentChat = () => {
    if (!activeRoom) return;
    const lines = messages.map((m) => {
      const who = isOwnMessage(m) ? "You" : userLabel(m.sender);
      const when = new Date(m.createdAt).toLocaleString();
      const content = m.content || (m.attachment ? `[Attachment] ${m.attachment.fileName}` : "");
      return `[${when}] ${who}: ${content}`;
    });
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeRoom.name || "chat"}-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const uploadRecordedAudio = async (blob: Blob) => {
    if (!activeRoom) return;
    const ext = blob.type.includes("webm")
      ? "webm"
      : blob.type.includes("ogg")
        ? "ogg"
        : blob.type.includes("mp4")
          ? "m4a"
          : blob.type.includes("wav")
            ? "wav"
            : "mp3";
    const mimeType = blob.type || (ext === "m4a" ? "audio/mp4" : ext === "ogg" ? "audio/ogg" : "audio/webm");
    const file = new File([blob], `voice-note-${Date.now()}.${ext}`, { type: mimeType });
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("roomId", activeRoom.id);
      fd.append("roomCode", activeRoom.code);
      const res = await fetch("/api/external-chat/upload", { method: "POST", body: fd });
      const body = (await res.json().catch(() => ({}))) as { attachment?: { id: string; fileName: string; downloadUrl: string }; error?: string };
      if (!res.ok || !body.attachment) throw new Error(body.error || "Upload failed");
      setAttachment(body.attachment);
      setMessageType("note");
      if (!text.trim()) setText("Voice note");
    } catch (err) {
      handleApiError(err, "Voice upload failed");
    } finally {
      setUploading(false);
    }
  };

  const toggleRecording = async () => {
    if (!canSendInActiveRoom) {
      setError("This conversation is read-only for you.");
      return;
    }
    if (recording) {
      mediaRecorderRef.current?.stop();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Voice recording is not supported in this browser");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      const mimeType = preferredAudioMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recordingStreamRef.current = stream;
      mediaRecorderRef.current = recorder;
      recordingChunksRef.current = [];
      setRecordingMs(0);
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recordingChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(recordingChunksRef.current, { type: recorder.mimeType || "audio/webm" });
        if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
        setRecording(false);
        stream.getTracks().forEach((t) => t.stop());
        recordingStreamRef.current = null;
        void uploadRecordedAudio(blob);
      };
      recorder.onerror = () => {
        if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
        setRecording(false);
        stream.getTracks().forEach((t) => t.stop());
        recordingStreamRef.current = null;
        setError("Microphone recording failed. Please try again.");
      };
      recorder.start();
      setRecording(true);
      recordingTimerRef.current = setInterval(() => setRecordingMs((prev) => prev + 250), 250);
    } catch (err) {
      const name = err && typeof err === "object" && "name" in err ? String((err as { name?: string }).name || "") : "";
      if (name === "NotAllowedError") {
        setError("Microphone permission denied. Please allow mic access.");
      } else if (name === "NotFoundError") {
        setError("No microphone device detected.");
      } else {
        handleApiError(err, "Could not start recording");
      }
    }
  };

  const renderAddFriendDirectory = () => (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="px-3 pb-2">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[#54656F] dark:text-[#8696A0]" />
          <Input
            className="h-9 rounded-lg border-0 bg-[#F0F2F5] dark:bg-[#202C33] pl-9 pr-8 text-sm text-[#111B21] dark:text-[#E9EDEF] placeholder:text-[#667781] dark:placeholder:text-[#8696A0] focus-visible:ring-1 focus-visible:ring-[#00A884]"
            value={directorySearch}
            onChange={(e) => setDirectorySearch(e.target.value)}
            placeholder="Search app members by name or email"
          />
          {directorySearch ? (
            <button
              type="button"
              aria-label="Clear member search"
              onClick={() => setDirectorySearch("")}
              className="absolute right-2.5 rounded-full p-0.5 text-[#54656F] hover:bg-black/5 dark:text-[#8696A0] dark:hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-3 space-y-3">
        {incoming.length > 0 ? (
          <div className="space-y-1">
            <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#00A884]">
              Friend Requests ({incoming.length})
            </p>
            {incoming.map((r) => (
              <div
                key={`friend-inc-${r.id}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#E9EDEF] dark:border-[#222D34] bg-[#F5F6F6]/60 dark:bg-[#202C33]/60 px-2.5 py-2"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <UserAvatar
                    user={r.sender}
                    className="h-9 w-9 shrink-0 rounded-full object-cover"
                    fallbackClassName="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#00A884]/15 text-xs font-semibold text-[#00A884]"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#111B21] dark:text-[#E9EDEF]">
                      {userLabel(r.sender)}
                    </p>
                    <p className="truncate text-[11px] text-[#667781] dark:text-[#AEBAC1]">
                      {r.sender.email || "Wants to connect"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    size="sm"
                    onClick={() => void actRequest(r.id, "accept")}
                    className="h-7 px-2.5 text-xs bg-[#00A884] hover:bg-[#008f6f] text-white"
                  >
                    <Check className="h-3 w-3 mr-1" /> Accept
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void actRequest(r.id, "decline")}
                    className="h-7 w-7 p-0 text-[#EF4444] hover:bg-red-500/10"
                    title="Decline"
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : null}

        <div className="space-y-1">
          <div className="flex items-center justify-between px-2 py-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#00A884]">
              App Members ({directoryUsers.length})
            </p>
            <button
              type="button"
              onClick={() => void loadDirectory(directorySearch, true)}
              disabled={loadingDirectory}
              className="inline-flex items-center gap-1 text-[11px] text-[#54656F] dark:text-[#AEBAC1] hover:text-[#00A884]"
            >
              <RefreshCw className={`h-3 w-3 ${loadingDirectory ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>

          {loadingDirectory && directoryUsers.length === 0 ? (
            <div className="flex items-center justify-center py-6 text-xs text-[#667781] dark:text-[#AEBAC1]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#00A884]" />
              Loading logged-in members...
            </div>
          ) : null}

          {!loadingDirectory && directoryUsers.length === 0 ? (
            <p className="px-2 py-6 text-center text-xs text-[#667781] dark:text-[#AEBAC1]">
              {directorySearch.trim()
                ? `No members found matching "${directorySearch.trim()}".`
                : "No other members have signed in yet."}
            </p>
          ) : null}

          {directoryUsers.map((u) => {
            const rel = getPeerRelation(u);
            return (
              <div
                key={`dir-member-${u.id}`}
                className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 hover:bg-[#F5F6F6] dark:hover:bg-[#202C33]"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <UserAvatar
                    user={u}
                    className="h-9 w-9 shrink-0 rounded-full object-cover"
                    fallbackClassName="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#00A884]/15 text-xs font-semibold text-[#00A884]"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#111B21] dark:text-[#E9EDEF]">
                      {userLabel(u)}
                    </p>
                    <p className="truncate text-[11px] text-[#667781] dark:text-[#AEBAC1]">
                      {u.email || "AIConnect Member"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {rel.kind === "connected" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void startDirectMessageWithUser(u)}
                      className="h-7 px-2.5 text-xs border-[#00A884] text-[#00A884] hover:bg-[#00A884]/10"
                    >
                      <MessageSquare className="h-3 w-3 mr-1" /> Chat
                    </Button>
                  ) : rel.kind === "incoming" ? (
                    <Button
                      size="sm"
                      onClick={() => void actRequest(rel.requestId, "accept")}
                      className="h-7 px-2.5 text-xs bg-[#00A884] hover:bg-[#008f6f] text-white"
                    >
                      Accept
                    </Button>
                  ) : rel.kind === "outgoing" ? (
                    <Button size="sm" variant="outline" disabled className="h-7 px-2.5 text-[11px]">
                      Pending
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      onClick={() => void sendRequest(u.clerkId)}
                      className="h-7 px-2.5 text-xs bg-[#00A884] hover:bg-[#008f6f] text-white"
                    >
                      <UserPlus className="h-3 w-3 mr-1" /> Add Friend
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <p className="px-2 pt-1 text-[11px] text-[#667781] dark:text-[#AEBAC1]">
          Send a friend request to connect. Direct chat unlocks once they approve.
        </p>
      </div>
    </div>
  );

  if (setupRequired) {
    return (
      <div className="flex h-full min-h-full items-center justify-center p-4 md:p-8">
        <div className="w-full max-w-3xl rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 shadow-sm backdrop-blur">
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-amber-300">External Chat Setup Required</h2>
              <p className="mt-1 text-sm text-amber-100/90">
                External chat could not connect to its Postgres backend, so the workspace is temporarily unavailable.
              </p>
            </div>
            <ThemeToggle />
          </div>
          <div className="rounded-xl border border-amber-500/20 bg-background/40 p-4 text-sm text-amber-50">
            {error || "Postgres schema tables are missing or database endpoint is unreachable."}
          </div>
          <div className="mt-4 space-y-2 text-sm text-amber-100/90">
            <p>Checks:</p>
            <p>1. Use the exact Supabase Connect string for `CHAT_DATABASE_URL`.</p>
            <p>2. If you use the pooler, the host/region and `postgres.&lt;project-ref&gt;` username must match exactly.</p>
            <p>3. If you want chat to share the primary DB, you can leave `CHAT_DATABASE_URL` unset and let it fall back to `DATABASE_URL`.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="whatsapp-scrollbar h-[100dvh] w-full overflow-hidden">
      <ChatShell className="whatsapp-shell" infoOpen={navSection !== "invite" && !infoPanelCollapsed}>
        <nav
          aria-label="WhatsApp navigation"
          className="hidden lg:flex flex-col items-center justify-between py-3 px-1.5 bg-[#F0F2F5] dark:bg-[#202C33] border-r border-[#E9EDEF] dark:border-[#222D34] select-none"
        >
          <div className="flex flex-col items-center gap-2">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={() => router.push("/dashboard")}
              title="Back to Dashboard"
              aria-label="Back to Dashboard"
              className="h-10 w-10 rounded-full text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div className="my-0.5 h-px w-7 bg-[#D1D7DB] dark:bg-[#2A3942]" />
            {[
              {
                id: "chats" as const,
                label: "Chats",
                icon: MessageSquare,
                badge: visibleRooms.reduce((sum, r) => sum + (r.unreadCount || 0), 0),
              },
              { id: "calls" as const, label: "Calls", icon: Phone, badge: 0 },
              { id: "status" as const, label: "Status", icon: CircleDot, badge: 0 },
              {
                id: "friends" as const,
                label: "Add Friend",
                icon: UserPlus,
                badge: incoming.length,
              },
              {
                id: "invite" as const,
                label: "Invite Friends",
                icon: UserPlus,
                badge: 0,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = navSection === tab.id;
              return (
                <button
                  key={`desktop-nav-${tab.id}`}
                  type="button"
                  title={tab.label}
                  aria-label={tab.label}
                  onClick={() => {
                    setNavSection(tab.id);
                    setStarredPanelOpen(false);
                    setIncomingPanelOpen(false);
                    if (tab.id === "calls") void loadCallHistory();
                  }}
                  className={`relative flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
                    active
                      ? "bg-[#D9FDD3] text-[#008069] dark:bg-[#00A884]/20 dark:text-[#00A884]"
                      : "text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  {tab.badge > 0 ? (
                    <span className="absolute -right-0.5 -top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#25D366] px-1 text-[10px] font-semibold text-[#111B21]">
                      {tab.badge > 99 ? "99+" : tab.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
            <button
              type="button"
              title="Starred Messages"
              aria-label="Starred Messages"
              onClick={() => {
                setStarredPanelOpen((v) => !v);
                setIncomingPanelOpen(false);
              }}
              className={`relative flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
                starredPanelOpen
                  ? "bg-[#D9FDD3] text-[#008069] dark:bg-[#00A884]/20 dark:text-[#00A884]"
                  : "text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10"
              }`}
            >
              <Star className="h-5 w-5" />
              {serverStarred.length > 0 || bookmarkedMessages.length > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#25D366] px-1 text-[10px] font-semibold text-[#111B21]">
                  {(serverStarred.length || bookmarkedMessages.length) > 9 ? "9+" : serverStarred.length || bookmarkedMessages.length}
                </span>
              ) : null}
            </button>
          </div>

          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              title="Notifications"
              aria-label="Notifications"
              onClick={() => setNotificationsOpen((v) => !v)}
              className={`relative flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
                notificationsOpen
                  ? "bg-[#D9FDD3] text-[#008069] dark:bg-[#00A884]/20 dark:text-[#00A884]"
                  : "text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10"
              }`}
            >
              <Bell className="h-5 w-5" />
              {inAppNotifications.length > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#25D366] px-1 text-[10px] font-semibold text-[#111B21]">
                  {inAppNotifications.length > 9 ? "9+" : inAppNotifications.length}
                </span>
              ) : null}
            </button>
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setProfileSettingsOpen(true)}
              title="Profile, Wallpaper & E2EE Settings"
              aria-label="Open Profile & Settings"
              className="h-9 w-9 overflow-hidden rounded-full border border-[#D1D7DB] dark:border-[#2A3942] bg-[#00A884]/15 transition hover:ring-2 hover:ring-[#00A884]/50"
            >
              <UserAvatar
                user={selfUser || { id: "self", clerkId: "self", name: "You", email: null, imageUrl: profileImageUrl }}
                className="h-full w-full object-cover"
                fallbackClassName="flex h-full w-full items-center justify-center text-xs font-semibold text-[#00A884]"
              />
            </button>
          </div>
        </nav>

        <ChatPanel className="hidden lg:flex flex-col h-full min-h-0 whatsapp-panel bg-white dark:bg-[#111B21] border-r border-[#E9EDEF] dark:border-[#222D34]">
          <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-2">
            <h1 className="text-[20px] font-bold tracking-tight text-[#111B21] dark:text-[#E9EDEF]">
              {navSection === "calls"
                ? "Calls"
                : navSection === "status"
                  ? "Status"
                  : navSection === "friends"
                    ? "Add Friend"
                    : navSection === "invite"
                      ? "Invite Friends"
                      : "Chats"}
            </h1>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setCreateGroupOpen(true)}
                title="Create new group"
                className="h-8 gap-1 rounded-full px-2.5 text-xs font-medium text-[#00A884] hover:bg-[#00A884]/10"
              >
                <PlusCircle className="h-4 w-4" />
                <span>Group</span>
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={() => setProfileSettingsOpen(true)}
                title="Profile & Settings"
                aria-label="Open Profile & Settings"
                className="h-8 w-8 rounded-full text-[#54656F] dark:text-[#AEBAC1] hover:bg-[#F0F2F5] dark:hover:bg-[#202C33]"
              >
                <Settings2 className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {navSection === "calls" ? (
            <div className="flex min-h-0 flex-1 flex-col px-3 pb-2">
              <div className="mb-2 flex flex-wrap gap-1">
                {(["all", "missed", "incoming", "outgoing", "audio", "video"] as const).map((f) => (
                  <button
                    key={`call-filter-${f}`}
                    type="button"
                    onClick={() => setCallHistoryFilter(f)}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] capitalize transition ${
                      callHistoryFilter === f
                        ? "bg-[#D9FDD3] text-[#008069] font-medium dark:bg-[#0A332C] dark:text-[#00A884]"
                        : "bg-[#F0F2F5] text-[#54656F] dark:bg-[#202C33] dark:text-[#AEBAC1]"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <div className="flex-1 overflow-y-auto">
                {loadingCalls ? (
                  <div className="flex items-center text-xs text-[#667781] dark:text-[#AEBAC1] py-4 justify-center">
                    <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#00A884]" /> Loading call log...
                  </div>
                ) : null}
                {callHistory
                  .filter((c) => {
                    const isOutgoing = c.startedBy === selfUserId;
                    if (callHistoryFilter === "missed") return c.status === "missed";
                    if (callHistoryFilter === "incoming") return !isOutgoing;
                    if (callHistoryFilter === "outgoing") return isOutgoing;
                    if (callHistoryFilter === "audio") return c.type === "audio";
                    if (callHistoryFilter === "video") return c.type === "video";
                    return true;
                  })
                  .map((c) => {
                    const isOutgoing = c.startedBy === selfUserId;
                    const peerMember = c.participants?.find((p) => p.userId !== selfUserId)?.user || c.starter;
                    const title = c.room?.name || (peerMember ? userLabel(peerMember) : "Direct Call");
                    const dur = c.durationSec ? formatDuration(c.durationSec * 1000) : null;
                    return (
                      <div
                        key={`call-hist-${c.id}`}
                        className="flex items-center justify-between gap-2 border-b border-[#F0F2F5] dark:border-[#222D34]/60 px-2 py-2.5 hover:bg-[#F5F6F6] dark:hover:bg-[#202C33]"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${c.status === "missed" ? "bg-red-500/15 text-red-500" : "bg-[#00A884]/15 text-[#00A884]"}`}>
                            {c.status === "missed" ? (
                              <PhoneMissed className="h-4 w-4" />
                            ) : isOutgoing ? (
                              <PhoneOutgoing className="h-4 w-4" />
                            ) : (
                              <PhoneIncoming className="h-4 w-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[#111B21] dark:text-[#E9EDEF]">{title}</p>
                            <p className="truncate text-[11px] text-[#667781] dark:text-[#AEBAC1]">
                              {c.type === "video" ? "Video" : "Audio"} · {c.status}
                              {dur ? ` · ${dur}` : ""}
                            </p>
                            <p className="text-[10px] text-[#667781]/80 dark:text-[#AEBAC1]/80">
                              {new Date(c.startedAt).toLocaleString()}
                            </p>
                          </div>
                        </div>
                        {peerMember ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              if (c.room?.code) setActiveRoomCode(c.room.code);
                              setActiveCall({ type: c.type, targetUser: peerMember });
                            }}
                            title={`Call back (${c.type})`}
                            className="h-8 w-8 p-0 shrink-0 rounded-full text-[#00A884] hover:bg-[#00A884]/10"
                          >
                            {c.type === "video" ? <Video className="h-4 w-4" /> : <Phone className="h-4 w-4" />}
                          </Button>
                        ) : null}
                      </div>
                    );
                  })}
                {!loadingCalls && callHistory.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#667781] dark:text-[#AEBAC1]">No calls recorded yet.</p>
                ) : null}
              </div>
            </div>
          ) : navSection === "status" ? (
            <div className="min-h-0 flex-1 overflow-hidden px-3 pb-2">
              <StatusTabContent
                userId={selfUserId || ""}
                onViewStatus={(_status, index, allStatuses) => setStatusViewer({ statuses: allStatuses, initialIndex: index })}
              />
            </div>
          ) : navSection === "friends" ? (
            renderAddFriendDirectory()
          ) : navSection === "invite" ? (
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-2">
              <div className="rounded-xl border border-[#E9EDEF] dark:border-[#222D34] bg-[#F5F6F6] dark:bg-[#202C33] p-3.5 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#00A884]">
                  How Invites Work
                </p>
                <ol className="list-inside list-decimal space-y-1.5 text-xs text-[#54656F] dark:text-[#AEBAC1]">
                  <li>Share your unique referral link, WhatsApp invite, or send a direct email.</li>
                  <li>Your friend signs up or signs in using that invite.</li>
                  <li>A normal pending friend request is automatically sent from you.</li>
                  <li>Once they accept in Friends, direct chat unlocks.</li>
                </ol>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setNavSection("friends")}
                className="justify-start gap-2 border-[#E9EDEF] dark:border-[#222D34] text-xs text-[#111B21] dark:text-[#E9EDEF]"
              >
                <UserPlus className="h-3.5 w-3.5 text-[#00A884]" />
                View Friends &amp; Requests
              </Button>
            </div>
          ) : (
            <>
              <div className="px-3 pb-2">
                <div className="relative flex items-center">
                  <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[#54656F] dark:text-[#8696A0]" />
                  <Input
                    id="whatsapp-sidebar-search"
                    className="h-9 rounded-lg border-0 bg-[#F0F2F5] dark:bg-[#202C33] pl-9 pr-8 text-sm text-[#111B21] dark:text-[#E9EDEF] placeholder:text-[#667781] dark:placeholder:text-[#8696A0] focus-visible:ring-1 focus-visible:ring-[#00A884]"
                    value={desktopChatSearch || query}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDesktopChatSearch(val);
                      setQuery(val);
                    }}
                    placeholder="Search or start new chat"
                  />
                  {desktopChatSearch || query ? (
                    <button
                      type="button"
                      aria-label="Clear search"
                      onClick={() => {
                        setDesktopChatSearch("");
                        setQuery("");
                      }}
                      className="absolute right-2.5 rounded-full p-0.5 text-[#54656F] hover:bg-black/5 dark:text-[#8696A0] dark:hover:bg-white/10"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
                {selectedGroupMemberIds.length > 0 ? (
                  <div className="mt-1.5 flex items-center justify-between rounded-md bg-[#D9FDD3]/60 dark:bg-[#0A332C]/60 px-2.5 py-1 text-[11px] text-[#008069] dark:text-[#00A884]">
                    <span>{selectedGroupMemberIds.length} selected for group</span>
                    <button type="button" onClick={() => setCreateGroupOpen(true)} className="font-semibold underline">
                      Create Group
                    </button>
                  </div>
                ) : null}
              </div>

              <div className="px-3 pb-2">
                <SidebarFilterTabs active={filterTab} onChange={setFilterTab} />
              </div>

              <div className="flex-1 overflow-y-auto">
                {query.trim() ? (
                  <div className="border-b border-[#E9EDEF] dark:border-[#222D34] pb-2 mb-1">
                    <p className="px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#00A884]">
                      People &amp; Directory
                    </p>
                    {searching ? <p className="px-4 py-1 text-xs text-[#667781] dark:text-[#AEBAC1]">Searching...</p> : null}
                    {!searching && results.length === 0 ? (
                      <p className="px-4 py-1 text-xs text-[#667781] dark:text-[#AEBAC1]">No users found matching &quot;{query.trim()}&quot;</p>
                    ) : null}
                    {results.map((u) => {
                      const rel = getPeerRelation(u);
                      return (
                        <div key={u.id} className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-[#F5F6F6] dark:hover:bg-[#202C33]">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[#111B21] dark:text-[#E9EDEF]">{userLabel(u)}</p>
                            <p className="truncate text-[11px] text-[#667781] dark:text-[#AEBAC1]">{u.email || "No email provided"}</p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <Button
                              size="sm"
                              variant={selectedGroupMemberIds.includes(u.clerkId) ? "default" : "ghost"}
                              onClick={() => toggleGroupMember(u.clerkId)}
                              title="Add to new group selection"
                              className={`h-7 w-7 p-0 ${selectedGroupMemberIds.includes(u.clerkId) ? "bg-[#00A884] hover:bg-[#008f6f] text-white" : "text-[#54656F] dark:text-[#AEBAC1]"}`}
                            >
                              <PlusCircle className="h-3.5 w-3.5" />
                            </Button>
                            {rel.kind === "connected" ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => void startDirectMessageWithUser(u)}
                                className="h-7 px-2 text-xs border-[#00A884] text-[#00A884] hover:bg-[#00A884]/10"
                                title="Open chat"
                              >
                                Chat
                              </Button>
                            ) : rel.kind === "incoming" ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => void actRequest(rel.requestId, "accept")}
                                className="h-7 px-2 text-xs border-[#00A884] text-[#00A884] hover:bg-[#00A884]/10"
                              >
                                Accept
                              </Button>
                            ) : rel.kind === "outgoing" ? (
                              <Button size="sm" variant="outline" disabled className="h-7 px-2 text-[11px]">
                                Pending
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => void sendRequest(u.clerkId)}
                                className="h-7 px-2 text-xs border-[#00A884] text-[#00A884] hover:bg-[#00A884]/10"
                                title="Send message request"
                              >
                                <UserPlus className="h-3 w-3 mr-1" /> Request
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : null}

                {loadingRooms ? (
                  <div className="flex items-center px-4 py-4 text-sm text-[#667781] dark:text-[#AEBAC1]">
                    <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#00A884]" />Loading chats...
                  </div>
                ) : null}
                {!loadingRooms && filteredRooms.length === 0 ? (
                  <div className="px-4 py-8 text-center">
                    <p className="text-xs font-medium text-[#667781] dark:text-[#AEBAC1]">No conversations match this view.</p>
                    <p className="mt-1 text-[11px] text-[#667781]/80 dark:text-[#AEBAC1]/70">Use the search box above to find people and connect.</p>
                  </div>
                ) : null}
                {filteredRooms.map((room) => {
                  const starred = starredRoomCodeSet.has(room.code);
                  return (
                    <div
                      key={room.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setActiveRoomCode(room.code)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setActiveRoomCode(room.code);
                        }
                      }}
                      onTouchStart={(e) => onConversationTouchStart(e.changedTouches[0]?.clientX ?? 0)}
                      onTouchEnd={(e) => onConversationTouchEnd(e.changedTouches[0]?.clientX ?? 0, room.code)}
                      className={`group w-full border-b border-[#F0F2F5] dark:border-[#222D34]/60 ${
                        compactMode ? "px-3 py-2" : "px-3.5 py-2.5"
                      } text-left transition-colors cursor-pointer ${
                        activeRoomCode === room.code
                          ? "bg-[#F0F2F5] dark:bg-[#2A3942]"
                          : "hover:bg-[#F5F6F6] dark:hover:bg-[#202C33]"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="relative shrink-0">
                          <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-[#00A884]/15 text-sm font-semibold text-[#00A884]">
                            {roomAvatarImage(room, selfUserId) ? (
                              <img src={roomAvatarImage(room, selfUserId) || ""} alt={room.name} className="h-full w-full object-cover" />
                            ) : (
                              (room.name || "DM").slice(0, 2).toUpperCase()
                            )}
                          </div>
                          <OnlineDot />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-[15px] font-medium text-[#111B21] dark:text-[#E9EDEF]">{room.name}</p>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setStarredRoomCodes((prev) =>
                                    prev.includes(room.code) ? prev.filter((c) => c !== room.code) : [...prev, room.code]
                                  );
                                }}
                                title={starred ? "Unpin chat" : "Pin chat"}
                                className={`rounded p-0.5 text-[#667781] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10 ${
                                  starred ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                                } transition-opacity`}
                              >
                                <Pin className={`h-3.5 w-3.5 ${starred ? "text-[#00A884]" : ""}`} />
                              </button>
                              {room.unreadCount > 0 ? (
                                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#25D366] px-1.5 text-[11px] font-semibold text-[#111B21]">
                                  {room.unreadCount}
                                </span>
                              ) : null}
                            </div>
                          </div>
                          <p className="truncate text-xs text-[#667781] dark:text-[#8696A0]">
                            {room.type === "group" ? "Group" : "Direct"} chat{room.archivedAt ? " · Archived" : ""}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {archivedRooms.length > 0 ? (
                  <div className="border-t border-[#E9EDEF] dark:border-[#222D34] bg-[#F0F2F5]/30 dark:bg-[#202C33]/30 p-3">
                    <button
                      type="button"
                      className="mb-2 flex w-full items-center justify-between text-left text-xs font-semibold uppercase tracking-wide text-[#00A884]"
                      onClick={() => setArchivedOpen((v) => !v)}
                    >
                      <span>Archived ({archivedRooms.length})</span>
                      <ChevronRight className={`h-3.5 w-3.5 transition ${archivedOpen ? "rotate-90" : ""}`} />
                    </button>
                    {archivedOpen ? (
                      <div className="space-y-1">
                        {archivedRooms.map((room) => {
                          const role = room.viewerMembership?.role;
                          const canUnarchive = role === "owner" || role === "admin";
                          return (
                            <div key={`archived-${room.id}`} className="rounded-md border border-[#E9EDEF] dark:border-[#2A3942] bg-white dark:bg-[#111B21] p-2">
                              <button
                                type="button"
                                onClick={() => setActiveRoomCode(room.code)}
                                className="w-full text-left"
                              >
                                <p className="truncate text-sm font-medium text-[#111B21] dark:text-[#E9EDEF]">{room.name}</p>
                                <p className="text-[11px] text-[#667781] dark:text-[#8696A0]">Read-only archived chat</p>
                              </button>
                              <div className="mt-2 flex items-center gap-1">
                                {canUnarchive ? (
                                  <Button size="sm" variant="outline" onClick={() => void toggleArchiveRoom(false, room.code)} className="border-[#00A884] text-[#00A884] hover:bg-[#00A884]/10">
                                    Unarchive
                                  </Button>
                                ) : null}
                                <Button size="sm" variant="ghost" onClick={() => void deleteChatForMe(room.code)} className="text-[#EF4444] hover:bg-[#EF4444]/10">
                                  <Trash2 className="mr-1 h-3.5 w-3.5" /> Delete For Me
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </>
          )}
        </ChatPanel>

        <ChatPanel className="flex min-h-0 flex-col whatsapp-panel bg-[#EFEAE2] dark:bg-[#0B141A]">
          {navSection === "invite" ? (
            <InviteFriendsPanel
              onBackToChats={() => setNavSection("chats")}
              onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
            />
          ) : (
            <>
          <div className="sticky top-0 z-10 border-b border-[#E9EDEF] dark:border-[#222D34] bg-[#F0F2F5] dark:bg-[#202C33] px-2 py-2 sm:px-3 whatsapp-header">
            <div className="flex items-center justify-between gap-1.5 sm:gap-2">
              <div className="flex min-w-0 flex-1 items-center gap-1 sm:gap-2">
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() => router.push("/dashboard")}
                  title="Back to Dashboard"
                  aria-label="Back to Dashboard"
                  className="lg:hidden h-8 w-8 shrink-0 rounded-full text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <ArrowLeft className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="lg:hidden h-8 w-8 shrink-0 rounded-full text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10"
                  onClick={() => setMobileSidebarOpen(true)}
                  aria-label="Open conversations"
                  title="Open conversations"
                >
                  <PanelLeft className="h-4 w-4" />
                </Button>
                <button
                  type="button"
                  onClick={() => {
                    if (activeRoom) setInfoPanelCollapsed((v) => !v);
                  }}
                  className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5 text-left"
                >
                  <div className="relative shrink-0">
                    <div className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center overflow-hidden rounded-full bg-[#00A884]/15 text-xs font-semibold text-[#00A884]">
                      {activeRoom && roomAvatarImage(activeRoom, selfUserId) ? (
                        <img src={roomAvatarImage(activeRoom, selfUserId) || ""} alt={activeRoom.name} className="h-full w-full object-cover" />
                      ) : (
                        (activeRoom?.name || "AC").slice(0, 2).toUpperCase()
                      )}
                    </div>
                    {activeRoom ? <OnlineDot /> : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
                      <p className="truncate text-sm sm:text-[15px] font-semibold text-[#111B21] dark:text-[#E9EDEF]">
                        {activeRoom?.name || "AI Connect"}
                      </p>
                      {activeRoom?.e2eeEnabled ? (
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[#00A884]/15 px-1.5 py-0.5 text-[10px] font-medium text-[#00A884]" title="End-to-End Encrypted">
                          <Lock className="h-2.5 w-2.5" />
                          <span className="hidden sm:inline">E2EE</span>
                        </span>
                      ) : null}
                    </div>
                    <p className="truncate text-[11px] sm:text-xs text-[#667781] dark:text-[#8696A0]">
                      {activeRoomTypingUsers.length > 0
                        ? `${activeRoomTypingUsers.join(", ")} typing...`
                        : activeRoomSubtitle}
                    </p>
                  </div>
                </button>
              </div>
              <div className="flex shrink-0 flex-nowrap items-center justify-end gap-0.5 sm:gap-1">
                {activeRoom ? (
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() => void toggleRoomE2ee()}
                    title={activeRoom.e2eeEnabled ? "Disable End-to-End Encryption" : "Enable End-to-End Encryption"}
                    aria-label={activeRoom.e2eeEnabled ? "Disable E2EE" : "Enable E2EE"}
                    className={`hidden sm:inline-flex h-8 w-8 rounded-full ${activeRoom.e2eeEnabled ? "bg-[#00A884]/15 text-[#00A884]" : "text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10"}`}
                  >
                    {activeRoom.e2eeEnabled ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
                  </Button>
                ) : null}
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() => setCallSelectorOpen(true)}
                  title="Start Audio or Video Call"
                  aria-label="Start Call"
                  className="h-8 w-8 rounded-full text-[#00A884] hover:bg-[#00A884]/10"
                >
                  <Phone className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() => {
                    setMessageSearchOpen((prev) => {
                      const next = !prev;
                      if (next) {
                        requestAnimationFrame(() => searchInputRef.current?.focus());
                      } else {
                        setSearch("");
                      }
                      return next;
                    });
                  }}
                  title="Search messages (Ctrl+K)"
                  aria-label="Search messages"
                  className={`hidden sm:inline-flex h-8 w-8 rounded-full ${messageSearchOpen || search.trim() ? "bg-[#00A884]/15 text-[#00A884]" : "text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10"}`}
                >
                  <Search className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() => setInfoPanelCollapsed((v) => !v)}
                  title={infoPanelCollapsed ? "Contact & Room Info" : "Close Info"}
                  aria-label={infoPanelCollapsed ? "Show Info" : "Hide Info"}
                  className={`hidden sm:inline-flex h-8 w-8 rounded-full ${!infoPanelCollapsed ? "bg-[#00A884]/15 text-[#00A884]" : "text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10"}`}
                >
                  <Info className="h-4 w-4" />
                </Button>
                {activeRoom ? (
                  <div className="relative">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={() => setMenuOpenForRoomCode((p) => (p === activeRoom.code ? null : activeRoom.code))}
                      aria-label="Room menu"
                      className="h-8 w-8 rounded-full text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                    {menuOpenForRoomCode === activeRoom.code ? (
                      <div className="absolute right-0 z-20 mt-1 w-56 rounded-md border border-[#E9EDEF] dark:border-[#2A3942] bg-white dark:bg-[#1F2C33] p-1 shadow-lg">
                        <button
                          type="button"
                          className="sm:hidden flex w-full items-center gap-2 rounded px-2 py-1 text-sm text-[#111B21] dark:text-[#E9EDEF] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]"
                          onClick={() => {
                            setMessageSearchOpen((prev) => {
                              const next = !prev;
                              if (next) {
                                requestAnimationFrame(() => searchInputRef.current?.focus());
                              } else {
                                setSearch("");
                              }
                              return next;
                            });
                            setMenuOpenForRoomCode(null);
                          }}
                        >
                          <Search className="h-4 w-4" /> {messageSearchOpen ? "Close Search" : "Search Messages"}
                        </button>
                        <button
                          type="button"
                          className="sm:hidden flex w-full items-center gap-2 rounded px-2 py-1 text-sm text-[#111B21] dark:text-[#E9EDEF] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]"
                          onClick={() => {
                            setInfoPanelCollapsed((v) => !v);
                            setMenuOpenForRoomCode(null);
                          }}
                        >
                          <Info className="h-4 w-4" /> {infoPanelCollapsed ? "Contact & Room Info" : "Close Info"}
                        </button>
                        <button
                          type="button"
                          className="sm:hidden flex w-full items-center gap-2 rounded px-2 py-1 text-sm text-[#111B21] dark:text-[#E9EDEF] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]"
                          onClick={() => {
                            void toggleRoomE2ee();
                            setMenuOpenForRoomCode(null);
                          }}
                        >
                          {activeRoom.e2eeEnabled ? <Lock className="h-4 w-4 text-[#00A884]" /> : <Unlock className="h-4 w-4" />}
                          {activeRoom.e2eeEnabled ? "Disable E2EE" : "Enable E2EE"}
                        </button>
                        <button
                          className="flex w-full items-center gap-2 rounded px-2 py-1 text-sm text-[#111B21] dark:text-[#E9EDEF] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]"
                          onClick={() => {
                            setCallSelectorOpen(true);
                            setMenuOpenForRoomCode(null);
                          }}
                        >
                          <Phone className="h-4 w-4 text-[#25D366]" /> Start Call
                        </button>
                        <button
                          className="flex w-full items-center gap-2 rounded px-2 py-1 text-sm text-[#111B21] dark:text-[#E9EDEF] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]"
                          onClick={() => {
                            if (firstUnreadMessageId) scrollToMessageById(firstUnreadMessageId);
                            setMenuOpenForRoomCode(null);
                          }}
                        >
                          <ChevronRight className="h-4 w-4" /> Go to Unread
                        </button>
                        <button
                          className="flex w-full items-center gap-2 rounded px-2 py-1 text-sm text-[#111B21] dark:text-[#E9EDEF] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]"
                          onClick={() => {
                            void markRoomRead();
                            setMenuOpenForRoomCode(null);
                          }}
                        >
                          <CheckCheck className="h-4 w-4 text-[#25D366]" /> Mark Read
                        </button>
                        <button
                          className="flex w-full items-center gap-2 rounded px-2 py-1 text-sm text-[#111B21] dark:text-[#E9EDEF] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]"
                          onClick={() => {
                            setPinnedOnly((v) => !v);
                            setMenuOpenForRoomCode(null);
                          }}
                        >
                          <Pin className="h-4 w-4" /> {pinnedOnly ? "Show All Messages" : "Show Pinned Only"}
                        </button>
                        <button
                          className="flex w-full items-center gap-2 rounded px-2 py-1 text-sm text-[#111B21] dark:text-[#E9EDEF] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]"
                          onClick={() => {
                            setCompactMode((v) => !v);
                            setMenuOpenForRoomCode(null);
                          }}
                        >
                          <Type className="h-4 w-4" /> {compactMode ? "Switch to Cozy" : "Switch to Compact"}
                        </button>
                        <button
                          className="flex w-full items-center gap-2 rounded px-2 py-1 text-sm text-[#111B21] dark:text-[#E9EDEF] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]"
                          onClick={() => {
                            cycleFontScale();
                            setMenuOpenForRoomCode(null);
                          }}
                        >
                          <Type className="h-4 w-4" /> Font Size ({fontScale.toUpperCase()})
                        </button>
                        <button
                          className="flex w-full items-center gap-2 rounded px-2 py-1 text-sm text-[#111B21] dark:text-[#E9EDEF] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]"
                          onClick={() => {
                            exportCurrentChat();
                            setMenuOpenForRoomCode(null);
                          }}
                        >
                          <Download className="h-4 w-4" /> Export Chat
                        </button>
                        <button
                          className="flex w-full items-center gap-2 rounded px-2 py-1 text-sm text-[#111B21] dark:text-[#E9EDEF] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]"
                          onClick={() => {
                            setHelpOpen(true);
                            setMenuOpenForRoomCode(null);
                          }}
                        >
                          <HelpCircle className="h-4 w-4" /> Help & Shortcuts
                        </button>
                        {activeRoom?.type !== "group" ? (
                          <button
                            className="flex w-full items-center gap-2 rounded px-2 py-1 text-sm text-[#111B21] dark:text-[#E9EDEF] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]"
                            onClick={() => {
                              setMenuOpenForRoomCode(null);
                              setProfileSettingsOpen(true);
                            }}
                          >
                            <Settings2 className="h-4 w-4" /> Profile Settings
                          </button>
                        ) : null}
                        {activeRoom?.type === "group" ? (
                          <button
                            className="flex w-full items-center gap-2 rounded px-2 py-1 text-sm text-[#111B21] dark:text-[#E9EDEF] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]"
                            onClick={() => {
                              setMenuOpenForRoomCode(null);
                              void openInviteShareComposer();
                            }}
                          >
                            <UserPlus className="h-4 w-4 text-[#25D366]" /> Share Invite
                          </button>
                        ) : null}
                        {activeRoom?.type === "group" ? (
                          <button
                            className="flex w-full items-center gap-2 rounded px-2 py-1 text-sm text-[#111B21] dark:text-[#E9EDEF] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]"
                            onClick={() => {
                              setMenuOpenForRoomCode(null);
                              setGroupSettingsOpen(true);
                            }}
                          >
                            <Settings2 className="h-4 w-4" /> Group Settings
                          </button>
                        ) : null}
                        <button
                          className="flex w-full items-center gap-2 rounded px-2 py-1 text-sm text-[#111B21] dark:text-[#E9EDEF] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]"
                          onClick={() => {
                            setNotificationSoundOn((v) => !v);
                            setMenuOpenForRoomCode(null);
                          }}
                        >
                          <Bell className="h-4 w-4" /> {notificationSoundOn ? "Mute Alerts" : "Unmute Alerts"}
                        </button>
                        <button
                          className="flex w-full items-center gap-2 rounded px-2 py-1 text-sm text-[#111B21] dark:text-[#E9EDEF] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]"
                          onClick={() => {
                            setPrivacyModeOn((v) => !v);
                            setMenuOpenForRoomCode(null);
                          }}
                        >
                          <Shield className="h-4 w-4" /> {privacyModeOn ? "Disable Privacy" : "Enable Privacy"}
                        </button>
                        {activeRoom?.type === "direct" ? (
                          <button
                            className="flex w-full items-center gap-2 rounded px-2 py-1 text-sm text-[#EF4444] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]"
                            onClick={() => {
                              const c = connections.find((x) => x.directRoom.code === activeRoom.code);
                              if (c) void removeConnection(c.id);
                            }}
                          >
                            <UserX className="h-4 w-4" /> Remove Connection
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
            {notificationsOpen ? (
              <div className="mt-2 rounded-md border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-white/95 dark:bg-[#1F2C33]/95 p-2 shadow-sm">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#667781] dark:text-[#AEBAC1]">Notifications</p>
                  {inAppNotifications.length > 0 ? (
                    <button
                      type="button"
                      className="text-[11px] text-[#667781] dark:text-[#AEBAC1] underline"
                      onClick={() => setInAppNotifications([])}
                    >
                      Clear all
                    </button>
                  ) : null}
                </div>
                <div className="max-h-40 space-y-1 overflow-y-auto">
                  {inAppNotifications.length === 0 ? <p className="text-xs text-[#667781] dark:text-[#AEBAC1]">No notifications</p> : null}
                  {inAppNotifications.map((item) => (
                    <div
                      key={item.id}
                      className={`rounded border px-2 py-1.5 text-xs ${item.level === "error"
                        ? "border-[#EF4444]/30 bg-[#EF4444]/10"
                        : item.level === "success"
                          ? "border-[#25D366]/30 bg-[#25D366]/10"
                          : "border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-[#F0F2F5]/25 dark:bg-[#2A3942]/25"
                        }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-medium text-[#111B21] dark:text-[#E9EDEF]">{item.title}</p>
                          {item.message ? <p className="text-[#667781] dark:text-[#AEBAC1]">{item.message}</p> : null}
                        </div>
                        <button type="button" className="text-[#667781] dark:text-[#AEBAC1]" onClick={() => dismissNotification(item.id)}>
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
            {messageSearchOpen || search.trim() ? (
              <div className="mt-2 flex items-center gap-2 rounded-lg bg-white dark:bg-[#111B21] px-2.5 py-1.5 border border-[#E9EDEF] dark:border-[#2A3942]">
                <Search className="h-4 w-4 shrink-0 text-[#667781] dark:text-[#8696A0]" />
                <Input
                  ref={searchInputRef}
                  className="h-7 border-0 bg-transparent px-1 text-xs text-[#111B21] dark:text-[#E9EDEF] focus-visible:ring-0"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search messages in this chat..."
                />
                {search.trim() ? (
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-[11px] text-[#667781] dark:text-[#8696A0]">
                      {messageMatches.length ? `${messageSearchIndex + 1}/${messageMatches.length}` : "0"}
                    </span>
                    <Button type="button" size="icon" variant="ghost" onClick={() => jumpMatch(-1)} disabled={!messageMatches.length} className="h-6 w-6">
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </Button>
                    <Button type="button" size="icon" variant="ghost" onClick={() => jumpMatch(1)} disabled={!messageMatches.length} className="h-6 w-6">
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ) : null}
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label="Close message search"
                  onClick={() => {
                    setSearch("");
                    setMessageSearchOpen(false);
                  }}
                  className="h-6 w-6 shrink-0 text-[#667781] dark:text-[#8696A0]"
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            ) : null}
            {pinnedMessages.length > 0 ? (
              <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                {pinnedMessages.map((m) => (
                  <button
                    key={`pin-${m.id}`}
                    type="button"
                    onClick={() => scrollToMessageById(m.id)}
                    className="inline-flex max-w-[220px] shrink-0 items-center gap-1 rounded-full border border-[#25D366]/35 bg-[#25D366]/10 px-2 py-1 text-xs hover:bg-[#25D366]/20"
                  >
                    <Pin className="h-3 w-3 text-[#25D366]" />
                    <span className="truncate text-[#111B21] dark:text-[#E9EDEF]">{m.content || "Pinned attachment"}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {!networkOnline ? <div className="border-t border-[#25D366]/30 bg-[#25D366]/10 px-3 py-2 text-xs text-[#25D366]">You are offline. Messages will sync once connection returns.</div> : null}
          {networkOnline && !realtimeConnected ? <div className="border-t border-[#25D366]/30 bg-[#25D366]/10 px-3 py-2 text-xs text-[#25D366]">Realtime disconnected. Reconnecting…</div> : null}
          {error ? (
            <div className="flex items-center justify-between gap-2 border-t border-[#EF4444]/20 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#EF4444]">
              <span>{error}</span>
              <button type="button" onClick={() => setError("")} className="rounded px-1 hover:bg-[#EF4444]/15">Dismiss</button>
            </div>
          ) : null}

          <div
            ref={messageListRef}
            className={`min-h-0 flex-1 overflow-y-auto ${wallpaperPreset === "doodle" ? "chat-doodle-bg" : ""} p-3 ${dropActive ? "bg-[#25D366]/5" : ""}`}
            style={
              wallpaperPreset === "minimal"
                ? undefined
                : wallpaperPreset === "emerald"
                  ? { backgroundImage: "linear-gradient(135deg, rgba(6,78,59,0.22), rgba(15,23,42,0.28))" }
                  : wallpaperPreset === "ocean"
                    ? { backgroundImage: "linear-gradient(135deg, rgba(15,23,42,0.28), rgba(22,78,99,0.28))" }
                    : wallpaperPreset === "sunset"
                      ? { backgroundImage: "linear-gradient(135deg, rgba(59,7,100,0.22), rgba(124,45,18,0.22))" }
                      : wallpaperPreset === "custom"
                        ? customWallpaperImage.trim()
                          ? {
                              backgroundColor: customWallpaperColor,
                              backgroundImage: `url(${JSON.stringify(customWallpaperImage.trim())})`,
                              backgroundSize: "cover",
                              backgroundPosition: "center",
                            }
                          : { backgroundColor: customWallpaperColor }
                        : undefined
            }
            onScroll={(e) => {
              const el = e.currentTarget;
              const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
              shouldStickToBottomRef.current = nearBottom;
              if (nearBottom) setPendingNewCount(0);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDropActive(true);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropActive(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDropActive(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void uploadFileAttachment(file);
            }}
          >
            {dropActive ? (
              <div className="mb-2 rounded-lg border border-dashed border-[#25D366]/50 bg-[#25D366]/10 px-3 py-2 text-xs text-[#25D366]">
                Drop file to upload
              </div>
            ) : null}
            {messagesHasMore ? (
              <div className="mb-3 flex justify-center">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void loadOlderMessages()}
                  disabled={loadingOlderMessages}
                  className="border-[#E9EDEF] dark:border-[#2A3942] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]"
                >
                  {loadingOlderMessages ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin text-[#25D366]" /> : null}
                  {loadingOlderMessages ? "Loading older..." : "Load older messages"}
                </Button>
              </div>
            ) : null}
            {loadingMessages ? <div className="flex items-center text-sm text-[#667781] dark:text-[#AEBAC1]"><Loader2 className="mr-2 h-4 w-4 animate-spin text-[#00A884]" />Loading messages...</div> : null}
            {!loadingMessages && !activeRoom ? (
              <div className="flex h-full min-h-[280px] flex-col items-center justify-center px-6 text-center">
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#00A884]/15 text-[#00A884] shadow-sm">
                  <MessageSquare className="h-8 w-8" />
                </div>
                <h2 className="text-xl font-semibold text-[#111B21] dark:text-[#E9EDEF]">AI Connect Web</h2>
                <p className="mt-1.5 max-w-md text-xs sm:text-sm text-[#667781] dark:text-[#8696A0]">
                  Send and receive messages, share up to 10 GB files, start HD audio/video calls, and post 24-hour status updates.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      if (window.innerWidth < 1024) {
                        setMobileSidebarOpen(true);
                      } else {
                        const el = document.getElementById("whatsapp-sidebar-search");
                        el?.focus();
                      }
                    }}
                    className="rounded-full bg-[#00A884] hover:bg-[#008f6f] text-white px-4"
                  >
                    Start a Chat
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setCreateGroupOpen(true)}
                    className="rounded-full border-[#00A884] text-[#00A884] hover:bg-[#00A884]/10 px-4"
                  >
                    New Group
                  </Button>
                </div>
                <p className="mt-6 inline-flex items-center gap-1.5 text-[11px] text-[#667781] dark:text-[#8696A0]">
                  <Lock className="h-3 w-3 text-[#00A884]" /> End-to-end encryption supported
                </p>
              </div>
            ) : null}
            {!loadingMessages && activeRoom && messages.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#667781] dark:text-[#8696A0]">No messages yet. Say hello!</p>
            ) : null}
            <div className="space-y-3">
              {visibleTimelineItems.map((item) => {
                if (item.kind === "day") {
                  return (
                    <div key={item.key} className="my-2 flex items-center justify-center">
                      <span className="rounded-full border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-[#F0F2F5]/30 dark:bg-[#2A3942]/30 px-3 py-1 text-[11px] text-[#667781] dark:text-[#AEBAC1]">{item.label}</span>
                    </div>
                  );
                }
                if (item.kind === "unread") {
                  return (
                    <div key={item.key} className="my-2 flex items-center gap-2">
                      <div className="h-px flex-1 bg-[#25D366]/40" />
                      <span className="text-[11px] font-medium text-[#25D366]">Unread</span>
                      <div className="h-px flex-1 bg-[#25D366]/40" />
                    </div>
                  );
                }
                const m = item.message;
                const poll = pollMeta(m.metadata);
                const resolvedNoteColor = noteColorFromMetadata(m.metadata);
                const noteColorClass = NOTE_COLORS.find((entry) => entry.id === resolvedNoteColor)?.className || NOTE_COLORS[0].className;
                const own = isOwnMessage(m);
                const replyText = replyPreview(m.replyToId);
                const reactionsAgg = reactionSummary(m.reactions);
                return (
                  <div key={m.id} className={`flex ${own ? "justify-end" : "justify-start"}`}>
                    <article
                      ref={(node) => {
                        messageNodeRefs.current[m.id] = node;
                      }}
                      className={`group inline-flex h-auto w-auto max-w-[88%] sm:max-w-[82%] flex-col items-start rounded-2xl border ${compactMode ? "px-2.5 py-1.5 text-[13px]" : "p-3"} transition ${m.type === "note"
                        ? noteColorClass
                        : own
                          ? "whatsapp-bubble-sent"
                          : "whatsapp-bubble-received"
                        } ${messageMatches[messageSearchIndex] === m.id ? "ring-2 ring-[#25D366]/70" : ""}`}
                      onTouchStart={() => startLongPress(m.id)}
                      onTouchEnd={clearLongPress}
                      onTouchMove={clearLongPress}
                      onTouchCancel={clearLongPress}
                    >
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="h-6 w-6 overflow-hidden rounded-full border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-[#25D366]/15">
                            <UserAvatar
                              user={m.sender}
                              className="h-full w-full object-cover"
                              fallbackClassName="flex h-full w-full items-center justify-center text-[10px] font-semibold text-[#25D366]"
                            />
                          </div>
                          <p className="text-xs font-semibold text-[#111B21] dark:text-[#E9EDEF]">{own ? "You" : userLabel(m.sender)}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          {m.optimistic ? <span className="text-[10px] text-[#25D366]">Sending...</span> : null}
                          {m.failed ? <span className="text-[10px] text-[#EF4444]">Failed</span> : null}
                          <p className="text-[11px] text-[#667781] dark:text-[#AEBAC1]">{new Date(m.createdAt).toLocaleString()}</p>
                        </div>
                      </div>
                      {m.replyToId ? (
                        <div className="mb-2 max-w-full rounded-md border border-[#E9EDEF]/60 dark:border-[#2A3942]/60 bg-[#F0F2F5]/35 dark:bg-[#2A3942]/35 px-2 py-1.5">
                          <div className="mb-0.5 border-l-2 border-[#25D366] pl-2">
                            <p className="text-[11px] font-semibold text-[#25D366]">
                              {messageById.get(m.replyToId)?.sender ? userLabel(messageById.get(m.replyToId)!.sender) : "Reply"}
                            </p>
                            <p className="line-clamp-1 text-[11px] text-[#667781] dark:text-[#AEBAC1]">
                              {messageById.get(m.replyToId)?.content || replyText || "Message"}
                            </p>
                          </div>
                        </div>
                      ) : null}
                      <p className={`${messageTextClass} whitespace-pre-wrap break-words text-[#111B21] dark:text-[#E9EDEF]`}>
                        {translatedByMsgId[m.id] && !translatedByMsgId[m.id].showOriginal && !translatedByMsgId[m.id].loading
                          ? renderMessageContent(translatedByMsgId[m.id].translatedText, search)
                          : renderMessageContent(m.content, search)}
                      </p>
                      {translatedByMsgId[m.id] ? (
                        <div className="mt-1 flex items-center gap-2 text-[11px] text-[#667781] dark:text-[#AEBAC1]">
                          {translatedByMsgId[m.id].loading ? (
                            <span className="inline-flex items-center gap-1"><Loader2 className="h-3 w-3 animate-spin" /> Translating...</span>
                          ) : (
                            <>
                              <span>Translated to {translatedByMsgId[m.id].targetLanguage.toUpperCase()}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setTranslatedByMsgId((prev) => ({
                                    ...prev,
                                    [m.id]: { ...prev[m.id], showOriginal: !prev[m.id]?.showOriginal },
                                  }))
                                }
                                className="underline text-[#25D366]"
                              >
                                {translatedByMsgId[m.id].showOriginal ? "Show translation" : "Show original"}
                              </button>
                            </>
                          )}
                        </div>
                      ) : null}
                      {m.attachment ? (
                        isImageAttachment(m.attachment) ? (
                          <button
                            type="button"
                            onClick={() => setLightboxImage({ src: m.attachment?.downloadUrl || "", alt: m.attachment?.fileName || "image" })}
                            className="mt-2 block overflow-hidden rounded-md border border-[#E9EDEF]/70 dark:border-[#2A3942]/70"
                          >
                            <img src={m.attachment.downloadUrl} alt={m.attachment.fileName} className="max-h-72 w-full object-cover" />
                          </button>
                        ) : isAudioAttachment(m.attachment) ? (
                          <div className="mt-2 rounded-md border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-[#F0F2F5]/25 dark:bg-[#2A3942]/25 p-2">
                            <p className="mb-1 text-xs font-medium text-[#111B21] dark:text-[#E9EDEF]">{m.attachment.fileName}</p>
                            <audio controls className="w-full">
                              <source src={m.attachment.downloadUrl} />
                            </audio>
                          </div>
                        ) : (
                          <a href={m.attachment.downloadUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs underline text-[#25D366]"><FileImage className="h-3.5 w-3.5" /> {m.attachment.fileName}</a>
                        )
                      ) : null}
                      {(() => {
                        const url = firstUrl(m.content);
                        const preview = url ? linkPreviews[url] : null;
                        if (!url || !preview) return null;
                        return (
                          <a
                            href={preview.url}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-2 block rounded-md border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-[#F0F2F5]/20 dark:bg-[#2A3942]/20 p-2 hover:bg-[#F0F2F5]/50 dark:hover:bg-[#2A3942]/50"
                          >
                            <p className="text-xs font-semibold text-[#111B21] dark:text-[#E9EDEF]">{preview.title}</p>
                            {preview.description ? <p className="mt-1 line-clamp-2 text-xs text-[#667781] dark:text-[#AEBAC1]">{preview.description}</p> : null}
                            <p className="mt-1 text-[11px] text-[#667781] dark:text-[#AEBAC1]">{preview.siteName || new URL(preview.url).hostname}</p>
                          </a>
                        );
                      })()}
                      {reactionsAgg.length > 0 ? (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {reactionsAgg.map((r) => (
                            <span key={`${m.id}-${r.emoji}`} className="rounded-full border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-[#F0F2F5]/30 dark:bg-[#2A3942]/30 px-2 py-0.5 text-xs">
                              {r.emoji} {r.count}
                            </span>
                          ))}
                        </div>
                      ) : null}
                      {poll ? (
                        <div className="mt-2 rounded-md border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-[#F0F2F5]/40 dark:bg-[#2A3942]/40 p-2">
                          <p className="mb-1 text-xs font-semibold text-[#111B21] dark:text-[#E9EDEF]">{poll.question}</p>
                          <p className="mb-2 text-[11px] text-[#667781] dark:text-[#AEBAC1]">
                            {(poll.options || []).reduce((sum, option) => sum + (option.voters || []).length, 0)} vote(s)
                          </p>
                          <div className="space-y-1">
                            {(poll.options || []).map((o, idx) => {
                              const totalVotes = Math.max(1, (poll.options || []).reduce((sum, option) => sum + (option.voters || []).length, 0));
                              const optionVotes = (o.voters || []).length;
                              const percent = Math.min(100, Math.round((optionVotes / totalVotes) * 100));
                              const fill = percent >= 60 ? "rgba(34,197,94,0.18)" : percent >= 35 ? "rgba(56,189,248,0.16)" : "rgba(148,163,184,0.14)";
                              return (
                                <button
                                  key={`${m.id}-poll-${o.id || idx}`}
                                  onClick={() => void mutateMessage(m.id, { pollVoteOptionId: o.id })}
                                  className="mx-auto grid min-h-9 w-[96%] grid-cols-[minmax(0,1fr)_2.25rem] items-start gap-2 rounded border border-[#E9EDEF] dark:border-[#2A3942] px-2.5 py-1.5 text-xs hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]"
                                  style={{
                                    backgroundImage: `linear-gradient(90deg, ${fill} ${percent}%, transparent ${percent}%)`,
                                  }}
                                >
                                  <span className="min-w-0 whitespace-normal break-words text-left leading-5 text-[#111B21] dark:text-[#E9EDEF]">{o.text}</span>
                                  <span className="pt-0.5 text-right tabular-nums text-[#667781] dark:text-[#AEBAC1]">{optionVotes}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : null}
                      <div className="mt-2 flex items-center justify-between gap-2 opacity-100 transition md:opacity-0 md:group-hover:opacity-100">
                        <div className="flex items-center gap-1">
                          {m.editedAt ? <span className="text-[11px] text-[#667781] dark:text-[#AEBAC1]">(edited)</span> : null}
                          {messageStatus(m)}
                        </div>
                        <div className="flex items-center gap-1">
                          <div className="relative">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                if (typeof window !== "undefined" && window.innerWidth < 768) {
                                  openMessageActions(m.id);
                                  return;
                                }
                                setMessageMenuOpenId((cur) => (cur === m.id ? null : m.id));
                              }}
                              className="hover:bg-[#F0F2F5]/50 dark:hover:bg-[#2A3942]/50"
                            >
                              <MoreVertical className="h-4 w-4 text-[#667781] dark:text-[#AEBAC1]" />
                            </Button>
                            {messageMenuOpenId === m.id ? (
                              <div
                                className={`absolute z-30 mt-1 w-48 max-w-[min(18rem,calc(100vw-2rem))] rounded-md border border-[#E9EDEF] dark:border-[#2A3942] bg-white dark:bg-[#1F2C33] p-1 shadow-lg ${own ? "right-0 bottom-full mb-1 origin-bottom-right" : "left-0 bottom-full mb-1 origin-bottom-left"
                                  }`}
                              >
                                <div className="mb-1 flex flex-wrap gap-1 px-1 py-1">
                                  {REACTIONS.map((emoji) => (
                                    <button
                                      key={`${m.id}-menu-${emoji}`}
                                      onClick={() =>
                                        void api(`/api/external-chat/messages/${m.id}/reactions`, {
                                          method: "POST",
                                          body: JSON.stringify({ emoji }),
                                        })
                                          .then(() => emit({ type: "reaction" }))
                                          .then(() => loadMessages(activeRoomCode))
                                          .finally(() => setMessageMenuOpenId(null))
                                          .catch((e) => setError(e instanceof Error ? e.message : "Reaction failed"))
                                      }
                                      className="rounded-full border border-[#E9EDEF] dark:border-[#2A3942] px-2 py-0.5 text-xs hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]"
                                    >
                                      {emoji}
                                    </button>
                                  ))}
                                </div>
                                <button className="flex w-full items-center gap-2 rounded px-2 py-1 text-sm text-[#111B21] dark:text-[#E9EDEF] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]" onClick={() => { setReplyToId(m.id); setMessageMenuOpenId(null); }}><Reply className="h-4 w-4" /> Reply</button>
                                <button className="flex w-full items-center gap-2 rounded px-2 py-1 text-sm text-[#111B21] dark:text-[#E9EDEF] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]" onClick={() => { openThread(m); setMessageMenuOpenId(null); }}><ChevronRight className="h-4 w-4" /> Thread</button>
                                <button className="flex w-full items-center gap-2 rounded px-2 py-1 text-sm text-[#111B21] dark:text-[#E9EDEF] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]" onClick={() => { toggleBookmark(m.id); setMessageMenuOpenId(null); }}>{bookmarkedMessageIds.includes(m.id) ? <StarOff className="h-4 w-4 text-[#25D366]" /> : <Star className="h-4 w-4" />} {bookmarkedMessageIds.includes(m.id) ? "Unstar" : "Star"}</button>
                                <button className="flex w-full items-center gap-2 rounded px-2 py-1 text-sm text-[#111B21] dark:text-[#E9EDEF] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]" onClick={() => { void translateMessageById(m); setMessageMenuOpenId(null); }}><Languages className="h-4 w-4 text-[#25D366]" /> Translate ({preferredLanguage.toUpperCase()})</button>
                                <button className="flex w-full items-center gap-2 rounded px-2 py-1 text-sm text-[#111B21] dark:text-[#E9EDEF] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]" onClick={() => { void copyMessageContent(m); setMessageMenuOpenId(null); }}>Copy Message</button>
                                <button className="flex w-full items-center gap-2 rounded px-2 py-1 text-sm text-[#111B21] dark:text-[#E9EDEF] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]" onClick={() => { void mutateMessage(m.id, { pinned: !Boolean(m.pinnedAt) }); setMessageMenuOpenId(null); }}>{m.pinnedAt ? "Unpin" : "Pin"}</button>
                                <button className="flex w-full items-center gap-2 rounded px-2 py-1 text-sm text-[#111B21] dark:text-[#E9EDEF] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]" onClick={() => { const next = window.prompt("Edit message", m.content); if (next !== null) void mutateMessage(m.id, { content: next }); setMessageMenuOpenId(null); }}>Edit</button>
                                <button className="flex w-full items-center gap-2 rounded px-2 py-1 text-sm text-[#EF4444] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]" onClick={() => { void deleteMessage(m.id); setMessageMenuOpenId(null); }}>Delete</button>
                              </div>
                            ) : null}
                          </div>
                          {m.failed ? (
                            <Button size="sm" variant="outline" onClick={() => void retryOptimisticMessage(m.id)} className="border-[#E9EDEF] dark:border-[#2A3942] text-[#111B21] dark:text-[#E9EDEF] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]">Retry</Button>
                          ) : null}
                          <span className="text-[11px] text-[#667781] dark:text-[#AEBAC1]">Seen by {m.seenBy.length}</span>
                          {m.seenBy.length > 0 ? (
                            <div className="ml-1 flex items-center -space-x-1">
                              {m.seenBy.slice(0, 3).map((s) => (
                                <span
                                  key={`${m.id}-seen-${s.userId}`}
                                  className="inline-flex h-5 w-5 items-center justify-center overflow-hidden rounded-full border border-background bg-[#25D366]/20 text-[10px] font-semibold text-[#111B21] dark:text-[#E9EDEF]"
                                  title={userLabel(s.user || { name: null, email: null })}
                                >
                                  <UserAvatar
                                    user={s.user}
                                    className="h-full w-full object-cover"
                                    fallbackClassName="flex h-full w-full items-center justify-center text-[10px] font-semibold"
                                  />
                                </span>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </article>
                  </div>
                );
              })}
            </div>
            {pendingNewCount > 0 ? (
              <div className="pointer-events-none sticky bottom-3 mt-2 flex justify-center">
                <Button type="button" size="sm" className="pointer-events-auto rounded-full shadow-lg bg-[#25D366] hover:bg-[#128C7E] text-white" onClick={scrollToLatest}>
                  {pendingNewCount} new message{pendingNewCount > 1 ? "s" : ""} · jump
                </Button>
              </div>
            ) : null}
            {activeRoomTypingUsers.length > 0 ? (
              <div className="mt-2 flex items-center gap-2 text-xs text-[#667781] dark:text-[#AEBAC1]">
                <span className="inline-flex items-center gap-1">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#25D366] [animation-delay:-0.2s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#25D366] [animation-delay:-0.1s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#25D366]" />
                </span>
                <span>
                  {activeRoomTypingUsers.join(", ")} {activeRoomTypingUsers.length === 1 ? "is" : "are"} typing...
                </span>
              </div>
            ) : null}
          </div>

          {!canSendInActiveRoom && activeRoom ? (
            <div className="border-t border-[#25D366]/30 bg-[#25D366]/10 px-3 py-2 text-xs text-[#25D366]">
              {isFormerMemberInActiveRoom
                ? "You can view previous messages, but cannot send or receive new messages in this group."
                : activeRoom.archivedAt
                  ? "This conversation is archived and currently read-only."
                  : "This conversation is read-only for your account."}
            </div>
          ) : null}
          {multipartProgress?.active ? (
            <div className="border-t border-[#25D366]/30 bg-[#25D366]/10 px-3 py-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <span className="truncate font-medium text-[#111B21] dark:text-[#E9EDEF]">
                  Uploading {multipartProgress.fileName} ({multipartProgress.completedParts}/{multipartProgress.totalParts} parts · {formatBytes(multipartProgress.uploadedBytes)} / {formatBytes(multipartProgress.fileSize)})
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-6 px-2 text-[11px]"
                    onClick={() => {
                      const nextPaused = !multipartPauseRef.current;
                      multipartPauseRef.current = nextPaused;
                      setMultipartProgress((cur) => (cur ? { ...cur, paused: nextPaused } : cur));
                    }}
                  >
                    {multipartProgress.paused ? <><Play className="h-3 w-3 mr-1" /> Resume</> : <><Pause className="h-3 w-3 mr-1" /> Pause</>}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-6 px-2 text-[11px] text-red-500"
                    onClick={() => void abortMultipartUpload()}
                  >
                    <XCircle className="h-3 w-3 mr-1" /> Cancel
                  </Button>
                </div>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/15 dark:bg-white/15">
                <div
                  className="h-full bg-[#25D366] transition-all"
                  style={{ width: `${Math.min(100, Math.round((multipartProgress.completedParts / Math.max(1, multipartProgress.totalParts)) * 100))}%` }}
                />
              </div>
            </div>
          ) : null}
          <form ref={composerFormRef} onSubmit={sendMessage} className="whatsapp-composer border-t border-[#E9EDEF] dark:border-[#222D34] bg-[#F0F2F5] dark:bg-[#202C33] px-2 py-2 sm:px-3">
            {undoSend ? (
              <div className="mb-1.5 flex items-center justify-between rounded-md border border-[#25D366]/30 bg-[#25D366]/10 px-2 py-1 text-xs">
                <span className="text-[#111B21] dark:text-[#E9EDEF]">Message sent. Undo?</span>
                <Button type="button" size="sm" variant="outline" onClick={undoLastSend} className="h-6 border-[#25D366] text-[#25D366] hover:bg-[#25D366]/10">Undo</Button>
              </div>
            ) : null}
            {replying ? (
              <div className="mb-1.5 flex items-start justify-between gap-2 rounded-md border border-[#25D366]/25 bg-[#25D366]/8 px-2 py-1">
                <div className="flex min-w-0 flex-1 items-start gap-2">
                  <span className="mt-0.5 h-6 w-1 rounded bg-[#25D366]" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#25D366]">{userLabel(replying.sender)}</p>
                    <p className="truncate text-[11px] text-[#667781] dark:text-[#AEBAC1]">{replying.content.slice(0, 90)}</p>
                  </div>
                </div>
                <button type="button" onClick={() => setReplyToId(null)} className="text-xs underline text-[#25D366]">Cancel</button>
              </div>
            ) : null}
            {attachment ? (
              <div className="mb-1.5 rounded-md border border-[#E9EDEF] dark:border-[#2A3942] px-2 py-1 text-xs text-[#111B21] dark:text-[#E9EDEF]">Attached: {attachment.fileName}<button type="button" onClick={() => setAttachment(null)} className="ml-2 underline text-[#25D366]">Remove</button></div>
            ) : null}
            {messageType === "poll" ? (
              <div className="mb-1.5 space-y-1.5 rounded-md border border-[#E9EDEF] dark:border-[#2A3942] bg-[#F0F2F5]/30 dark:bg-[#2A3942]/30 p-2">
                <div className="flex items-center gap-2 text-xs font-medium text-[#111B21] dark:text-[#E9EDEF]"><Vote className="h-4 w-4 text-[#25D366]" />Poll builder</div>
                <Input value={pollQuestion} onChange={(e) => setPollQuestion(e.target.value)} placeholder="Poll question" className="bg-white dark:bg-[#1F2C33] border-[#E9EDEF] dark:border-[#2A3942] text-[#111B21] dark:text-[#E9EDEF]" />
                {pollOptions.map((opt, i) => (
                  <Input key={`opt-${i}`} value={opt} onChange={(e) => setPollOptions((p) => p.map((x, idx) => (idx === i ? e.target.value : x)))} placeholder={`Option ${i + 1}`} className="bg-white dark:bg-[#1F2C33] border-[#E9EDEF] dark:border-[#2A3942] text-[#111B21] dark:text-[#E9EDEF]" />
                ))}
                <Button type="button" size="sm" variant="outline" onClick={() => setPollOptions((p) => [...p, ""])} disabled={!canSendInActiveRoom} className="border-[#E9EDEF] dark:border-[#2A3942] text-[#111B21] dark:text-[#E9EDEF] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]">Add option</Button>
              </div>
            ) : null}
            {messageType === "note" ? (
              <div className="mb-1.5 rounded-md border border-[#E9EDEF] dark:border-[#2A3942] bg-[#F0F2F5]/30 dark:bg-[#2A3942]/30 p-2">
                <p className="mb-2 text-xs font-semibold text-[#111B21] dark:text-[#E9EDEF]">Note Bubble Color</p>
                <div className="flex flex-wrap gap-2">
                  {NOTE_COLORS.map((entry) => (
                    <button
                      key={`note-color-${entry.id}`}
                      type="button"
                      onClick={() => setNoteColor(entry.id)}
                      className={`rounded-full border px-2.5 py-1 text-xs ${entry.className} ${noteColor === entry.id ? "ring-2 ring-[#25D366]/60" : ""}`}
                      disabled={!canSendInActiveRoom}
                    >
                      {entry.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            {emojiTrayOpen ? (
              <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-[#E9EDEF] dark:border-[#2A3942] bg-white dark:bg-[#2A3942] px-2.5 py-1.5 shadow-sm">
                <div className="flex flex-wrap items-center gap-1">
                  {["👍", "❤️", "😂", "🔥", "🙏", "🎉", "😍", "👏"].map((emoji) => (
                    <button
                      key={`quick-${emoji}`}
                      type="button"
                      onClick={() => setText((prev) => `${prev}${prev ? " " : ""}${emoji}`)}
                      disabled={!canSendInActiveRoom}
                      className="rounded-full px-2 py-0.5 text-sm hover:bg-[#F0F2F5] dark:hover:bg-[#202C33] transition-colors"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
                <span className="hidden text-[10px] text-[#667781] dark:text-[#8696A0] sm:inline">
                  {activeRoomCode && draftByRoom[activeRoomCode] ? "Draft saved" : "Slash cmds: /poll /note /text /call"}
                </span>
              </div>
            ) : null}
            <div className="flex flex-wrap items-end gap-1.5 sm:flex-nowrap">
              <div className="order-2 flex w-full items-center gap-1 pt-0.5 sm:order-1 sm:w-auto sm:pt-0">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={`h-8 w-8 sm:h-9 sm:w-9 shrink-0 rounded-full ${emojiTrayOpen ? "bg-[#00A884]/15 text-[#00A884]" : "text-[#54656F] dark:text-[#8696A0] hover:bg-black/5 dark:hover:bg-white/10"}`}
                  onClick={() => setEmojiTrayOpen((v) => !v)}
                  disabled={!canSendInActiveRoom}
                  title="Emojis & commands"
                  aria-label="Toggle emoji picker"
                >
                  <Smile className="h-4 w-4 sm:h-5 sm:w-5" />
                </Button>
                <input ref={fileInputRef} type="file" className="hidden" onChange={onFile} />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 sm:h-9 sm:w-9 shrink-0 rounded-full text-[#54656F] dark:text-[#8696A0] hover:bg-black/5 dark:hover:bg-white/10"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading || !canSendInActiveRoom}
                  title="Attach file (up to 10 GB)"
                  aria-label="Attach file"
                >
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin text-[#00A884]" /> : <Paperclip className="h-4 w-4 sm:h-5 sm:w-5" />}
                </Button>
                <select
                  value={messageType}
                  onChange={(e) => setMessageType(e.target.value as "text" | "note" | "poll")}
                  aria-label="Message type"
                  className="h-8 sm:h-9 w-[66px] shrink-0 rounded-full border-0 bg-white dark:bg-[#2A3942] px-2 text-xs font-medium text-[#111B21] dark:text-[#E9EDEF]"
                >
                  <option value="text">Text</option>
                  <option value="note">Note</option>
                  <option value="poll">Poll</option>
                </select>
              </div>
              <div className="order-1 flex w-full min-w-0 items-end gap-1.5 sm:order-2 sm:w-auto sm:flex-1">
                <div className="relative min-w-0 flex-1">
                  <Textarea
                    ref={textareaRef}
                    value={text}
                    onChange={(e) => onTextChange(e.target.value)}
                    onKeyDown={onTextKeyDown}
                    className="min-h-[40px] max-h-32 resize-none rounded-xl border-0 bg-white dark:bg-[#2A3942] px-3 py-2 text-sm text-[#111B21] dark:text-[#E9EDEF] placeholder:text-[#667781] dark:placeholder:text-[#8696A0] focus-visible:ring-1 focus-visible:ring-[#00A884]"
                    placeholder="Type a message"
                    disabled={!canSendInActiveRoom}
                  />
                  {mentionOpen ? (
                    <div className="absolute bottom-[calc(100%+6px)] left-0 right-0 z-20 max-h-44 overflow-y-auto rounded-md border border-[#E9EDEF] dark:border-[#2A3942] bg-white dark:bg-[#1F2C33] p-1 shadow-lg">
                      {mentionLoading ? <p className="px-2 py-1 text-xs text-[#667781] dark:text-[#AEBAC1]">Searching...</p> : null}
                      {!mentionLoading && mentionResults.length === 0 ? <p className="px-2 py-1 text-xs text-[#667781] dark:text-[#AEBAC1]">No matches</p> : null}
                      {mentionResults.map((u, i) => (
                        <button
                          key={`mention-${u.id}`}
                          type="button"
                          onClick={() => pickMention(u)}
                          onMouseEnter={() => setMentionIndex(i)}
                          className={`flex w-full items-center justify-between rounded px-2 py-1 text-left ${mentionIndex === i ? "bg-[#F0F2F5] dark:bg-[#2A3942]" : "hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]"}`}
                        >
                          <span className="text-xs font-medium text-[#111B21] dark:text-[#E9EDEF]">{userLabel(u)}</span>
                          <span className="text-[11px] text-[#667781] dark:text-[#AEBAC1]">@{mentionToken(u)}</span>
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
                <Button
                  type="button"
                  variant={recording ? "destructive" : "ghost"}
                  size="icon"
                  className={`h-8 w-8 sm:h-9 sm:w-9 shrink-0 rounded-full transition ${recording ? "animate-pulse" : "text-[#54656F] dark:text-[#8696A0] hover:bg-black/5 dark:hover:bg-white/10"}`}
                  onClick={() => void toggleRecording()}
                  disabled={!canSendInActiveRoom}
                  title="Voice note"
                  aria-label="Voice note"
                >
                  <Mic className="h-4 w-4 sm:h-5 sm:w-5" />
                </Button>
                <Button
                  type="submit"
                  size="icon"
                  disabled={sending || uploading || !activeRoomCode || !canSendInActiveRoom}
                  aria-label="Send message"
                  className="h-8 w-8 sm:h-9 sm:w-9 shrink-0 rounded-full transition-transform duration-150 active:scale-95 bg-[#00A884] hover:bg-[#008f6f] text-white"
                >
                  {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </Button>
              </div>
            </div>
            {recording ? (
              <div className="mt-1.5 flex items-center justify-between rounded-md border border-[#EF4444]/35 bg-[#EF4444]/10 px-2 py-1">
                <div className="flex items-center gap-1.5">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <span
                      key={`wave-${i}`}
                      className="block w-1 rounded bg-[#EF4444] animate-pulse"
                      style={{ height: `${8 + (i % 3) * 4}px`, animationDelay: `${i * 0.12}s` }}
                    />
                  ))}
                  <span className="text-xs text-[#EF4444]">Recording {formatDuration(recordingMs)}</span>
                </div>
                <Button type="button" size="sm" variant="outline" onClick={() => mediaRecorderRef.current?.stop()} className="h-6 border-[#E9EDEF] dark:border-[#2A3942] text-[#111B21] dark:text-[#E9EDEF] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]">
                  Stop
                </Button>
              </div>
            ) : null}
          </form>
            </>
          )}
        </ChatPanel>

        <ChatPanel className={`${infoPanelCollapsed || navSection === "invite" ? "hidden" : "fixed inset-y-0 right-0 z-40 flex w-[88vw] max-w-sm shadow-2xl lg:static lg:z-auto lg:w-auto lg:max-w-none lg:shadow-none"} min-h-0 flex-col p-3 whatsapp-panel bg-white dark:bg-[#111B21] border-l border-[#E9EDEF] dark:border-[#222D34]`}>
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#E9EDEF] dark:border-[#222D34] pb-2.5">
            <div>
              <p className="text-sm font-semibold text-[#111B21] dark:text-[#E9EDEF]">Contact &amp; Room Info</p>
              <p className="text-xs text-[#667781] dark:text-[#8696A0]">Members, media and pinned context</p>
            </div>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={() => setInfoPanelCollapsed(true)}
              aria-label="Close info panel"
              className="h-8 w-8 rounded-full text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          <div className="mb-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#667781] dark:text-[#AEBAC1]">Members</p>
            <div className="space-y-2">
              {!activeRoom?.members?.length ? <p className="text-xs text-[#667781] dark:text-[#AEBAC1]">No room members loaded yet</p> : null}
              {activeRoom?.members?.map((member) => {
                const user = member.user;
                const label = user.id === selfUserId ? "You" : userLabel(user);
                const canManageThisMember = canManageMembers && user.id !== selfUserId;
                const canTransferToMember = isOwnerInActiveRoom && member.role !== "owner" && user.id !== selfUserId;
                return (
                  <div key={`${activeRoom?.id}-${member.userId}`} className="flex items-center justify-between rounded-md border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-[#F0F2F5]/25 dark:bg-[#2A3942]/25 px-2 py-1.5">
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 items-center justify-center overflow-hidden rounded-full bg-[#25D366]/15 text-[10px] font-semibold text-[#25D366]">
                        <UserAvatar
                          user={user}
                          className="h-full w-full object-cover"
                          fallbackClassName="flex h-full w-full items-center justify-center text-[10px] font-semibold text-[#25D366]"
                        />
                      </div>
                      <span className="text-xs text-[#111B21] dark:text-[#E9EDEF]">{label}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="rounded-full bg-[#25D366]/15 px-2 py-0.5 text-[10px] text-[#25D366]">{member.role}</span>
                      {canManageThisMember ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void removeGroupMember(user.id)}
                          title="Remove member"
                          className="hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]"
                        >
                          <UserX className="h-3.5 w-3.5 text-[#EF4444]" />
                        </Button>
                      ) : null}
                      {canManageThisMember && member.role !== "owner" ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void changeGroupMemberRole(user.id, member.role === "admin" ? "member" : "admin")}
                          title={member.role === "admin" ? "Deassign admin" : "Assign admin"}
                          className="hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]"
                        >
                          <Shield className="h-3.5 w-3.5 text-[#25D366]" />
                        </Button>
                      ) : null}
                      {canTransferToMember ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void transferGroupOwnership(user.id)}
                          title="Transfer ownership"
                          className="hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]"
                        >
                          <Star className="h-3.5 w-3.5 text-[#25D366]" />
                        </Button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {activeRoom?.type === "direct" ? (
            <div className="mb-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#667781] dark:text-[#AEBAC1]">Shared Groups</p>
              <div className="space-y-2">
                {mutualGroups.length === 0 ? <p className="text-xs text-[#667781] dark:text-[#AEBAC1]">No shared groups yet</p> : null}
                {mutualGroups.map((room) => (
                  <button
                    key={`mutual-${room.id}`}
                    type="button"
                    onClick={() => setActiveRoomCode(room.code)}
                    className="w-full rounded-md border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-[#F0F2F5]/20 dark:bg-[#2A3942]/20 px-2 py-1.5 text-left hover:bg-[#F0F2F5]/60 dark:hover:bg-[#2A3942]/60"
                  >
                    <p className="truncate text-xs font-medium text-[#111B21] dark:text-[#E9EDEF]">{room.name}</p>
                    <p className="text-[10px] text-[#667781] dark:text-[#AEBAC1]">{room.members?.length || 0} members</p>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="mb-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#667781] dark:text-[#AEBAC1]">Mentions</p>
            <div className="space-y-2">
              {mentionNotifications.length === 0 ? <p className="text-xs text-[#667781] dark:text-[#AEBAC1]">No recent mentions</p> : null}
              {mentionNotifications.map((m) => (
                <button
                  key={`mention-note-${m.id}`}
                  type="button"
                  onClick={() => scrollToMessageById(m.id)}
                  className="w-full rounded-md border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-[#F0F2F5]/20 dark:bg-[#2A3942]/20 px-2 py-1.5 text-left hover:bg-[#F0F2F5]/60 dark:hover:bg-[#2A3942]/60"
                >
                  <p className="text-[11px] font-medium text-[#111B21] dark:text-[#E9EDEF]">{userLabel(m.sender)}</p>
                  <p className="line-clamp-2 text-xs text-[#667781] dark:text-[#AEBAC1]">{m.content}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="mb-4 rounded-lg border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-[#F0F2F5]/30 dark:bg-[#2A3942]/30 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className={`h-4 w-4 ${activeRoom?.e2eeEnabled ? "text-emerald-500" : "text-[#667781]"}`} />
                <span className="text-xs font-semibold text-[#111B21] dark:text-[#E9EDEF]">
                  {activeRoom?.e2eeEnabled ? "E2EE Enabled" : "Standard Encryption"}
                </span>
              </div>
              {activeRoom ? (
                <button
                  type="button"
                  onClick={() => void toggleRoomE2ee()}
                  className="text-[11px] font-medium text-[#25D366] hover:underline"
                >
                  {activeRoom.e2eeEnabled ? "Disable" : "Enable"}
                </button>
              ) : null}
            </div>
            {e2eeFingerprint ? (
              <p className="mt-1.5 font-mono text-[10px] text-[#667781] dark:text-[#AEBAC1] break-all">
                Key Fingerprint: {e2eeFingerprint}
              </p>
            ) : null}
          </div>

          <div className="mb-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#667781] dark:text-[#AEBAC1]">Starred Messages</p>
            <div className="space-y-2">
              {serverStarred.length === 0 && bookmarkedMessages.length === 0 ? <p className="text-xs text-[#667781] dark:text-[#AEBAC1]">No starred messages yet</p> : null}
              {serverStarred.length > 0
                ? serverStarred.slice(0, 6).map((item) => (
                  <button
                    key={`starred-srv-${item.id}`}
                    type="button"
                    onClick={() => {
                      if (item.roomCode !== activeRoomCode) setActiveRoomCode(item.roomCode);
                      setTimeout(() => scrollToMessageById(item.id), 250);
                    }}
                    className="w-full rounded-md border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-[#F0F2F5]/20 dark:bg-[#2A3942]/20 px-2 py-1.5 text-left hover:bg-[#F0F2F5]/60 dark:hover:bg-[#2A3942]/60"
                  >
                    <p className="text-[10px] font-semibold text-[#25D366]">{item.roomName}</p>
                    <p className="line-clamp-2 text-xs text-[#111B21] dark:text-[#E9EDEF]">{item.content || item.attachment?.fileName || "Attachment"}</p>
                    <p className="mt-1 text-[10px] text-[#667781] dark:text-[#AEBAC1]">{new Date(item.createdAt).toLocaleString()}</p>
                  </button>
                ))
                : bookmarkedMessages.slice(-6).map((m) => (
                  <button
                    key={`starred-${m.id}`}
                    type="button"
                    onClick={() => scrollToMessageById(m.id)}
                    className="w-full rounded-md border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-[#F0F2F5]/20 dark:bg-[#2A3942]/20 px-2 py-1.5 text-left hover:bg-[#F0F2F5]/60 dark:hover:bg-[#2A3942]/60"
                  >
                    <p className="line-clamp-2 text-xs text-[#111B21] dark:text-[#E9EDEF]">{m.content || "Attachment"}</p>
                    <p className="mt-1 text-[10px] text-[#667781] dark:text-[#AEBAC1]">{new Date(m.createdAt).toLocaleString()}</p>
                  </button>
                ))}
            </div>
          </div>

          <div className="mb-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#667781] dark:text-[#AEBAC1]">Shared Media</p>
            <div className="grid grid-cols-3 gap-2">
              {sharedMedia.length === 0 ? <p className="col-span-3 text-xs text-[#667781] dark:text-[#AEBAC1]">No media shared yet</p> : null}
              {sharedMedia.map((m) => (
                <a
                  key={m.id}
                  href={m.attachment?.downloadUrl || "#"}
                  download={m.attachment?.fileName || `media-${m.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="aspect-square rounded-md border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-[#F0F2F5]/30 dark:bg-[#2A3942]/30 p-2 hover:bg-[#F0F2F5]/50 dark:hover:bg-[#2A3942]/50"
                >
                  <FileImage className="h-4 w-4 text-[#25D366]" />
                  <p className="mt-1 line-clamp-2 text-[10px] text-[#667781] dark:text-[#AEBAC1]">{m.attachment?.fileName}</p>
                </a>
              ))}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#667781] dark:text-[#AEBAC1]">Pinned Messages</p>
            <div className="space-y-2">
              {pinnedMessages.length === 0 ? <p className="text-xs text-[#667781] dark:text-[#AEBAC1]">No pinned messages.</p> : null}
              {pinnedMessages.map((m) => (
                <button key={m.id} onClick={() => openThread(m)} className="w-full rounded-md border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-[#F0F2F5]/25 dark:bg-[#2A3942]/25 px-2 py-1.5 text-left hover:bg-[#F0F2F5]/60 dark:hover:bg-[#2A3942]/60">
                  <p className="line-clamp-2 text-xs text-[#111B21] dark:text-[#E9EDEF]">{m.content}</p>
                  <p className="mt-1 text-[10px] text-[#667781] dark:text-[#AEBAC1]">{new Date(m.createdAt).toLocaleString()}</p>
                </button>
              ))}
            </div>
          </div>
        </ChatPanel>

        {/* All modal dialogs remain exactly the same but with updated color classes */}
        {/* Profile Settings Modal */}
        <div className={`fixed inset-0 z-[55] transition ${profileSettingsOpen ? "pointer-events-auto" : "pointer-events-none"}`}>
          <button
            type="button"
            aria-label="Close profile settings"
            onClick={() => setProfileSettingsOpen(false)}
            className={`absolute inset-0 bg-black/35 transition-opacity ${profileSettingsOpen ? "opacity-100" : "opacity-0"}`}
          />
          <aside className={`absolute left-0 top-0 h-full w-full max-w-sm overflow-y-auto border-r border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-white/95 dark:bg-[#1F2C33]/95 p-4 backdrop-blur-xl transition-transform duration-300 ${profileSettingsOpen ? "translate-x-0" : "-translate-x-full"}`}>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-[#111B21] dark:text-[#E9EDEF]">Profile & Settings</p>
                <p className="text-xs text-[#667781] dark:text-[#AEBAC1]">Wallpaper, encryption, translation & alerts</p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setProfileSettingsOpen(false)} className="hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]"><X className="h-4 w-4 text-[#667781] dark:text-[#AEBAC1]" /></Button>
            </div>

            <div className="space-y-3 pb-6">
              <div className="rounded-lg border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-[#F0F2F5]/25 dark:bg-[#2A3942]/25 p-3">
                <p className="text-xs font-semibold text-[#111B21] dark:text-[#E9EDEF]">Profile Photo</p>
                <div className="mt-2 flex items-center gap-3">
                  <div className="h-16 w-16 overflow-hidden rounded-full border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-[#25D366]/15">
                    <UserAvatar
                      user={selfUser || { id: "self", clerkId: "self", name: "You", email: null, imageUrl: profileImageUrl }}
                      className="h-full w-full object-cover"
                      fallbackClassName="flex h-full w-full items-center justify-center text-sm font-semibold text-[#25D366]"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input ref={profileImageInputRef} type="file" accept="image/*" className="hidden" onChange={onProfileImageChange} />
                    <Button size="sm" variant="outline" onClick={() => profileImageInputRef.current?.click()} disabled={savingProfile} className="border-[#25D366] text-[#25D366] hover:bg-[#25D366]/10">
                      <Upload className="mr-1 h-4 w-4" /> Change
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={savingProfile}
                      onClick={async () => {
                        try {
                          setSavingProfile(true);
                          const data = await api<{ user: UserRow }>("/api/external-chat/profile", {
                            method: "PATCH",
                            body: JSON.stringify({ imageDataUrl: null }),
                          });
                          setSelfUser(data.user);
                          setProfileImageUrl((prev) => {
                            if (prev?.startsWith("blob:")) URL.revokeObjectURL(prev);
                            return data.user.imageUrl || null;
                          });
                          await loadConnections();
                          await loadRooms({ silent: true });
                          if (activeRoomCode) await loadMessages(activeRoomCode, { silent: true });
                        } catch (err) {
                          handleApiError(err, "Failed to update profile");
                        } finally {
                          setSavingProfile(false);
                          if (profileImageInputRef.current) profileImageInputRef.current.value = "";
                        }
                      }}
                      className="text-[#EF4444] hover:bg-[#EF4444]/10"
                    >
                      {savingProfile ? "Saving..." : "Remove"}
                    </Button>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-[#F0F2F5]/25 dark:bg-[#2A3942]/25 p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#111B21] dark:text-[#E9EDEF] inline-flex items-center gap-1.5">
                    <Palette className="h-3.5 w-3.5 text-[#25D366]" /> Chat Wallpaper &amp; UI
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !compactMode;
                      setCompactMode(next);
                      void persistProfilePreferences({ compactMode: next });
                    }}
                    className="text-[11px] font-medium text-[#25D366] hover:underline"
                  >
                    {compactMode ? "Compact: On" : "Compact: Off"}
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {WALLPAPER_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setWallpaperPreset(preset.id);
                        void persistProfilePreferences({ wallpaperPreset: preset.id });
                      }}
                      className={`rounded-md border p-1.5 text-left transition ${
                        wallpaperPreset === preset.id
                          ? "border-[#25D366] ring-1 ring-[#25D366]/60 bg-[#25D366]/10"
                          : "border-[#E9EDEF] dark:border-[#2A3942]"
                      }`}
                    >
                      <span
                        className="block h-5 w-full rounded-sm border border-black/10 mb-1"
                        style={{ background: preset.preview }}
                      />
                      <span className="block truncate text-[10px] font-medium text-[#111B21] dark:text-[#E9EDEF]">{preset.label}</span>
                    </button>
                  ))}
                </div>
                {wallpaperPreset === "custom" ? (
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center gap-2">
                      <label className="text-[11px] text-[#667781] dark:text-[#AEBAC1]" htmlFor="custom-bg-color">Color</label>
                      <input
                        id="custom-bg-color"
                        type="color"
                        value={customWallpaperColor}
                        onChange={(e) => {
                          setCustomWallpaperColor(e.target.value);
                          void persistProfilePreferences({ customWallpaperColor: e.target.value, wallpaperPreset: "custom" });
                        }}
                        className="h-7 w-10 cursor-pointer rounded border border-[#E9EDEF] dark:border-[#2A3942]"
                      />
                    </div>
                    <Input
                      value={customWallpaperImage}
                      onChange={(e) => setCustomWallpaperImage(e.target.value)}
                      onBlur={() => void persistProfilePreferences({ customWallpaperImage, wallpaperPreset: "custom" })}
                      placeholder="Optional wallpaper image URL..."
                      className="h-8 text-xs bg-white dark:bg-[#1F2C33]"
                    />
                  </div>
                ) : null}
              </div>

              <div className="rounded-lg border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-[#F0F2F5]/25 dark:bg-[#2A3942]/25 p-3 space-y-2">
                <p className="text-xs font-semibold text-[#111B21] dark:text-[#E9EDEF] inline-flex items-center gap-1.5">
                  <Languages className="h-3.5 w-3.5 text-[#25D366]" /> Translation Language
                </p>
                <select
                  value={preferredLanguage}
                  onChange={(e) => {
                    const lang = e.target.value;
                    setPreferredLanguage(lang);
                    void persistProfilePreferences({}, lang);
                  }}
                  className="w-full h-9 rounded-md border border-[#E9EDEF] dark:border-[#2A3942] bg-white dark:bg-[#1F2C33] px-2 text-xs text-[#111B21] dark:text-[#E9EDEF]"
                >
                  {TRANSLATION_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>{l.label}</option>
                  ))}
                </select>
              </div>

              <div className="rounded-lg border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-[#F0F2F5]/25 dark:bg-[#2A3942]/25 p-3 space-y-2">
                <p className="text-xs font-semibold text-[#111B21] dark:text-[#E9EDEF]">Notifications</p>
                <button className="flex w-full items-center justify-between rounded-md border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 px-2 py-1.5 text-sm hover:bg-[#F0F2F5]/60 dark:hover:bg-[#2A3942]/60" onClick={() => setNotificationSoundOn((v) => !v)}>
                  <span className="inline-flex items-center gap-2 text-[#111B21] dark:text-[#E9EDEF]"><Bell className="h-4 w-4 text-[#25D366]" /> Sound Alerts</span>
                  <span className="text-xs text-[#667781] dark:text-[#AEBAC1]">{notificationSoundOn ? "On" : "Off"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void requestBrowserPushPermission()}
                  className="flex w-full items-center justify-between rounded-md border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 px-2 py-1.5 text-sm hover:bg-[#F0F2F5]/60 dark:hover:bg-[#2A3942]/60"
                >
                  <span className="inline-flex items-center gap-2 text-[#111B21] dark:text-[#E9EDEF]"><Bell className="h-4 w-4 text-[#25D366]" /> Browser &amp; Mobile Alerts</span>
                  <span className="text-xs text-[#25D366] capitalize">{pushPermission === "granted" ? "Active" : "Enable"}</span>
                </button>
              </div>

              <div className="rounded-lg border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-[#F0F2F5]/25 dark:bg-[#2A3942]/25 p-3 space-y-2">
                <p className="text-xs font-semibold text-[#111B21] dark:text-[#E9EDEF]">Privacy &amp; E2EE</p>
                <button className="flex w-full items-center justify-between rounded-md border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 px-2 py-1.5 text-sm hover:bg-[#F0F2F5]/60 dark:hover:bg-[#2A3942]/60" onClick={() => setPrivacyModeOn((v) => !v)}>
                  <span className="inline-flex items-center gap-2 text-[#111B21] dark:text-[#E9EDEF]"><Shield className="h-4 w-4 text-[#25D366]" /> Privacy Mode</span>
                  <span className="text-xs text-[#667781] dark:text-[#AEBAC1]">{privacyModeOn ? "Enabled" : "Disabled"}</span>
                </button>
                {e2eeFingerprint ? (
                  <p className="font-mono text-[10px] text-[#667781] dark:text-[#AEBAC1] break-all">
                    Identity Key: {e2eeFingerprint}
                  </p>
                ) : null}
              </div>
            </div>
          </aside>
        </div>

        {/* Group Settings Modal */}
        <div className={`fixed inset-0 z-[56] transition ${groupSettingsOpen ? "pointer-events-auto" : "pointer-events-none"}`}>
          <button
            type="button"
            aria-label="Close group settings"
            onClick={() => setGroupSettingsOpen(false)}
            className={`absolute inset-0 bg-black/35 transition-opacity ${groupSettingsOpen ? "opacity-100" : "opacity-0"}`}
          />
          <aside className={`absolute right-0 top-0 h-full w-full max-w-md border-l border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-white/95 dark:bg-[#1F2C33]/95 p-4 backdrop-blur-xl transition-transform duration-300 ${groupSettingsOpen ? "translate-x-0" : "translate-x-full"}`}>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-[#111B21] dark:text-[#E9EDEF]">Group Settings</p>
                <p className="text-xs text-[#667781] dark:text-[#AEBAC1]">Manage this group without changing your personal profile.</p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setGroupSettingsOpen(false)} className="hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]"><X className="h-4 w-4 text-[#667781] dark:text-[#AEBAC1]" /></Button>
            </div>
            {!activeRoom || activeRoom.type !== "group" ? (
              <p className="text-sm text-[#667781] dark:text-[#AEBAC1]">Open a group chat to edit its settings.</p>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-1 rounded-lg border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-[#F0F2F5]/25 dark:bg-[#2A3942]/25 p-1">
                  {[
                    { id: "general", label: "General" },
                    { id: "members", label: "Members" },
                    { id: "activity", label: "Activity" },
                  ].map((tab) => (
                    <button
                      key={`group-tab-${tab.id}`}
                      type="button"
                      onClick={() => setGroupSettingsTab(tab.id as "general" | "members" | "activity")}
                      className={`rounded-md px-2 py-1.5 text-xs font-medium ${groupSettingsTab === tab.id ? "bg-[#25D366] text-white" : "text-[#111B21] dark:text-[#E9EDEF] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]"}`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {groupSettingsTab === "general" ? (
                  <>
                    <div className="rounded-lg border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-[#F0F2F5]/25 dark:bg-[#2A3942]/25 p-3">
                      <p className="text-xs font-semibold text-[#111B21] dark:text-[#E9EDEF]">Group Profile</p>
                      <div className="mt-2 flex items-center gap-3">
                        <div className="h-14 w-14 overflow-hidden rounded-full border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-[#25D366]/15">
                          {groupAvatarDraft ? (
                            <img src={groupAvatarDraft} alt={activeRoom.name} className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-xs font-semibold text-[#25D366]">
                              {(activeRoom.name || "GR").slice(0, 2).toUpperCase()}
                            </div>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <input ref={groupAvatarInputRef} type="file" accept="image/*" className="hidden" onChange={onGroupAvatarChange} />
                          <Button size="sm" variant="outline" onClick={() => groupAvatarInputRef.current?.click()} className="border-[#25D366] text-[#25D366] hover:bg-[#25D366]/10">
                            <Upload className="mr-1 h-4 w-4" /> Change
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setGroupAvatarDraft("")} className="text-[#EF4444] hover:bg-[#EF4444]/10">Remove</Button>
                        </div>
                      </div>
                      <div className="mt-3 space-y-2">
                        <Input value={groupNameDraft} onChange={(e) => setGroupNameDraft(e.target.value)} placeholder="Group name" className="bg-white dark:bg-[#1F2C33] border-[#E9EDEF] dark:border-[#2A3942] text-[#111B21] dark:text-[#E9EDEF]" />
                        <Textarea value={groupDescriptionDraft} onChange={(e) => setGroupDescriptionDraft(e.target.value)} className="min-h-20 bg-white dark:bg-[#1F2C33] border-[#E9EDEF] dark:border-[#2A3942] text-[#111B21] dark:text-[#E9EDEF]" placeholder="Group description" />
                        <Button onClick={() => void saveGroupSettings()} disabled={!canManageMembers} className="bg-[#25D366] hover:bg-[#128C7E] text-white">Save Group Profile</Button>
                      </div>
                    </div>

                    <div className="rounded-lg border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-[#F0F2F5]/25 dark:bg-[#2A3942]/25 p-3">
                      <p className="text-xs font-semibold text-[#111B21] dark:text-[#E9EDEF]">Group Actions</p>
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        {canManageMembers ? (
                          <Button size="sm" variant="outline" onClick={() => void toggleArchiveRoom(!Boolean(activeRoom.archivedAt))} className="border-[#E9EDEF] dark:border-[#2A3942] text-[#111B21] dark:text-[#E9EDEF] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]">
                            {activeRoom.archivedAt ? "Unarchive" : "Archive"}
                          </Button>
                        ) : null}
                        {activeViewerRole === "owner" || activeViewerRole === "admin" ? (
                          <Button size="sm" variant="outline" onClick={() => void deassignSelfLeadership()} className="border-[#E9EDEF] dark:border-[#2A3942] text-[#111B21] dark:text-[#E9EDEF] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]">Deassign My Role</Button>
                        ) : null}
                        <Button size="sm" variant="outline" onClick={() => void leaveActiveGroup()} className="border-[#E9EDEF] dark:border-[#2A3942] text-[#111B21] dark:text-[#E9EDEF] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]">Leave Group</Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => {
                            if (!window.confirm("Delete this group chat from your side only? This will not affect other members.")) return;
                            void deleteChatForMe(activeRoom.code);
                          }}
                        >
                          Delete For Me
                        </Button>
                        {activeViewerRole === "owner" ? (
                          <Button size="sm" variant="destructive" className="col-span-2" onClick={() => void deleteGroupForEveryone()}>
                            Delete Group For Everyone
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  </>
                ) : null}

                {groupSettingsTab === "members" ? (
                  <div className="rounded-lg border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-[#F0F2F5]/25 dark:bg-[#2A3942]/25 p-3">
                    <p className="text-xs font-semibold text-[#111B21] dark:text-[#E9EDEF]">Add Members</p>
                    <Input
                      className="mt-2 bg-white dark:bg-[#1F2C33] border-[#E9EDEF] dark:border-[#2A3942] text-[#111B21] dark:text-[#E9EDEF]"
                      value={groupMemberSearch}
                      onChange={(e) => setGroupMemberSearch(e.target.value)}
                      placeholder="Search users to add"
                      disabled={!canManageMembers}
                    />
                    <div className="mt-2 max-h-48 space-y-1 overflow-y-auto rounded-md border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 p-2">
                      {!canManageMembers ? <p className="text-xs text-[#667781] dark:text-[#AEBAC1]">Only owner/admin can add members.</p> : null}
                      {canManageMembers && groupMemberSearchLoading ? <p className="text-xs text-[#667781] dark:text-[#AEBAC1]">Searching...</p> : null}
                      {canManageMembers && !groupMemberSearchLoading && groupMemberSearch.trim() && groupMemberSearchResults.length === 0 ? (
                        <p className="text-xs text-[#667781] dark:text-[#AEBAC1]">No eligible users found.</p>
                      ) : null}
                      {groupMemberSearchResults.map((u) => (
                        <button
                          key={`group-member-search-${u.id}`}
                          type="button"
                          onClick={() => toggleGroupMember(u.clerkId)}
                          disabled={!canManageMembers}
                          className={`flex w-full items-center justify-between rounded border px-2 py-1.5 text-left text-sm ${selectedGroupMemberIds.includes(u.clerkId) ? "border-[#25D366] bg-[#25D366]/10" : "border-[#E9EDEF]/70 dark:border-[#2A3942]/70 hover:bg-[#F0F2F5]/60 dark:hover:bg-[#2A3942]/60"
                            }`}
                        >
                          <span className="truncate text-[#111B21] dark:text-[#E9EDEF]">{userLabel(u)}</span>
                          <span className="text-[11px] text-[#667781] dark:text-[#AEBAC1]">{selectedGroupMemberIds.includes(u.clerkId) ? "Selected" : "Add"}</span>
                        </button>
                      ))}
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <p className="text-xs text-[#667781] dark:text-[#AEBAC1]">{selectedGroupMemberIds.length} selected</p>
                      <Button size="sm" variant="outline" disabled={!canManageMembers || selectedGroupMemberIds.length === 0} onClick={() => void addSelectedMembersToActiveGroup()} className="border-[#25D366] text-[#25D366] hover:bg-[#25D366]/10">
                        Add Selected
                      </Button>
                    </div>
                  </div>
                ) : null}

                {groupSettingsTab === "activity" ? (
                  <div className="rounded-lg border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-[#F0F2F5]/25 dark:bg-[#2A3942]/25 p-3">
                    <p className="text-xs font-semibold text-[#111B21] dark:text-[#E9EDEF]">Group Activity</p>
                    <div className="mt-2 max-h-72 space-y-1.5 overflow-y-auto rounded-md border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 p-2">
                      {loadingGroupActivity ? <p className="text-xs text-[#667781] dark:text-[#AEBAC1]">Loading activity...</p> : null}
                      {!loadingGroupActivity && groupActivityLogs.length === 0 ? <p className="text-xs text-[#667781] dark:text-[#AEBAC1]">No activity yet.</p> : null}
                      {groupActivityLogs.map((log) => (
                        <div key={`group-activity-${log.id}`} className="rounded border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-white/70 dark:bg-[#1F2C33]/70 px-2 py-1.5">
                          <p className="text-xs font-medium text-[#111B21] dark:text-[#E9EDEF]">{log.action.replaceAll("_", " ")}</p>
                          <p className="text-[11px] text-[#667781] dark:text-[#AEBAC1]">{userLabel(log.user)} • {new Date(log.createdAt).toLocaleString()}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </aside>
        </div>

        <div className={`fixed inset-0 z-[57] transition ${createGroupOpen ? "pointer-events-auto" : "pointer-events-none"}`}>
          <button
            type="button"
            aria-label="Close create group"
            onClick={() => setCreateGroupOpen(false)}
            className={`absolute inset-0 bg-black/35 transition-opacity ${createGroupOpen ? "opacity-100" : "opacity-0"}`}
          />
          <div className={`absolute left-1/2 top-1/2 w-[92vw] max-w-lg -translate-x-1/2 rounded-xl border border-border/70 bg-background/95 p-4 shadow-2xl backdrop-blur-xl transition-all duration-300 ${createGroupOpen ? "-translate-y-1/2 opacity-100" : "-translate-y-[45%] opacity-0"}`}>
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold">Create Group</p>
                <p className="text-xs text-muted-foreground">Pick a name and choose the users to include.</p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setCreateGroupOpen(false)}><X className="h-4 w-4" /></Button>
            </div>
            <div className="space-y-3">
              <Input value={createGroupName} onChange={(e) => setCreateGroupName(e.target.value)} placeholder="Group name" />
              <Input
                value={createGroupQuery}
                onChange={(e) => setCreateGroupQuery(e.target.value)}
                placeholder="Search users to add..."
              />
              <div className="max-h-64 space-y-1 overflow-y-auto rounded-md border border-border/70 p-2">
                {creatingGroupSearch ? <p className="text-xs text-muted-foreground">Searching users...</p> : null}
                {!creatingGroupSearch && createGroupQuery.trim() && createGroupResults.length === 0 ? <p className="text-xs text-muted-foreground">No users found.</p> : null}
                {!createGroupQuery.trim() ? <p className="text-xs text-muted-foreground">Type a name or email to search members.</p> : null}
                {createGroupResults.map((u) => (
                  <button
                    key={`group-pick-${u.id}`}
                    type="button"
                    onClick={() => toggleGroupMember(u.clerkId)}
                    className={`flex w-full items-center justify-between rounded-md border px-2 py-1.5 text-left text-sm ${selectedGroupMemberIds.includes(u.clerkId) ? "border-primary bg-primary/10" : "border-border/70 hover:bg-accent/60"
                      }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{userLabel(u)}</p>
                      <p className="truncate text-[11px] text-muted-foreground">{u.email || "No email provided"}</p>
                    </div>
                    <span className="text-xs text-muted-foreground">{selectedGroupMemberIds.includes(u.clerkId) ? "Selected" : "Add"}</span>
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between">
                <p className="text-xs text-muted-foreground">{selectedGroupMemberIds.length} member(s) selected</p>
                <Button onClick={() => void createGroup()} disabled={!createGroupName.trim() || selectedGroupMemberIds.length === 0}>
                  Create group
                </Button>
              </div>
            </div>
          </div>
        </div>

        <div className={`fixed inset-0 z-[56] transition ${callOverlayOpen ? "pointer-events-auto" : "pointer-events-none"}`}>
          <button
            type="button"
            aria-label="Close call options"
            onClick={() => setCallOverlayOpen(false)}
            className={`absolute inset-0 bg-black/45 transition-opacity ${callOverlayOpen ? "opacity-100" : "opacity-0"}`}
          />
          <div className={`absolute left-1/2 top-1/2 w-[92vw] max-w-md -translate-x-1/2 rounded-xl border border-border/70 bg-background/95 p-4 shadow-2xl backdrop-blur-xl transition-all duration-300 ${callOverlayOpen ? "-translate-y-1/2 opacity-100" : "-translate-y-[45%] opacity-0"}`}>
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold">Meeting Launcher</p>
                <p className="text-xs text-muted-foreground">Join, create, or schedule a meeting</p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setCallOverlayOpen(false)}><X className="h-4 w-4" /></Button>
            </div>

            <div className="mb-3 space-y-2">
              <label className="text-xs font-medium text-muted-foreground">Meeting code (optional)</label>
              <Input value={meetingCodeInput} onChange={(e) => setMeetingCodeInput(e.target.value)} placeholder="Enter code to join directly" />
            </div>

            <div className="grid grid-cols-1 gap-2">
              <Button className="justify-start gap-2" variant="outline" onClick={joinMeeting}>
                <LogIn className="h-4 w-4" /> Join Meeting
              </Button>
              <Button className="justify-start gap-2" variant="outline" onClick={createMeeting}>
                <PlusCircle className="h-4 w-4" /> Create Instant Meeting
              </Button>
              <Button className="justify-start gap-2" variant="outline" onClick={scheduleMeeting}>
                <CalendarPlus className="h-4 w-4" /> Schedule Meeting
              </Button>
              <Button className="justify-start gap-2" onClick={createMeeting}>
                <Video className="h-4 w-4" /> Start Video Call Now
              </Button>
            </div>
          </div>
        </div>

        <div className={`fixed inset-0 z-[58] transition ${inviteShareOpen ? "pointer-events-auto" : "pointer-events-none"}`}>
          <button
            type="button"
            aria-label="Close invite share"
            onClick={() => setInviteShareOpen(false)}
            className={`absolute inset-0 bg-black/45 transition-opacity ${inviteShareOpen ? "opacity-100" : "opacity-0"}`}
          />
          <div className={`absolute left-1/2 top-1/2 w-[92vw] max-w-lg -translate-x-1/2 rounded-xl border border-border/70 bg-background/95 p-4 shadow-2xl backdrop-blur-xl transition-all duration-300 ${inviteShareOpen ? "-translate-y-1/2 opacity-100" : "-translate-y-[45%] opacity-0"}`}>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-semibold">Share Group Invite</p>
              <Button size="sm" variant="ghost" onClick={() => setInviteShareOpen(false)}><X className="h-4 w-4" /></Button>
            </div>
            <p className="mb-2 text-xs text-muted-foreground">Edit the message before sharing.</p>
            <Textarea value={inviteShareText} onChange={(e) => setInviteShareText(e.target.value)} className="min-h-24" />
            <div className="mt-3 flex items-center justify-end gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  try {
                    const ok = await copyToClipboard(inviteShareText);
                    if (!ok) throw new Error("Copy failed");
                    pushNotification({ level: "success", title: "Copied", message: "Invite message copied to clipboard." });
                  } catch {
                    setError("Failed to copy invite message");
                  }
                }}
              >
                Copy Message
              </Button>
            </div>
          </div>
        </div>

        <div className={`fixed inset-0 z-[59] transition ${inviteJoinOpen ? "pointer-events-auto" : "pointer-events-none"}`}>
          <button
            type="button"
            aria-label="Close invite join"
            onClick={() => {
              setInviteJoinOpen(false);
              setInvitePreview(null);
              setInviteJoinCode("");
            }}
            className={`absolute inset-0 bg-black/45 transition-opacity ${inviteJoinOpen ? "opacity-100" : "opacity-0"}`}
          />
          <div className={`absolute left-1/2 top-1/2 w-[92vw] max-w-md -translate-x-1/2 rounded-xl border border-border/70 bg-background/95 p-4 shadow-2xl backdrop-blur-xl transition-all duration-300 ${inviteJoinOpen ? "-translate-y-1/2 opacity-100" : "-translate-y-[45%] opacity-0"}`}>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-semibold">Join Group</p>
              <Button size="sm" variant="ghost" onClick={() => setInviteJoinOpen(false)}><X className="h-4 w-4" /></Button>
            </div>
            {inviteLoading ? <p className="text-sm text-muted-foreground">Loading group details...</p> : null}
            {!inviteLoading && invitePreview ? (
              <div className="space-y-2">
                <div className="rounded-md border border-border/70 bg-muted/20 p-2">
                  <p className="text-sm font-semibold">{invitePreview.room.name}</p>
                  <p className="text-xs text-muted-foreground">{invitePreview.room.description || "No description"}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">{invitePreview.room.memberCount} member(s)</p>
                </div>
                {invitePreview.alreadyMember ? <p className="text-xs text-muted-foreground">You are already a member of this group.</p> : null}
                <div className="flex items-center justify-end gap-2">
                  <Button
                    size="sm"
                    onClick={() => void joinInviteGroup()}
                    disabled={invitePreview.alreadyMember}
                  >
                    Join Group
                  </Button>
                </div>
              </div>
            ) : null}
            {!inviteLoading && !invitePreview ? <p className="text-sm text-muted-foreground">Invite is invalid or expired.</p> : null}
          </div>
        </div>

        <div className={`fixed inset-0 z-40 transition lg:hidden ${mobileSidebarOpen ? "pointer-events-auto" : "pointer-events-none"}`}>
          <button
            type="button"
            aria-label="Close conversations"
            onClick={() => setMobileSidebarOpen(false)}
            className={`absolute inset-0 bg-black/35 transition-opacity ${mobileSidebarOpen ? "opacity-100" : "opacity-0"}`}
          />
          <aside className={`flex flex-col absolute left-0 top-0 h-full w-[88vw] max-w-sm border-r border-border/70 bg-white dark:bg-[#111B21] p-3 backdrop-blur-xl transition-transform duration-300 ${mobileSidebarOpen ? "translate-x-0" : "-translate-x-full"}`}>
            <div className="mb-2 flex items-center justify-between gap-1">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => router.push("/dashboard")}
                className="h-8 gap-1.5 px-2 text-xs font-semibold text-[#111B21] dark:text-[#E9EDEF] hover:bg-black/5 dark:hover:bg-white/10"
              >
                <ArrowLeft className="h-4 w-4" /> Dashboard
              </Button>
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  aria-label="Incoming Requests"
                  onClick={() => { setIncomingPanelOpen(true); setMobileSidebarOpen(false); }}
                  className="relative flex h-8 w-8 items-center justify-center rounded-full text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <UserPlus className="h-4 w-4" />
                  {incoming.length > 0 ? <span className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-[#25D366]" /> : null}
                </button>
                <button
                  type="button"
                  aria-label="Starred Messages"
                  onClick={() => { setStarredPanelOpen(true); setMobileSidebarOpen(false); }}
                  className="relative flex h-8 w-8 items-center justify-center rounded-full text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <Star className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Notifications"
                  onClick={() => { setNotificationsOpen((v) => !v); setMobileSidebarOpen(false); }}
                  className="relative flex h-8 w-8 items-center justify-center rounded-full text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <Bell className="h-4 w-4" />
                  {inAppNotifications.length > 0 ? <span className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-[#25D366]" /> : null}
                </button>
                <ThemeToggle />
                <Button size="icon" variant="ghost" className="h-8 w-8 rounded-full" onClick={() => setMobileSidebarOpen(false)} aria-label="Close drawer">
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="mb-3 grid grid-cols-5 gap-1 rounded-lg border border-border/70 bg-muted/40 p-1">
              {[
                { id: "chats" as const, label: "Chats", icon: MessageSquare },
                { id: "calls" as const, label: "Calls", icon: History },
                { id: "status" as const, label: "Status", icon: CircleDot },
                { id: "friends" as const, label: "Friends", icon: UserPlus },
                { id: "invite" as const, label: "Invite", icon: UserPlus },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = navSection === tab.id;
                return (
                  <button
                    key={`mobile-nav-${tab.id}`}
                    type="button"
                    onClick={() => {
                      setNavSection(tab.id);
                      if (tab.id === "calls") void loadCallHistory();
                      if (tab.id === "invite") setMobileSidebarOpen(false);
                    }}
                    className={`flex items-center justify-center gap-1 rounded-md px-1.5 py-1.5 text-xs font-medium ${
                      active ? "bg-[#25D366] text-white" : "text-muted-foreground"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
            {navSection === "calls" ? (
              <div className="flex-1 overflow-y-auto space-y-1.5 pb-2">
                {loadingCalls ? <p className="text-xs text-muted-foreground py-4 text-center">Loading call log...</p> : null}
                {callHistory.map((c) => {
                  const isOutgoing = c.startedBy === selfUserId;
                  const peerMember = c.participants?.find((p) => p.userId !== selfUserId)?.user || c.starter;
                  const title = c.room?.name || (peerMember ? userLabel(peerMember) : "Direct Call");
                  return (
                    <div key={`m-call-${c.id}`} className="flex items-center justify-between gap-2 rounded-lg border border-border/70 p-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold">{title}</p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {isOutgoing ? "Outgoing" : "Incoming"} · {c.type} · {c.status}
                          {c.durationSec ? ` · ${formatDuration(c.durationSec * 1000)}` : ""}
                        </p>
                      </div>
                      {peerMember ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            if (c.room?.code) setActiveRoomCode(c.room.code);
                            setActiveCall({ type: c.type, targetUser: peerMember });
                            setMobileSidebarOpen(false);
                          }}
                          className="h-8 w-8 p-0 border-[#25D366] text-[#25D366]"
                        >
                          {c.type === "video" ? <Video className="h-3.5 w-3.5" /> : <Phone className="h-3.5 w-3.5" />}
                        </Button>
                      ) : null}
                    </div>
                  );
                })}
                {!loadingCalls && callHistory.length === 0 ? <p className="py-6 text-center text-xs text-muted-foreground">No calls yet.</p> : null}
              </div>
            ) : navSection === "status" ? (
              <div className="flex-1 min-h-0 overflow-hidden">
                <StatusTabContent
                  userId={selfUserId || ""}
                  onViewStatus={(_s, idx, all) => {
                    setStatusViewer({ statuses: all, initialIndex: idx });
                    setMobileSidebarOpen(false);
                  }}
                />
              </div>
            ) : navSection === "friends" ? (
              renderAddFriendDirectory()
            ) : (
              <>
            <div className="mb-2 flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-[#667781] dark:text-[#AEBAC1]" />
                <Input
                  className="pl-8 bg-muted/50 border-border/70"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Find users / requests..."
                />
              </div>
              <Button type="button" variant="outline" size="icon" onClick={() => { setIncomingPanelOpen(true); setMobileSidebarOpen(false); }} className="shrink-0 relative border-[#E9EDEF] dark:border-[#2A3942] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]">
                <UserPlus className="h-4 w-4 text-[#667781] dark:text-[#AEBAC1]" />
                {incoming.length > 0 ? (
                  <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#25D366] px-1 text-[10px] text-white">
                    {incoming.length > 9 ? "9+" : incoming.length}
                  </span>
                ) : null}
              </Button>
              <Button type="button" variant="outline" size="icon" onClick={() => { setCreateGroupOpen(true); setMobileSidebarOpen(false); }} className="shrink-0 border-[#25D366] text-[#25D366] hover:bg-[#25D366]/10">
                <PlusCircle className="h-4 w-4" />
              </Button>
            </div>
            {query.trim() ? (
              <div className="mb-2 max-h-40 overflow-y-auto rounded-md border border-border bg-card p-1.5 space-y-1">
                {searching ? <p className="text-xs text-muted-foreground">Searching...</p> : null}
                {!searching && results.length === 0 ? <p className="text-xs text-muted-foreground">No users found</p> : null}
                {results.map((u) => {
                  const rel = getPeerRelation(u);
                  return (
                    <div key={`m-usr-${u.id}`} className="flex items-center justify-between gap-1 rounded px-2 py-1 border border-border/50">
                      <span className="truncate text-xs">{userLabel(u)}</span>
                      {rel.kind === "connected" ? (
                        <Button size="sm" variant="outline" className="h-6 px-2 text-[11px]" onClick={() => void startDirectMessageWithUser(u)}>Chat</Button>
                      ) : rel.kind === "incoming" ? (
                        <Button size="sm" variant="outline" className="h-6 px-2 text-[11px]" onClick={() => void actRequest(rel.requestId, "accept")}>Accept</Button>
                      ) : rel.kind === "outgoing" ? (
                        <Button size="sm" variant="outline" className="h-6 px-2 text-[11px]" disabled>Pending</Button>
                      ) : (
                        <Button size="sm" variant="outline" className="h-6 px-2 text-[11px]" onClick={() => void sendRequest(u.clerkId)}>Request</Button>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : null}
            <div className="mb-2 relative">
              <Search className="absolute left-2 top-2 h-3.5 w-3.5 text-[#667781] dark:text-[#AEBAC1]" />
              <Input
                className="h-8 pl-7 text-xs bg-muted/50 border-border/70"
                value={mobileChatSearch}
                onChange={(e) => setMobileChatSearch(e.target.value)}
                placeholder="Filter conversations..."
              />
            </div>
            <SidebarFilterTabs active={filterTab} onChange={setFilterTab} />
            <div className="flex-1 space-y-1 overflow-y-auto pb-2">
              {filteredRooms.filter((r) => r.name?.toLowerCase().includes(mobileChatSearch.toLowerCase())).map((room) => {
                const starred = starredRoomCodeSet.has(room.code);
                return (
                  <button
                    key={`mobile-${room.id}`}
                    onClick={() => {
                      setActiveRoomCode(room.code);
                      setMobileSidebarOpen(false);
                    }}
                    onTouchStart={(e) => onConversationTouchStart(e.changedTouches[0]?.clientX ?? 0)}
                    onTouchEnd={(e) => onConversationTouchEnd(e.changedTouches[0]?.clientX ?? 0, room.code)}
                    className={`whatsapp-row-hover w-full rounded-lg border px-3 py-2 text-left transition-all ${activeRoomCode === room.code ? "whatsapp-row-active" : "border-border/70"}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-primary/15 text-[10px] font-semibold text-primary">
                          {roomAvatarImage(room, selfUserId) ? (
                            <img src={roomAvatarImage(room, selfUserId) || ""} alt={room.name} className="h-full w-full object-cover" />
                          ) : (
                            (room.name || "DM").slice(0, 2).toUpperCase()
                          )}
                        </div>
                        <p className="truncate text-sm font-medium">{room.name}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        {starred ? <Pin className="h-3.5 w-3.5 text-amber-500" /> : null}
                        {room.unreadCount > 0 ? <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] text-primary-foreground">{room.unreadCount}</span> : null}
                      </div>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {room.archivedAt ? "Archived" : "Swipe left to star, right to close"}
                    </p>
                  </button>
                );
              })}
              {archivedRooms.length > 0 ? (
                <div className="mt-3 rounded-lg border border-border/70 bg-muted/20 p-2">
                  <button
                    type="button"
                    className="mb-2 flex w-full items-center justify-between text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                    onClick={() => setArchivedOpen((v) => !v)}
                  >
                    <span>Archived</span>
                    <ChevronRight className={`h-3.5 w-3.5 transition ${archivedOpen ? "rotate-90" : ""}`} />
                  </button>
                  {archivedOpen ? <div className="space-y-1">
                    {archivedRooms.map((room) => {
                      const role = room.viewerMembership?.role;
                      const canUnarchive = role === "owner" || role === "admin";
                      return (
                        <div key={`mobile-archived-${room.id}`} className="rounded-md border border-border/70 px-2 py-1.5">
                          <button
                            onClick={() => {
                              setActiveRoomCode(room.code);
                              setMobileSidebarOpen(false);
                            }}
                            className="w-full text-left"
                          >
                            <p className="truncate text-sm font-medium">{room.name}</p>
                            <p className="text-[11px] text-muted-foreground">Archived (read-only)</p>
                          </button>
                          <div className="mt-2 flex items-center gap-1">
                            {canUnarchive ? (
                              <Button size="sm" variant="outline" onClick={() => void toggleArchiveRoom(false, room.code)}>
                                Unarchive
                              </Button>
                            ) : null}
                            <Button size="sm" variant="ghost" onClick={() => void deleteChatForMe(room.code)}>
                              <Trash2 className="mr-1 h-3.5 w-3.5" /> Delete
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div> : null}
                </div>
              ) : null}
            </div>
              </>
            )}
            <div className="mt-auto rounded-lg border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-[#F0F2F5]/25 dark:bg-[#2A3942]/25 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 flex-1 items-center gap-2 cursor-pointer" onClick={() => { setProfileSettingsOpen(true); setMobileSidebarOpen(false); }}>
                  <div className="h-9 w-9 overflow-hidden rounded-full border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 bg-[#25D366]/15">
                    <UserAvatar
                      user={selfUser || { id: "self", clerkId: "self", name: "You", email: null, imageUrl: profileImageUrl }}
                      className="h-full w-full object-cover"
                      fallbackClassName="flex h-full w-full items-center justify-center text-xs font-semibold text-[#25D366]"
                    />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#111B21] dark:text-[#E9EDEF]">My Profile</p>
                    <p className="text-[11px] text-[#667781] dark:text-[#AEBAC1]">Account & preferences</p>
                  </div>
                </div>
                <Button size="sm" variant="outline" onClick={() => { setProfileSettingsOpen(true); setMobileSidebarOpen(false); }} className="border-[#E9EDEF] dark:border-[#2A3942] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]">
                  <Settings2 className="h-4 w-4 text-[#667781] dark:text-[#AEBAC1]" />
                </Button>
              </div>
            </div>
          </aside>
        </div>

        {actionSheetOpen && actionSheetMessage ? (
          <div className="fixed inset-0 z-[60] pointer-events-auto">
            <button
              type="button"
              aria-label="Close actions"
              onClick={() => setActionSheetOpen(false)}
              className="absolute inset-0 bg-black/35"
            />
            <div className="absolute bottom-0 left-0 right-0 rounded-t-2xl border-t border-border/70 bg-background/95 p-3 backdrop-blur-xl md:left-1/2 md:top-1/2 md:w-[92vw] md:max-w-md md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-2xl md:border md:shadow-2xl">
              <p className="mb-2 text-xs font-semibold text-muted-foreground">Message actions</p>
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1">
                  {REACTIONS.map((emoji) => (
                    <button
                      key={`sheet-${actionSheetMessage.id}-${emoji}`}
                      onClick={() =>
                        void api(`/api/external-chat/messages/${actionSheetMessage.id}/reactions`, {
                          method: "POST",
                          body: JSON.stringify({ emoji }),
                        })
                          .then(() => emit({ type: "reaction" }))
                          .then(() => loadMessages(activeRoomCode))
                          .finally(() => setActionSheetOpen(false))
                          .catch((e) => setError(e instanceof Error ? e.message : "Reaction failed"))
                      }
                      className="rounded-full border border-border px-2 py-0.5 text-xs hover:bg-accent"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" onClick={() => { setReplyToId(actionSheetMessage.id); setActionSheetOpen(false); }}>Reply</Button>
                  <Button variant="outline" onClick={() => { openThread(actionSheetMessage); setActionSheetOpen(false); }}>Thread</Button>
                  <Button variant="outline" onClick={() => { toggleBookmark(actionSheetMessage.id); setActionSheetOpen(false); }}>
                    {bookmarkedMessageIds.includes(actionSheetMessage.id) ? <StarOff className="mr-1 h-4 w-4 text-amber-500" /> : <Star className="mr-1 h-4 w-4" />}
                    {bookmarkedMessageIds.includes(actionSheetMessage.id) ? "Unstar" : "Star"}
                  </Button>
                  <Button variant="outline" onClick={() => { void translateMessageById(actionSheetMessage); setActionSheetOpen(false); }}>
                    <Languages className="mr-1 h-4 w-4 text-[#25D366]" /> Translate
                  </Button>
                  <Button variant="outline" onClick={() => { void copyMessageContent(actionSheetMessage); setActionSheetOpen(false); }}>Copy</Button>
                  <Button variant="outline" onClick={() => { void mutateMessage(actionSheetMessage.id, { pinned: !Boolean(actionSheetMessage.pinnedAt) }); setActionSheetOpen(false); }}>{actionSheetMessage.pinnedAt ? "Unpin" : "Pin"}</Button>
                  <Button variant="outline" onClick={() => { const next = window.prompt("Edit message", actionSheetMessage.content); if (next !== null) void mutateMessage(actionSheetMessage.id, { content: next }); setActionSheetOpen(false); }}>Edit</Button>
                  <Button variant="destructive" className="col-span-2" onClick={() => { void deleteMessage(actionSheetMessage.id); setActionSheetOpen(false); }}>Delete</Button>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        <div className={`fixed inset-0 z-50 transition ${threadOpen ? "pointer-events-auto" : "pointer-events-none"}`}>
          <button
            type="button"
            aria-label="Close thread"
            onClick={() => setThreadOpen(false)}
            className={`absolute inset-0 bg-black/35 transition-opacity ${threadOpen ? "opacity-100" : "opacity-0"}`}
          />
          <aside
            className={`absolute right-0 top-0 h-full w-full max-w-md border-l border-border/70 bg-background/95 p-4 backdrop-blur-xl transition-transform duration-300 ${threadOpen ? "translate-x-0" : "translate-x-full"}`}
          >
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold">Thread</p>
                <p className="text-xs text-muted-foreground">Parent + replies</p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setThreadOpen(false)}><X className="h-4 w-4" /></Button>
            </div>

            {!threadParent ? <p className="text-sm text-muted-foreground">Select a message to open thread.</p> : null}

            {threadParent ? (
              <div className="space-y-3">
                <div className="rounded-lg border border-primary/25 bg-primary/10 p-3">
                  <p className="mb-1 text-xs font-semibold">{userLabel(threadParent.sender)}</p>
                  <p className="text-sm whitespace-pre-wrap">{threadParent.content}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">{new Date(threadParent.createdAt).toLocaleString()}</p>
                </div>

                <div className="max-h-[calc(100vh-220px)] space-y-2 overflow-y-auto pr-1">
                  {threadReplies.length === 0 ? <p className="text-xs text-muted-foreground">No replies in this thread yet.</p> : null}
                  {threadReplies.map((m) => (
                    <div key={m.id} className="rounded-md border border-border/70 bg-card/40 p-2.5">
                      <p className="mb-1 text-xs font-semibold">{userLabel(m.sender)}</p>
                      <p className="text-sm whitespace-pre-wrap">{m.content}</p>
                      <div className="mt-2 flex items-center justify-between">
                        <p className="text-[11px] text-muted-foreground">{new Date(m.createdAt).toLocaleString()}</p>
                        <Button size="sm" variant="ghost" onClick={() => setReplyToId(m.id)}><Reply className="h-4 w-4" /></Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </aside>
        </div>

        <div className={`fixed inset-0 z-[70] transition ${lightboxImage ? "pointer-events-auto" : "pointer-events-none"}`}>
          <button
            type="button"
            aria-label="Close image preview"
            onClick={() => setLightboxImage(null)}
            className={`absolute inset-0 bg-black/80 transition-opacity ${lightboxImage ? "opacity-100" : "opacity-0"}`}
          />
          <div className="absolute inset-0 flex items-center justify-center p-4">
            {lightboxImage ? (
              <img
                src={lightboxImage.src}
                alt={lightboxImage.alt}
                className="max-h-[92vh] max-w-[92vw] rounded-lg border border-white/20 object-contain shadow-2xl"
              />
            ) : null}
          </div>
        </div>

        <div className={`fixed inset-0 z-[68] transition ${helpOpen ? "pointer-events-auto" : "pointer-events-none"}`}>
          <button
            type="button"
            aria-label="Close help"
            onClick={() => setHelpOpen(false)}
            className={`absolute inset-0 bg-black/45 transition-opacity ${helpOpen ? "opacity-100" : "opacity-0"}`}
          />
          <div className={`absolute left-1/2 top-1/2 w-[92vw] max-w-lg -translate-x-1/2 rounded-xl border border-border/70 bg-background/95 p-4 shadow-2xl backdrop-blur-xl transition-all duration-300 ${helpOpen ? "-translate-y-1/2 opacity-100" : "-translate-y-[45%] opacity-0"}`}>
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold">Chat Shortcuts</p>
                <p className="text-xs text-muted-foreground">Keyboard + slash commands</p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setHelpOpen(false)}><X className="h-4 w-4" /></Button>
            </div>
            <div className="space-y-2 text-sm">
              <p><kbd className="rounded border px-1.5 py-0.5 text-xs">Ctrl/Cmd+K</kbd> Focus search</p>
              <p><kbd className="rounded border px-1.5 py-0.5 text-xs">/</kbd> Focus search (outside inputs)</p>
              <p><kbd className="rounded border px-1.5 py-0.5 text-xs">Ctrl/Cmd+Enter</kbd> Send message</p>
              <p><kbd className="rounded border px-1.5 py-0.5 text-xs">Esc</kbd> Close overlays/panels</p>
            </div>
            <div className="mt-4 rounded-lg border border-border/70 bg-muted/25 p-3 text-sm">
              <p className="mb-1 text-xs font-semibold text-muted-foreground">Slash Commands</p>
              <p><code>/poll</code> create poll mode</p>
              <p><code>/note</code> switch to note mode</p>
              <p><code>/text</code> switch to text mode</p>
              <p><code>/call</code> open call launcher</p>
            </div>
          </div>
        </div>
        {incomingPanelOpen ? (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/45 p-4">
            <div className="w-full max-w-sm rounded-xl border border-[#E9EDEF] dark:border-[#2A3942] bg-white dark:bg-[#1F2C33] p-4 shadow-2xl">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm font-semibold text-[#111B21] dark:text-[#E9EDEF]">Incoming Message Requests</p>
                <button type="button" onClick={() => setIncomingPanelOpen(false)} className="text-[#667781] hover:text-[#111B21] dark:hover:text-white"><X className="h-4 w-4" /></button>
              </div>
              <div className="max-h-72 space-y-2 overflow-y-auto">
                {incoming.length === 0 ? <p className="text-xs text-[#667781] dark:text-[#AEBAC1]">No pending message requests</p> : null}
                {incoming.map((r) => (
                  <div key={r.id} className="flex items-center justify-between gap-2 rounded-lg border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 px-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-[#111B21] dark:text-[#E9EDEF]">{userLabel(r.sender)}</p>
                      <p className="truncate text-[11px] text-[#667781] dark:text-[#AEBAC1]">{r.sender.email || "Pending contact"}</p>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <Button size="sm" variant="outline" onClick={() => void actRequest(r.id, "accept")} className="h-7 px-2 border-[#25D366] text-[#25D366]" title="Accept"><Check className="h-3.5 w-3.5" /></Button>
                      <Button size="sm" variant="ghost" onClick={() => void actRequest(r.id, "decline")} className="h-7 px-2 text-[#EF4444]" title="Decline"><X className="h-3.5 w-3.5" /></Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {starredPanelOpen ? (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/45 p-4">
            <div className="w-full max-w-sm rounded-xl border border-[#E9EDEF] dark:border-[#2A3942] bg-white dark:bg-[#1F2C33] p-4 shadow-2xl">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm font-semibold text-[#111B21] dark:text-[#E9EDEF]">Starred Messages</p>
                <button type="button" onClick={() => setStarredPanelOpen(false)} className="text-[#667781] hover:text-[#111B21] dark:hover:text-white"><X className="h-4 w-4" /></button>
              </div>
              <div className="max-h-72 space-y-1.5 overflow-y-auto">
                {serverStarred.length === 0 && bookmarkedMessages.length === 0 ? <p className="text-xs text-[#667781] dark:text-[#AEBAC1]">No starred messages yet</p> : null}
                {serverStarred.length > 0
                  ? serverStarred.map((item) => (
                    <button
                      key={`modal-starred-srv-${item.id}`}
                      type="button"
                      onClick={() => {
                        if (item.roomCode !== activeRoomCode) setActiveRoomCode(item.roomCode);
                        setStarredPanelOpen(false);
                        setTimeout(() => scrollToMessageById(item.id), 250);
                      }}
                      className="w-full rounded-lg border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 px-3 py-2 text-left hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]/60"
                    >
                      <p className="text-[10px] font-semibold text-[#25D366]">{item.roomName} · {userLabel(item.sender)}</p>
                      <p className="line-clamp-2 text-xs text-[#111B21] dark:text-[#E9EDEF]">{item.content || item.attachment?.fileName || "Attachment"}</p>
                    </button>
                  ))
                  : bookmarkedMessages.slice(-10).reverse().map((m) => (
                    <button
                      key={`header-starred-${m.id}`}
                      type="button"
                      onClick={() => { scrollToMessageById(m.id); setStarredPanelOpen(false); }}
                      className="w-full rounded-lg border border-[#E9EDEF]/70 dark:border-[#2A3942]/70 px-3 py-2 text-left hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942]/60"
                    >
                      <p className="line-clamp-2 text-xs text-[#111B21] dark:text-[#E9EDEF]">{m.content || "Attachment"}</p>
                    </button>
                  ))}
              </div>
            </div>
          </div>
        ) : null}

        {callSelectorOpen && (
          <CallSelectorModal
            onClose={() => setCallSelectorOpen(false)}
            onStartCall={(targetUser, type) => {
              setActiveCall({ type, targetUser });
              setCallSelectorOpen(false);
            }}
            currentRoomType={(activeRoom?.type as "direct" | "group" | "channel") || "group"}
            currentRoomPeer={activeRoomPeer}
            roomMembers={activeRoom?.members}
            currentUserId={selfUserId}
            connectedPeers={connectedPeerUsers}
          />
        )}

        {activeCall && (
          <DirectCallModal
            roomCode={activeRoom?.code || ""}
            callType={activeCall.type}
            targetUser={activeCall.targetUser}
            onClose={() => setActiveCall(null)}
            onCallEnded={() => {
              setActiveCall(null);
              void loadCallHistory();
            }}
          />
        )}

        {incomingCall && !activeCall && (
          <IncomingCallModal
            call={incomingCall}
            onClose={() => {
              dismissedCallIdsRef.current.add(incomingCall.id);
              setIncomingCall(null);
            }}
            onAccept={() => {
              setIncomingCall(null);
              void loadCallHistory();
            }}
            onReject={() => {
              dismissedCallIdsRef.current.add(incomingCall.id);
              setIncomingCall(null);
              void loadCallHistory();
            }}
          />
        )}

        {statusViewer && (
          <StatusViewer
            statuses={statusViewer.statuses}
            initialIndex={statusViewer.initialIndex}
            currentUserId={selfUserId || ""}
            onClose={() => setStatusViewer(null)}
            onStatusViewed={(statusId) => {
              fetch(`/api/external-chat/statuses/${encodeURIComponent(statusId)}/view`, {
                method: "POST",
                credentials: "same-origin",
              }).catch(() => undefined);
            }}
            onReact={(statusId, emoji) => {
              fetch(`/api/external-chat/statuses/${encodeURIComponent(statusId)}/reactions`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "same-origin",
                body: JSON.stringify({ emoji }),
              }).catch(() => undefined);
            }}
            onComment={(statusId, content) => {
              fetch(`/api/external-chat/statuses/${encodeURIComponent(statusId)}/comments`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "same-origin",
                body: JSON.stringify({ content }),
              }).catch(() => undefined);
            }}
          />
        )}
      </ChatShell>
    </div>
  );
}