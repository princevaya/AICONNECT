"use client";

import * as React from "react";
import { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

type FilterTab = "all" | "unread" | "groups" | "starred";

const TABS: Array<{ id: FilterTab; label: string }> = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "groups", label: "Groups" },
  { id: "starred", label: "Starred" },
];

export function ChatShell({
  children,
  className,
  infoOpen = false,
}: {
  children: ReactNode;
  className?: string;
  infoOpen?: boolean;
}) {
  return (
    <div className={`chat-shell h-[100dvh] w-full overflow-hidden ${className || ''}`}>
      <div className={`whatsapp-chat-grid ${infoOpen ? "with-info-panel" : ""} h-full w-full`}>
        {children}
      </div>
    </div>
  );
}

export function ChatPanel({ 
  children, 
  className 
}: { 
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`whatsapp-panel overflow-hidden ${className || ''}`}>
      {children}
    </div>
  );
}

export function SidebarFilterTabs({
  active,
  onChange,
}: {
  active: FilterTab;
  onChange: (tab: FilterTab) => void;
}) {
  return (
    <div className="mb-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
      {TABS.map((tab) => (
        <Button
          key={tab.id}
          type="button"
          size="sm"
          variant="ghost"
          className={cn(
            "h-7 rounded-lg px-3 text-xs font-medium transition-all shadow-xs",
            active === tab.id
              ? "bg-blue-600 text-white hover:bg-blue-700 hover:text-white font-semibold"
              : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground border border-border/60"
          )}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
        </Button>
      ))}
    </div>
  );
}

export function OnlineDot() {
  return (
    <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-emerald-500" />
  );
}

export type { FilterTab };