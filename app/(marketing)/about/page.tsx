"use client";
import { useRef } from "react";
import Link from "next/link";
import { motion, useScroll, useTransform } from "framer-motion";
import { ChevronDown, ChevronRight, Sparkles, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { HERO, MISSION, VISION, CORE_VALUES, CTA } from "@/constants/about";

function AboutHeroSection() {
  const containerRef = useRef(null);
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, [0, 300], [0, 60]);

  return (
    <section
      ref={containerRef}
      className="relative min-h-[60vh] sm:min-h-[75vh] w-full overflow-hidden bg-background flex items-center justify-center py-14 sm:py-20"
    >
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7 }}
        style={{ y }}
        className="relative z-10 text-center px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto"
      >
        <motion.h1
          className="text-4xl sm:text-6xl lg:text-7xl font-bold mb-5 text-foreground tracking-tight"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.1 }}
        >
          {HERO.title}
        </motion.h1>

        <motion.p
          className="text-base sm:text-xl text-muted-foreground mb-8 leading-relaxed max-w-2xl mx-auto"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.2 }}
        >
          {HERO.subtitle}
        </motion.p>

        <motion.div
          className="flex justify-center mt-8 sm:mt-10"
          animate={{ y: [0, 10, 0] }}
          transition={{ duration: 2, repeat: Number.POSITIVE_INFINITY }}
        >
          <ChevronDown className="w-7 h-7 sm:w-8 sm:h-8 text-primary" />
        </motion.div>
      </motion.div>
    </section>
  );
}

