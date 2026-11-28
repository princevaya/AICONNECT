"use client";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { NAV_LINKS } from "@/constants/navigation";
import { SignedIn, SignedOut, UserButton } from "@clerk/nextjs";
import { LucideIcon, Menu } from "lucide-react";
import Link from "next/link";
import React, { useState } from "react";
import ThemeToggle from "./theme-toggle";

const MobileNavbar = () => {
  const [isOpen, setIsOpen] = useState<boolean>(false);

  const handleClose = () => {
    setIsOpen(false);
  };

  return (
    <div className="flex lg:hidden items-center justify-end gap-1.5">
      <ThemeToggle />
      <Sheet open={isOpen} onOpenChange={setIsOpen}>
        <SheetTrigger asChild>
          <Button
            size="icon"
            variant="ghost"
            className="h-9 w-9"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </Button>
        </SheetTrigger>
        <SheetContent
          side="right"
          className="w-[88vw] max-w-sm overflow-y-auto px-5 pb-6 pt-4"
        >
          <SheetHeader className="p-0 pb-3 border-b border-border/60 text-left">
            <SheetTitle className="text-base font-bold font-heading">
              <Link href="/#home" onClick={handleClose}>
                AiConnect
              </Link>
            </SheetTitle>
          </SheetHeader>
          <div className="flex flex-col items-start w-full pt-2">
            <div className="flex items-center justify-between w-full gap-2">
              <SignedIn>
                <Link
                  href="/dashboard"
                  className={buttonVariants({
                    variant: "outline",
                    className: "flex-1 h-10",
                  })}
                  onClick={handleClose}
                >
                  Dashboard
                </Link>
                <div className="flex items-center justify-center p-1">
                  <UserButton />
                </div>
              </SignedIn>
              <SignedOut>
                <Link
                  href="/auth/sign-in"
                  className={buttonVariants({
                    variant: "outline",
                    className: "flex-1 h-10",
                  })}
                  onClick={handleClose}
                >
                  Sign In
                </Link>
                <Link
                  href="/auth/sign-up"
                  className={buttonVariants({ className: "flex-1 h-10" })}
                  onClick={handleClose}
                >
                  Sign Up
                </Link>
              </SignedOut>
            </div>
            <ul className="flex flex-col items-start w-full mt-4">
              <Accordion type="single" collapsible className="w-full!">
                {NAV_LINKS.map((link) => (
                  <AccordionItem
                    key={link.title}
                    value={link.title}
                    className="last:border-none"
                  >
                    {link.menu ? (
                      <>
                        <AccordionTrigger className="py-3.5 text-base">
                          {link.title}
                        </AccordionTrigger>
                        <AccordionContent>
                          <ul className={cn("w-full space-y-1")}>
                            {link.menu.map((menuItem) => (
                              <ListItem
                                key={menuItem.title}
                                title={menuItem.title}
                                href={menuItem.href}
                                icon={menuItem.icon}
                                onClick={handleClose}
                              >
                                {menuItem.tagline}
                              </ListItem>
                            ))}
                          </ul>
                        </AccordionContent>
                      </>
                    ) : (
                      <Link
                        href={link.href}
                        onClick={handleClose}
                        className="flex items-center w-full py-3.5 text-base font-medium text-muted-foreground hover:text-foreground transition-colors"
                      >
                        <span>{link.title}</span>
                      </Link>
                    )}
                  </AccordionItem>
                ))}
              </Accordion>
            </ul>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
};

// Updated ListItem to accept onClick and spread it to the Link
const ListItem = React.forwardRef<
  React.ElementRef<"a">,
  React.ComponentPropsWithoutRef<"a"> & { title: string; icon: LucideIcon }
>(({ className, title, href, icon: Icon, children, ...props }, ref) => {
  return (
    <li>
      <Link
        href={href!}
        ref={ref}
        className={cn(
          "block select-none space-y-1 rounded-lg p-3 leading-none no-underline outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground",
          className
        )}
        {...props} // Spreads onClick prop here
      >
        <div className="flex items-center space-x-2 text-foreground">
          <Icon className="h-4 w-4" />
          <h6 className="text-sm leading-none!">{title}</h6>
        </div>
        <p
          title={children! as string}
          className="line-clamp-1 text-sm leading-snug text-muted-foreground"
        >
          {children}
        </p>
      </Link>
    </li>
  );
});
ListItem.displayName = "ListItem";

export default MobileNavbar;
