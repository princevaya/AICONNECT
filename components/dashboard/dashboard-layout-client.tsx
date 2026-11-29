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
  X,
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
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [timeString, setTimeString] = useState("");

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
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
      label: "Meeting",
      icon: Video,
      href: "/dashboard?tab=overview",
      isActive: pathname === "/dashboard" && activeTab === "overview",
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
      label: "Chat",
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
    },
    {
      id: "recording",
      label: "Recording",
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
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans select-none">
      {/* HEADER */}
      <header className="h-14 sm:h-16 px-2.5 sm:px-4 shrink-0 flex items-center justify-between gap-2 border-b bg-background/95 text-foreground backdrop-blur sticky top-0 z-40">
        <div className="flex items-center gap-1 sm:gap-2 min-w-0">
          <Button
            variant="ghost"
            size="icon"
            className="rounded-full h-9 w-9 sm:h-10 sm:w-10 shrink-0 hover:bg-muted md:hidden"
            onClick={() => setIsMobileDrawerOpen((prev) => !prev)}
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="hidden md:inline-flex rounded-full h-10 w-10 shrink-0 hover:bg-muted"
            onClick={() => setIsSidebarCollapsed((prev) => !prev)}
            aria-label="Toggle sidebar"
          >
            <Menu className="h-5 w-5" />
          </Button>

          <div
            className="flex items-center gap-1.5 sm:gap-2 ml-0.5 sm:ml-1 cursor-pointer min-w-0"
            onClick={() => router.push("/dashboard")}
          >
            <div className="h-8 w-8 sm:h-9 sm:w-9 shrink-0 rounded-lg bg-yellow-500 flex items-center justify-center shadow-sm">
              <Video className="h-4 w-4 sm:h-5 sm:w-5 text-white fill-white" />
            </div>
            <span className="text-base sm:text-xl font-semibold tracking-tight text-foreground/90 font-sans truncate">
              AIConnect{" "}
              <span className="hidden sm:inline text-muted-foreground/60 font-light text-base">
                Meet
              </span>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
          {timeString ? (
            <span className="hidden lg:inline-flex items-center text-xs sm:text-sm text-muted-foreground mr-2 tabular-nums">
              {timeString}
            </span>
          ) : null}
          <ThemeToggle />
          <Button
            variant="ghost"
            size="icon"
            className="rounded-full h-9 w-9 sm:h-10 sm:w-10 text-muted-foreground hover:text-foreground"
            onClick={() => router.push("/dashboard/help")}
            title="Help"
            aria-label="Help"
          >
            <HelpCircle className="h-4 w-4 sm:h-5 sm:w-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="rounded-full h-9 w-9 sm:h-10 sm:w-10 text-muted-foreground hover:text-foreground"
            onClick={() => router.push("/dashboard/external-chat")}
            title="Chat"
            aria-label="Chat"
          >
            <MessageSquare className="h-4 w-4 sm:h-5 sm:w-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="rounded-full h-9 w-9 sm:h-10 sm:w-10 text-muted-foreground hover:text-foreground"
            onClick={() => router.push("/dashboard/settings")}
            title="Settings"
            aria-label="Settings"
          >
            <Settings className="h-4 w-4 sm:h-5 sm:w-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="hidden sm:inline-flex rounded-full h-10 w-10 text-muted-foreground hover:text-foreground mr-1"
            onClick={() => router.push("/dashboard")}
            title="Dashboard"
            aria-label="Dashboard"
          >
            <LayoutGrid className="h-5 w-5" />
          </Button>
        </div>
      </header>

      {/* BODY */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* SIDEBAR (desktop/tablet) */}
        <aside
          className={cn(
            "hidden md:flex border-r shrink-0 bg-background flex-col py-3 transition-all duration-300 ease-in-out",
            isSidebarCollapsed ? "w-[72px]" : "w-64"
          )}
        >
          <nav className="flex-1 px-2 space-y-1 overflow-y-auto">
            {menuItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => router.push(item.href)}
                  className={cn(
                    "w-full flex items-center transition-all duration-200 rounded-full h-12 px-4 gap-4",
                    item.isActive
                      ? "bg-primary/10 text-primary font-medium"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                  title={isSidebarCollapsed ? item.label : undefined}
                >
                  <Icon className={cn("h-5 w-5 shrink-0", item.isActive && "stroke-[2.5px]")} />
                  {!isSidebarCollapsed && (
                    <span className="text-sm font-sans tracking-wide truncate">{item.label}</span>
                  )}
                </button>
              );
            })}
          </nav>
          <div className="mt-auto px-2 pb-2 pt-4 flex justify-center w-full">
            <UserButton afterSignOutUrl="/" />
          </div>
        </aside>

        {/* MOBILE SIDEBAR (drawer) */}
        <div className={cn("md:hidden fixed inset-0 z-50 transition", isMobileDrawerOpen ? "pointer-events-auto" : "pointer-events-none")}>
          <button
            type="button"
            aria-label="Close sidebar"
            className={cn(
              "fixed inset-0 bg-black/40 transition-opacity duration-300",
              isMobileDrawerOpen ? "opacity-100" : "opacity-0"
            )}
            onClick={() => setIsMobileDrawerOpen(false)}
          />
          <div
            className={cn(
              "fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] flex flex-col bg-background border-r shadow-xl transform transition-transform duration-300 ease-in-out",
              isMobileDrawerOpen ? "translate-x-0" : "-translate-x-full"
            )}
          >
            <div className="flex items-center justify-between px-4 h-14 border-b">
              <div className="flex items-center gap-2">
                <div className="h-7 w-7 rounded-lg bg-yellow-500 flex items-center justify-center">
                  <Video className="h-4 w-4 text-white fill-white" />
                </div>
                <span className="text-base font-semibold tracking-tight">AIConnect</span>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-full"
                onClick={() => setIsMobileDrawerOpen(false)}
                aria-label="Close navigation menu"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <nav className="flex-1 px-3 py-3 overflow-y-auto space-y-1">
              {menuItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      router.push(item.href);
                      setIsMobileDrawerOpen(false);
                    }}
                    className={cn(
                      "w-full flex items-center transition-all duration-200 rounded-full h-12 px-4 gap-4",
                      item.isActive
                        ? "bg-primary/10 text-primary font-medium"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                    title={item.label}
                  >
                    <Icon className="h-5 w-5 shrink-0" />
                    <span className="text-sm font-sans tracking-wide truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="mt-auto border-t px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <UserButton afterSignOutUrl="/" />
                <span className="text-sm font-medium text-foreground truncate">Account</span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  router.push("/dashboard/settings");
                  setIsMobileDrawerOpen(false);
                }}
              >
                Settings
              </Button>
            </div>
          </div>
        </div>

        {/* MAIN PANEL */}
        <main className="flex-1 min-w-0 overflow-y-auto bg-background/50">
          <div className="w-full min-w-0 h-full">{children}</div>
        </main>
      </div>
    </div>
  );
}