function AboutMissionSection() {
  return (
    <section className="relative py-14 sm:py-24 px-4 sm:px-6 lg:px-8 bg-background overflow-hidden">
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-16 items-center">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            viewport={{ once: true, margin: "-80px" }}
          >
            <h2 className="text-3xl sm:text-5xl font-bold mb-5 text-foreground">
              {MISSION.title}
            </h2>
            <p className="text-base sm:text-lg text-muted-foreground mb-7 leading-relaxed">
              {MISSION.description}
            </p>

            <div className="space-y-4">
              {MISSION.features.map((feature, idx) => {
                const Icon = feature.icon;
                return (
                  <div key={idx} className="flex gap-4">
                    <Icon className="w-6 h-6 text-primary shrink-0 mt-1" />
                    <div>
                      <h3 className="font-semibold text-foreground mb-1">
                        {feature.title}
                      </h3>
                      <p className="text-muted-foreground text-sm">
                        {feature.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.15 }}
            viewport={{ once: true, margin: "-80px" }}
            className="relative rounded-2xl overflow-hidden"
          >
            <div className="w-full bg-card border border-border rounded-2xl p-6 sm:p-8 space-y-5 shadow-sm">
              <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                <Sparkles className="h-3.5 w-3.5" /> Built for Modern Teams
              </div>
              <h3 className="text-xl sm:text-2xl font-semibold text-foreground">
                Unified Video, Chat &amp; AI Interviews
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Replace fragmented hiring tools with real-time meetings, live collaborative coding, encrypted team chat, and adaptive AI candidate evaluation in one workspace.
              </p>
              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="rounded-xl border border-border/70 bg-background/60 p-3">
                  <p className="text-xl font-bold text-foreground">Real-Time</p>
                  <p className="text-xs text-muted-foreground">LiveKit rooms &amp; notes</p>
                </div>
                <div className="rounded-xl border border-border/70 bg-background/60 p-3">
                  <p className="text-xl font-bold text-foreground">Adaptive AI</p>
                  <p className="text-xs text-muted-foreground">Dynamic follow-ups</p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

function AboutVisionSection() {
  return (
    <section className="relative py-14 sm:py-24 px-4 sm:px-6 lg:px-8 bg-card/30 overflow-hidden">
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-16 items-center">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            viewport={{ once: true, margin: "-80px" }}
            className="relative rounded-2xl overflow-hidden order-2 lg:order-1"
          >
            <div className="w-full bg-card border border-border rounded-2xl p-6 sm:p-8 space-y-5 shadow-sm">
              <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="h-3.5 w-3.5" /> Privacy &amp; Trust First
              </div>
              <h3 className="text-xl sm:text-2xl font-semibold text-foreground">
                Human Judgment, Augmented by AI
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Every candidate conversation, structured rubric, and score summary stays transparent, auditable, and exportable for your hiring team.
              </p>
              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="rounded-xl border border-border/70 bg-background/60 p-3">
                  <p className="text-xl font-bold text-foreground">E2EE Chat</p>
                  <p className="text-xs text-muted-foreground">Browser WebCrypto keys</p>
                </div>
                <div className="rounded-xl border border-border/70 bg-background/60 p-3">
                  <p className="text-xl font-bold text-foreground">PDF Reports</p>
                  <p className="text-xs text-muted-foreground">Instant score exports</p>
                </div>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.15 }}
            viewport={{ once: true, margin: "-80px" }}
            className="order-1 lg:order-2"
          >
            <h2 className="text-3xl sm:text-5xl font-bold mb-5 text-foreground">
              {VISION.title}
            </h2>
            <p className="text-base sm:text-lg text-muted-foreground mb-7 leading-relaxed">
              {VISION.description}
            </p>

            <div className="space-y-4">
              {VISION.features.map((feature, idx) => {
                const Icon = feature.icon;
                return (
                  <div key={idx} className="flex gap-4">
                    <Icon className="w-6 h-6 text-primary shrink-0 mt-1" />
                    <div>
                      <h3 className="font-semibold text-foreground mb-1">
                        {feature.title}
                      </h3>
                      <p className="text-muted-foreground text-sm">
                        {feature.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

function AboutCoreValuesSection() {
  return (
    <section className="relative py-14 sm:py-24 px-4 sm:px-6 lg:px-8 bg-background">
      <div className="max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
          viewport={{ once: true, margin: "-80px" }}
          className="text-center mb-10 sm:mb-14"
        >
          <h2 className="text-3xl sm:text-5xl font-bold mb-4 text-foreground">
            Our Core Values
          </h2>
          <p className="text-base sm:text-lg text-muted-foreground">
            Principles that guide everything we do
          </p>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
          {CORE_VALUES.map((value, index) => {
            const Icon = value.icon;
            return (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.08 }}
                viewport={{ once: true, margin: "-50px" }}
                whileHover={{ y: -6, transition: { duration: 0.25 } }}
                className="group relative"
              >
                <div className="absolute inset-0 bg-primary rounded-xl blur-xl opacity-0 group-hover:opacity-10 transition-opacity duration-300" />
                <Card className="relative border border-border bg-card backdrop-blur-md p-5 sm:p-6 h-full hover:border-primary/50 transition-colors">
                  <div className="inline-flex items-center p-3 rounded-lg bg-secondary mb-4 w-fit">
                    <Icon className="w-5 h-5 text-primary mr-2.5 shrink-0" />
                    <h3 className="text-lg font-semibold text-foreground">
                      {value.title}
                    </h3>
                  </div>

                  <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                    {value.description}
                  </p>
                </Card>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function FAQSection() {
  return (
    <section className="relative py-14 sm:py-24 px-4 sm:px-6 lg:px-8 bg-card/30">
      <div className="max-w-4xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
          viewport={{ once: true, margin: "-80px" }}
          className="text-center mb-10"
        >
          <h2 className="text-3xl sm:text-5xl font-bold mb-4 text-foreground">
            Frequently Asked Questions
          </h2>
          <p className="text-base sm:text-lg text-muted-foreground">
            Have questions? We&apos;re here to help.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.15 }}
          viewport={{ once: true, margin: "-80px" }}
          className="bg-card border border-border rounded-2xl p-5 sm:p-8 backdrop-blur-md"
        >
          <p className="text-sm sm:text-base text-muted-foreground mb-6">
            Have more questions? Visit our complete FAQ page for detailed
            answers and support resources.
          </p>

          <Button asChild className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-6 rounded-full inline-flex items-center gap-2">
            <Link href="/help#faq">
              View Full FAQ <ChevronRight className="w-4 h-4" />
            </Link>
          </Button>
        </motion.div>
      </div>
    </section>
  );
}

function CTASection() {
  return (
    <section className="relative py-14 sm:py-24 px-4 sm:px-6 lg:px-8 overflow-hidden">
      <div className="absolute inset-0">
        <div className="absolute inset-0 bg-background" />
        <motion.div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 sm:w-96 h-72 sm:h-96 bg-primary rounded-full blur-3xl opacity-10"
          animate={{
            scale: [1, 1.1, 1],
            opacity: [0.05, 0.15, 0.05],
          }}
          transition={{ duration: 8, repeat: Number.POSITIVE_INFINITY }}
        />
      </div>

      <div className="relative z-10 max-w-3xl mx-auto text-center">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
          viewport={{ once: true, margin: "-80px" }}
        >
          <h2 className="text-3xl sm:text-5xl lg:text-6xl font-bold mb-5 text-foreground">
            {CTA.heading}
          </h2>
          <p className="text-base sm:text-xl text-muted-foreground mb-8 sm:mb-10 leading-relaxed">
            {CTA.description}
          </p>

          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center">
            <Button
              asChild
              size="lg"
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-8 rounded-full shadow-lg"
            >
              <Link href="/auth/sign-up">{CTA.primaryButtonText}</Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-border text-foreground hover:bg-secondary backdrop-blur-md font-semibold px-8 rounded-full bg-transparent"
            >
              <Link href="/dashboard?tab=schedule">{CTA.secondaryButtonText}</Link>
            </Button>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

export default function AboutPage() {
  return (
    <div className="w-full min-h-screen bg-background overflow-x-clip">
      <AboutHeroSection />
      <AboutMissionSection />
      <AboutVisionSection />
      <AboutCoreValuesSection />
      <FAQSection />
      <CTASection />
    </div>
  );
}
