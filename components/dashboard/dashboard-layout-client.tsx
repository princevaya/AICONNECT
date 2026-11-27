"use client";

import React, { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import { cn } from "@/lib/utils";
import {
  Menu,
  Video,
  PlayCircle,
  CalendarDays,
  Sparkles,
  MessageSquareText,
  HelpCircle,
  MessageSquare,
  Settings,
  LayoutGrid,
} from "lucide-react";
import { Button } from "@/components/ui/button";

import ThemeToggle from "@/components/navigation/theme-toggle";

interface Props {
  children: React.ReactNode;
}

export default function DashboardLayoutClient({ children }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeTab = searchParams.get("tab") || "overview";

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [timeString, setTimeString] = useState("");

  // Dynamically update the clock header
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      // Format: 2:10 PM • Sun, Jul 5
      const time = now.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      });
      const date = now.toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
      });
      setTimeString(`${time} • ${date}`);
    };

    updateTime();
    const interval = setInterval(updateTime, 60000);
    return () => clearInterval(interval);
  }, []);

  const menuItems = [
    {
      id: "overview",
      label: "Meetings",
      icon: Video,
      href: "/dashboard?tab=overview",
      isActive: pathname === "/dashboard" && activeTab === "overview",
      badge: "Live",
    },
    {
      id: "schedule",
      label: "Schedule",
      icon: CalendarDays,
      href: "/dashboard?tab=schedule",
      isActive: pathname === "/dashboard" && activeTab === "schedule",
    },
    {
      id: "external-chat",
      label: "Team Chat",
      icon: MessageSquareText,
      href: "/dashboard/external-chat",
      isActive: pathname.startsWith("/dashboard/external-chat"),
    },
    {
      id: "interview",
      label: "AI Interview",
      icon: Sparkles,
      href: "/dashboard/interview",
      isActive: pathname.startsWith("/dashboard/interview"),
      badge: "AI",
    },
    {
      id: "recording",
      label: "Recordings",
      icon: PlayCircle,
      href: "/dashboard?tab=recording",
      isActive: pathname === "/dashboard" && activeTab === "recording",
    },
  ];

  if (pathname.startsWith("/dashboard/external-chat")) {
    return (
      <div className="h-[100dvh] w-full overflow-hidden bg-background text-foreground font-sans">
        {children}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans select-none antialiased">
      {/* HEADER */}
      <header className="h-16 px-3 sm:px-6 shrink-0 flex items-center justify-between gap-3 border-b border-border bg-card/80 backdrop-blur-md sticky top-0 z-40 transition-colors">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <Button
            variant="ghost"
            size="icon"
            className="rounded-xl h-9 w-9 sm:h-10 sm:w-10 shrink-0 text-muted-foreground hover:text-foreground hover:bg-muted"
            onClick={() => setIsSidebarCollapsed((prev) => !prev)}
            aria-label="Toggle menu"
          >
            <Menu className="h-5 w-5" />
          </Button>

          {/* Brand Logo */}
          <div
            className="flex items-center gap-2.5 cursor-pointer min-w-0 group"
            onClick={() => router.push("/dashboard")}
          >
            <div className="h-9 w-9 shrink-0 rounded-xl bg-gradient-to-tr from-blue-700 to-blue-500 flex items-center justify-center shadow-md shadow-blue-500/20 group-hover:scale-105 transition-transform">
              <Video className="h-5 w-5 text-white fill-white" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-base sm:text-lg font-bold tracking-tight text-foreground font-sans leading-none flex items-center gap-1.5">
                AIConnect
                <span className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider bg-blue-600/10 text-blue-600 dark:text-blue-400 rounded-md">
                  Pro
                </span>
              </span>
              <span className="hidden sm:inline text-[11px] text-muted-foreground font-medium tracking-tight mt-0.5">
                Intelligent Collaboration
              </span>
            </div>
          </div>
        </div>

        {/* Header Right Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Live Clock Pill */}
          {timeString && (
            <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-muted/60 border border-border text-xs font-medium text-muted-foreground mr-1">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>{timeString}</span>
            </div>
          )}

          <ThemeToggle />

          <Button
            variant="ghost"
            size="icon"
            className="rounded-xl h-9 w-9 text-muted-foreground hover:text-foreground hover:bg-muted"
            onClick={() => router.push("/dashboard/external-chat")}
            title="Team Chat"
            aria-label="Chat"
          >
            <MessageSquare className="h-4 w-4" />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="rounded-xl h-9 w-9 text-muted-foreground hover:text-foreground hover:bg-muted"
            onClick={() => router.push("/dashboard/settings")}
            title="Settings"
            aria-label="Settings"
          >
            <Settings className="h-4 w-4" />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="rounded-xl h-9 w-9 text-muted-foreground hover:text-foreground hover:bg-muted"
            onClick={() => router.push("/dashboard/help")}
            title="Help & Support"
            aria-label="Help"
          >
            <HelpCircle className="h-4 w-4" />
          </Button>

          <div className="h-5 w-[1px] bg-border mx-1 hidden sm:block" />

          <div className="flex items-center pl-1">
            <UserButton afterSignOutUrl="/" />
          </div>
        </div>
      </header>

      {/* BODY */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* SIDEBAR (desktop/tablet) */}
        <aside
          className={cn(
            "hidden md:flex border-r border-border shrink-0 bg-card flex-col py-4 transition-all duration-300 ease-in-out shadow-xs",
            isSidebarCollapsed ? "w-[72px]" : "w-64"
          )}
        >
          <div className="px-3 mb-2">
            {!isSidebarCollapsed ? (
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider px-3 pb-1">
                Workspace
              </p>
            ) : (
              <div className="h-4" />
            )}
          </div>

          <nav className="flex-1 px-3 space-y-1.5 overflow-y-auto">
            {menuItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => router.push(item.href)}
                  className={cn(
                    "w-full flex items-center transition-all duration-200 rounded-xl h-11 px-3.5 gap-3.5 text-left relative group",
                    item.isActive
                      ? "bg-blue-600 text-white font-semibold shadow-sm shadow-blue-600/30"
                      : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                  )}
                  title={isSidebarCollapsed ? item.label : undefined}
                >
                  <Icon
                    className={cn(
                      "h-5 w-5 shrink-0 transition-transform group-hover:scale-105",
                      item.isActive ? "text-white" : "text-muted-foreground group-hover:text-foreground"
                    )}
                  />
                  {!isSidebarCollapsed && (
                    <div className="flex-1 flex items-center justify-between min-w-0">
                      <span className="text-sm font-medium tracking-tight truncate">
                        {item.label}
                      </span>
                      {item.badge && (
                        <span
                          className={cn(
                            "text-[10px] font-semibold px-2 py-0.5 rounded-full tracking-wide",
                            item.isActive
                              ? "bg-white/20 text-white"
                              : "bg-blue-500/10 text-blue-600 dark:text-blue-400"
                          )}
                        >
                          {item.badge}
                        </span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Quick link at bottom */}
          <div className="mt-auto px-3 pt-3 border-t border-border/80">
            {!isSidebarCollapsed ? (
              <div className="p-3 rounded-xl bg-muted/40 border border-border/60">
                <p className="text-xs font-semibold text-foreground">AI Studio Ready</p>
                <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">
                  Conduct automated interviews & generate reports.
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full mt-2.5 h-7 text-xs font-medium border-border"
                  onClick={() => router.push("/dashboard/interview")}
                >
                  Open Studio
                </Button>
              </div>
            ) : (
              <div className="flex justify-center">
                <Button
                  size="icon"
                  variant="ghost"
                  className="rounded-xl h-9 w-9 text-muted-foreground hover:text-foreground"
                  onClick={() => router.push("/dashboard/interview")}
                  title="AI Studio"
                >
                  <Sparkles className="h-4 w-4 text-blue-500" />
                </Button>
              </div>
            )}
          </div>
        </aside>

        {/* MOBILE SIDEBAR (drawer) */}
        <div className="md:hidden">
          <div
            className={cn(
              "fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] flex flex-col bg-card border-r border-border shadow-2xl transform transition-transform duration-300 ease-in-out",
              isSidebarCollapsed ? "translate-x-0" : "-translate-x-full"
            )}
          >
            <div className="p-4 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-xl bg-blue-600 flex items-center justify-center text-white">
                  <Video className="h-4 w-4" />
                </div>
                <span className="font-bold text-foreground">AIConnect</span>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-lg"
                onClick={() => setIsSidebarCollapsed(false)}
              >
                <Menu className="h-4 w-4" />
              </Button>
            </div>

            <nav className="flex-1 px-3 py-3 overflow-y-auto space-y-1.5">
              {menuItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      router.push(item.href);
                      setIsSidebarCollapsed(false);
                    }}
                    className={cn(
                      "w-full flex items-center transition-all duration-200 rounded-xl h-11 px-3.5 gap-3.5",
                      item.isActive
                        ? "bg-blue-600 text-white font-semibold"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <Icon className="h-5 w-5 shrink-0" />
                    <span className="text-sm font-medium tracking-tight truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="mt-auto border-t border-border px-4 py-3.5 flex items-center justify-between gap-3 bg-muted/20">
              <div className="flex items-center gap-3">
                <UserButton afterSignOutUrl="/" />
                <span className="text-xs font-medium text-foreground">My Account</span>
              </div>
              <ThemeToggle />
            </div>
          </div>

          {/* Backdrop */}
          {isSidebarCollapsed && (
            <button
              type="button"
              aria-label="Close sidebar"
              className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs"
              onClick={() => setIsSidebarCollapsed(false)}
            />
          )}
        </div>

        {/* MAIN CONTENT AREA */}
        <main className="flex-1 min-w-0 overflow-y-auto bg-background">
          <div className="w-full min-w-0 h-full">{children}</div>
        </main>
      </div>
    </div>
  );
}
