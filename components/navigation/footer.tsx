import Link from "next/link";
import AnimationContainer from "../global/animation-container";
import { Icons } from "../global/icons";
import { TextHoverEffect } from "@/components/ui/text-hover-effect";

const Footer = () => {
  return (
    <footer className="flex flex-col relative items-center justify-center border-t border-border pt-12 pb-8 md:pb-0 px-4 sm:px-6 lg:px-8 w-full max-w-6xl mx-auto lg:pt-24 bg-[radial-gradient(35%_128px_at_50%_0%,theme(backgroundColor.foreground/6%),transparent)]">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-1.5 bg-foreground rounded-full" />

      <div className="grid gap-10 xl:grid-cols-3 xl:gap-8 w-full">
        <AnimationContainer delay={0.1}>
          <div className="flex flex-col items-start justify-start md:max-w-[240px]">
            <Link href="/#home" className="flex items-center gap-2">
              <Icons.logo className="w-7 h-7" />
              <span className="font-heading font-bold text-base text-foreground">
                AIConnect
              </span>
            </Link>
            <p className="text-muted-foreground mt-4 text-sm text-start leading-relaxed">
              AIConnect is your ultimate AI-powered recruitment and collaboration platform, designed to streamline hiring and connect you with top talent effortlessly.
            </p>
          </div>
        </AnimationContainer>

        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 xl:col-span-2">
          <AnimationContainer delay={0.2}>
            <div>
              <h3 className="text-base font-medium text-foreground">Product</h3>
              <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
                <li>
                  <Link href="/#features" className="hover:text-foreground transition-colors">
                    Features
                  </Link>
                </li>
                <li>
                  <Link href="/#process" className="hover:text-foreground transition-colors">
                    How it works
                  </Link>
                </li>
                <li>
                  <Link href="/#pricing" className="hover:text-foreground transition-colors">
                    Pricing
                  </Link>
                </li>
                <li>
                  <Link href="/#testimonials" className="hover:text-foreground transition-colors">
                    Testimonials
                  </Link>
                </li>
              </ul>
            </div>
          </AnimationContainer>

          <AnimationContainer delay={0.3}>
            <div>
              <h3 className="text-base font-medium text-foreground">Workspace</h3>
              <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
                <li>
                  <Link href="/dashboard?tab=overview" className="hover:text-foreground transition-colors">
                    Video Meetings
                  </Link>
                </li>
                <li>
                  <Link href="/dashboard?tab=schedule" className="hover:text-foreground transition-colors">
                    Schedule
                  </Link>
                </li>
                <li>
                  <Link href="/dashboard/interview" className="hover:text-foreground transition-colors">
                    AI Interview
                  </Link>
                </li>
                <li>
                  <Link href="/dashboard/external-chat" className="hover:text-foreground transition-colors">
                    External Chat
                  </Link>
                </li>
              </ul>
            </div>
          </AnimationContainer>

          <AnimationContainer delay={0.4}>
            <div>
              <h3 className="text-base font-medium text-foreground">Resources</h3>
              <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
                <li>
                  <Link href="/blog" className="hover:text-foreground transition-colors">
                    Blog
                  </Link>
                </li>
                <li>
                  <Link href="/help" className="hover:text-foreground transition-colors">
                    Support
                  </Link>
                </li>
                <li>
                  <Link href="/help#faq" className="hover:text-foreground transition-colors">
                    FAQ
                  </Link>
                </li>
              </ul>
            </div>
          </AnimationContainer>

          <AnimationContainer delay={0.5}>
            <div>
              <h3 className="text-base font-medium text-foreground">Company</h3>
              <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
                <li>
                  <Link href="/about" className="hover:text-foreground transition-colors">
                    About Us
                  </Link>
                </li>
                <li>
                  <Link href="/auth/sign-in" className="hover:text-foreground transition-colors">
                    Sign In
                  </Link>
                </li>
                <li>
                  <Link href="/auth/sign-up" className="hover:text-foreground transition-colors">
                    Get Started
                  </Link>
                </li>
              </ul>
            </div>
          </AnimationContainer>
        </div>
      </div>

      <div className="mt-8 border-t border-border/40 pt-5 md:pt-8 md:flex md:items-center md:justify-between w-full">
        <AnimationContainer delay={0.6}>
          <p className="text-sm text-muted-foreground text-center md:text-left">
            &copy; {new Date().getFullYear()} AIConnect INC. All rights reserved.
          </p>
        </AnimationContainer>
      </div>

      <div className="h-52 lg:h-72 hidden md:flex items-center w-full justify-center">
        <TextHoverEffect text="AIConnect" />
      </div>
    </footer>
  );
};

export default Footer;
