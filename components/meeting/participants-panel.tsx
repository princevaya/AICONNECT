"use client";

import { Mic, MicOff, Radio, Video, VideoOff } from "lucide-react";

export type ParticipantEntry = {
  id: string;
  name: string;
  isLocal?: boolean;
  isSpeaking?: boolean;
  isRecording?: boolean;
  micEnabled?: boolean;
  cameraEnabled?: boolean;
  screenShareEnabled?: boolean;
};

interface ParticipantsPanelProps {
  participants: ParticipantEntry[];
  raisedHands: Record<string, boolean>;
}

function initialsFromName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function avatarColorClass(identity: string) {
  const colors = [
    "bg-rose-500",
    "bg-orange-500",
    "bg-amber-500",
    "bg-lime-500",
    "bg-emerald-500",
    "bg-teal-500",
    "bg-cyan-500",
    "bg-sky-500",
    "bg-blue-500",
    "bg-indigo-500",
    "bg-violet-500",
    "bg-fuchsia-500",
  ];

  let hash = 0;
  for (let i = 0; i < identity.length; i++) {
    hash = (hash * 31 + identity.charCodeAt(i)) >>> 0;
  }

  return colors[hash % colors.length];
}

export default function ParticipantsPanel({
  participants,
  raisedHands,
}: ParticipantsPanelProps) {
  const speaking = participants.filter((participant) => participant.isSpeaking);

  return (
    <aside className="flex w-80 flex-col border-l border-border bg-card text-card-foreground shadow-lg">
      <div className="border-b border-border p-4 flex items-center justify-between">
        <div>
          <p className="text-sm font-bold text-foreground">Participants</p>
          <p className="text-xs text-muted-foreground">{participants.length} in room</p>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
          Active
        </span>
      </div>

      <div className="border-b border-border px-4 py-3 bg-muted/20">
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Speaking Now
        </p>
        {speaking.length === 0 ? (
          <p className="text-xs text-muted-foreground">No one is currently speaking</p>
        ) : (
          <div className="space-y-1">
            {speaking.map((participant) => (
              <div
                key={`speaker-${participant.id}`}
                className="flex items-center gap-2 text-xs font-medium text-emerald-500"
              >
                <Radio className="h-3.5 w-3.5 animate-pulse" />
                <span className="truncate">{participant.name}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {participants.map((participant) => {
          const initials = initialsFromName(participant.name);
          const avatarColor = avatarColorClass(participant.id);

          return (
            <div
              key={participant.id}
              className="rounded-xl border border-border/80 bg-background/80 p-3 hover:bg-muted/40 transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="relative">
                    <div
                      className={`h-9 w-9 rounded-xl ${avatarColor} flex items-center justify-center text-xs font-bold text-white shadow-sm`}
                    >
                      {initials}
                    </div>
                    {raisedHands[participant.id] ? (
                      <span
                        className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full border border-amber-300 bg-amber-100 text-amber-900 text-xs flex items-center justify-center shadow-md animate-bounce"
                        title="Hand raised"
                      >
                        ✋
                      </span>
                    ) : null}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">
                      {participant.name}
                      {participant.isLocal ? (
                        <span className="ml-1 text-[11px] font-normal text-muted-foreground">(You)</span>
                      ) : null}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {participant.isRecording ? (
                    <span
                      className="h-2 w-2 rounded-full bg-rose-500 animate-pulse"
                      title="Recording in progress"
                    />
                  ) : null}
                  <span
                    className={`h-2.5 w-2.5 rounded-full transition-colors ${
                      participant.isSpeaking
                        ? "bg-emerald-500 ring-2 ring-emerald-500/30 animate-pulse"
                        : "bg-muted-foreground/30"
                    }`}
                    title={participant.isSpeaking ? "Speaking" : "Not speaking"}
                  />
                </div>
              </div>

              <div className="mt-2.5 flex items-center gap-2 border-t border-border/40 pt-2 text-muted-foreground">
                {participant.micEnabled ? (
                  <Mic className="h-3.5 w-3.5 text-foreground" />
                ) : (
                  <MicOff className="h-3.5 w-3.5 text-rose-500" />
                )}
                {participant.cameraEnabled ? (
                  <Video className="h-3.5 w-3.5 text-foreground" />
                ) : (
                  <VideoOff className="h-3.5 w-3.5 text-rose-500" />
                )}
                {participant.screenShareEnabled ? (
                  <span className="rounded-md bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-500">
                    Sharing Screen
                  </span>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
