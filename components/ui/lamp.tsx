"use client";
import React from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export function LampDemo() {
  return (
    <LampContainer>
      <motion.h1
        initial={{ opacity: 0.5, y: 100 }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{
          delay: 0.3,
          duration: 0.8,
          ease: "easeInOut",
        }}
        className="mt-8 bg-linear-to-br from-slate-300 to-slate-500 py-4 bg-clip-text text-center text-4xl font-medium tracking-tight text-transparent md:text-7xl"
      >
        Build lamps <br /> the right way
      </motion.h1>
    </LampContainer>
  );
}

export const LampContainer = ({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) => {
  return (
    <div
      className={cn(
        "relative flex min-h-[26rem] sm:min-h-[34rem] lg:min-h-[42rem] flex-col items-center justify-center overflow-hidden bg-transparent w-full rounded-md z-0 py-14 sm:py-20",
        className
      )}
    >
      <div className="pointer-events-none absolute inset-0 flex w-full items-start justify-center isolate z-0 pt-10 sm:pt-14">
        <motion.div
          initial={{ opacity: 0.5, width: "10rem" }}
          whileInView={{ opacity: 1, width: "min(28rem, 48vw)" }}
          transition={{
            delay: 0.3,
            duration: 0.8,
            ease: "easeInOut",
          }}
          style={{
            backgroundImage: `conic-gradient(var(--conic-position), var(--tw-gradient-stops))`,
          }}
          className="absolute right-1/2 h-44 sm:h-56 overflow-visible bg-gradient-conic from-purple-500 via-transparent to-transparent text-white [--conic-position:from_70deg_at_center_top]"
        >
          <div className="absolute w-full left-0 bg-background h-32 sm:h-40 bottom-0 z-20 mask-[linear-gradient(to_top,white,transparent)]" />
          <div className="absolute w-24 sm:w-40 h-full left-0 bg-background bottom-0 z-20 mask-[linear-gradient(to_right,white,transparent)]" />
        </motion.div>
        <motion.div
          initial={{ opacity: 0.5, width: "10rem" }}
          whileInView={{ opacity: 1, width: "min(28rem, 48vw)" }}
          transition={{
            delay: 0.3,
            duration: 0.8,
            ease: "easeInOut",
          }}
          style={{
            backgroundImage: `conic-gradient(var(--conic-position), var(--tw-gradient-stops))`,
          }}
          className="absolute left-1/2 h-44 sm:h-56 bg-gradient-conic from-transparent via-transparent to-purple-500 text-white [--conic-position:from_290deg_at_center_top]"
        >
          <div className="absolute w-24 sm:w-40 h-full right-0 bg-background bottom-0 z-20 mask-[linear-gradient(to_left,white,transparent)]" />
          <div className="absolute w-full right-0 bg-background h-32 sm:h-40 bottom-0 z-20 mask-[linear-gradient(to_top,white,transparent)]" />
        </motion.div>
        <div className="absolute top-28 sm:top-36 h-36 w-full bg-background/80 blur-2xl" />
        <div className="absolute top-12 sm:top-16 z-30 h-28 sm:h-36 w-[min(24rem,70vw)] rounded-full bg-purple-500/40 blur-3xl" />
        <motion.div
          initial={{ width: "6rem" }}
          whileInView={{ width: "min(16rem, 50vw)" }}
          transition={{
            delay: 0.3,
            duration: 0.8,
            ease: "easeInOut",
          }}
          className="absolute top-14 sm:top-18 z-30 h-24 sm:h-32 rounded-full bg-purple-400/50 blur-2xl"
        />
        <motion.div
          initial={{ width: "10rem" }}
          whileInView={{ width: "min(30rem, 80vw)" }}
          transition={{
            delay: 0.3,
            duration: 0.8,
            ease: "easeInOut",
          }}
          className="absolute top-12 sm:top-16 z-40 h-0.5 bg-purple-400"
        />
      </div>

      <div className="relative z-50 flex mt-14 sm:mt-20 flex-col items-center px-4 sm:px-6 w-full">
        {children}
      </div>
    </div>
  );
};
