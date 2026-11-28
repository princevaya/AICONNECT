import { ComponentPropsWithoutRef, ReactNode } from "react";
import { ArrowRightIcon } from "@radix-ui/react-icons";
import Link from "next/link";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  CalendarIcon,
  Link2Icon,
  SearchIcon,
  WaypointsIcon,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "./card";
import { Input } from "./input";
import { Command } from "./command";
import { Label } from "./label";
import { Calendar } from "./calendar";
import Integrations from "./integrations";

export const CARDS = [
  {
    Icon: Link2Icon,
    name: "Schedule Meetings",
    description:
      "Launch AI-assisted meetings with agendas, notes, and action items.",
    href: "/dashboard?tab=schedule",
    cta: "Open Schedule",
    className: "col-span-1 md:col-span-1 lg:col-span-1",
    background: (
      <Card className="absolute top-6 left-4 right-4 sm:left-8 sm:right-auto sm:w-[88%] origin-top rounded-md transition-all duration-300 ease-out mask-[linear-gradient(to_top,transparent_10%,#000_100%)] group-hover:scale-105 border border-border">
        <CardHeader className="p-4">
          <CardTitle className="text-sm sm:text-base">AI Meeting Room</CardTitle>
          <CardDescription className="text-xs">
            Spin up an AI-assisted meeting space for your team or clients.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 pt-0">
          <Label className="text-xs">Name your session</Label>
          <Input
            type="text"
            readOnly
            placeholder="e.g., Quarterly Planning Sync..."
            className="mt-1 w-full text-xs focus-visible:ring-0 focus-visible:ring-transparent"
          />
        </CardContent>
      </Card>
    ),
  },
  {
    Icon: SearchIcon,
    name: "Find Conversations",
    description: "Search and manage your meeting notes with AI assistance.",
    href: "/dashboard/external-chat",
    cta: "Explore Chat",
    className: "col-span-1 md:col-span-2 lg:col-span-2",
    background: (
      <Command className="absolute right-3 sm:right-8 top-6 w-[90%] sm:w-[72%] origin-top translate-x-0 border border-border transition-all duration-300 ease-out mask-[linear-gradient(to_top,transparent_35%,#000_100%)] lg:group-hover:-translate-x-6 p-2">
        <Input readOnly placeholder="Search teammates or meetings..." className="text-xs" />
        <div className="mt-1 cursor-pointer text-xs sm:text-sm">
          <div className="px-3 py-1.5 hover:bg-muted rounded-md truncate">
            aiconnect.io/meeting/product-sync
          </div>
          <div className="px-3 py-1.5 hover:bg-muted rounded-md truncate">
            aiconnect.io/team/sarah-pm
          </div>
          <div className="px-3 py-1.5 hover:bg-muted rounded-md truncate">
            aiconnect.io/session/tech-lead
          </div>
          <div className="px-3 py-1.5 hover:bg-muted rounded-md truncate">
            aiconnect.io/notes/frontend-demo
          </div>
        </div>
      </Command>
    ),
  },
  {
    Icon: WaypointsIcon,
    name: "AI Integration Hub",
    description:
      "Connect calendars, docs, and task tools for seamless meeting workflows.",
    href: "/dashboard",
    cta: "Launch Workspace",
    className: "col-span-1 md:col-span-2 lg:col-span-2 max-w-full overflow-hidden",
    background: (
      <Integrations className="absolute inset-x-0 top-2 h-56 sm:h-72 w-full border-none p-4 sm:p-8 transition-all duration-300 ease-out mask-[linear-gradient(to_top,transparent_15%,#000_100%)] group-hover:scale-105" />
    ),
  },
  {
    Icon: CalendarIcon,
    name: "Meeting Calendar",
    description: "Schedule and manage your AI-assisted meetings efficiently.",
    className: "col-span-1 md:col-span-1 lg:col-span-1",
    href: "/dashboard?tab=schedule",
    cta: "Schedule Now",
    background: (
      <Calendar
        mode="single"
        selected={new Date(2022, 4, 11, 0, 0, 0)}
        className="absolute right-2 sm:right-3 top-6 scale-90 sm:scale-95 origin-top-right rounded-md border border-border bg-card transition-all duration-300 ease-out mask-[linear-gradient(to_top,transparent_35%,#000_100%)] group-hover:scale-100"
      />
    ),
  },
];

interface BentoGridProps extends ComponentPropsWithoutRef<"div"> {
  children: ReactNode;
  className?: string;
}

interface BentoCardProps extends ComponentPropsWithoutRef<"div"> {
  name: string;
  className: string;
  background: ReactNode;
  Icon: React.ElementType;
  description: string;
  href: string;
  cta: string;
}

const BentoGrid = ({ children, className, ...props }: BentoGridProps) => {
  return (
    <div
      className={cn(
        "grid w-full auto-rows-[19rem] sm:auto-rows-[22rem] grid-cols-1 md:grid-cols-3 gap-4",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};

const BentoCard = ({
  name,
  className,
  background,
  Icon,
  description,
  href,
  cta,
  ...props
}: BentoCardProps) => (
  <div
    key={name}
    className={cn(
      "group relative col-span-1 flex flex-col justify-between overflow-hidden rounded-xl",
      "bg-card [box-shadow:0_0_0_1px_rgba(0,0,0,.04),0_2px_4px_rgba(0,0,0,.05),0_12px_24px_rgba(0,0,0,.05)]",
      "dark:[box-shadow:0_-20px_80px_-20px_#ffffff1f_inset] dark:border dark:border-white/10",
      className
    )}
    {...props}
  >
    <div className="pointer-events-none">{background}</div>
    <div className="relative z-10 mt-auto bg-linear-to-t from-card via-card/95 to-transparent p-4 pt-10">
      <div className="pointer-events-none flex transform-gpu flex-col gap-1 transition-all duration-300 lg:group-hover:-translate-y-8">
        <Icon className="h-9 w-9 sm:h-11 sm:w-11 origin-left transform-gpu text-foreground/80 transition-all duration-300 ease-in-out group-hover:scale-75" />
        <h3 className="text-lg sm:text-xl font-semibold text-foreground">
          {name}
        </h3>
        <p className="max-w-lg text-sm text-muted-foreground">{description}</p>
      </div>

      <div className="mt-2 flex w-full items-center lg:hidden">
        <Button variant="link" asChild size="sm" className="p-0 h-auto">
          <Link href={href}>
            {cta}
            <ArrowRightIcon className="ms-2 h-4 w-4 rtl:rotate-180" />
          </Link>
        </Button>
      </div>
    </div>

    <div
      className={cn(
        "pointer-events-none absolute bottom-0 z-20 hidden w-full translate-y-10 transform-gpu flex-row items-center p-4 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 lg:flex"
      )}
    >
      <Button
        variant="link"
        asChild
        size="sm"
        className="pointer-events-auto p-0"
      >
        <Link href={href}>
          {cta}
          <ArrowRightIcon className="ms-2 h-4 w-4 rtl:rotate-180" />
        </Link>
      </Button>
    </div>

    <div className="pointer-events-none absolute inset-0 transform-gpu transition-all duration-300 group-hover:bg-black/3 group-hover:dark:bg-neutral-800/10" />
  </div>
);

export { BentoCard, BentoGrid };
