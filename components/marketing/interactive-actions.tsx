"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { copyToClipboard } from "@/lib/utils";
import { ArrowRight, Check, PenSquare, Share2 } from "lucide-react";

/**
 * Interactive newsletter subscription form for marketing digest cards.
 */
export function NewsletterSubscribeForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const normalized = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
      setError("Please enter a valid email address.");
      return;
    }
    setError("");
    setSubscribed(true);
    setEmail("");
  };

  if (subscribed) {
    return (
      <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
        <Check className="h-4 w-4 shrink-0" />
        <span>You&apos;re subscribed to monthly AIConnect field notes.</span>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <div className="flex flex-col gap-3 sm:flex-row">
        <Input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="your@email.com"
          className="h-11 sm:h-12"
          aria-label="Email address"
        />
        <Button type="submit" className="h-11 sm:h-12 gap-2 shrink-0">
          Join list
          <PenSquare className="h-4 w-4" />
        </Button>
      </div>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </form>
  );
}

/**
 * Copies the current page URL with inline feedback.
 */
export function ShareInsightButton() {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    if (!url) return;
    const ok = await copyToClipboard(url);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <Button
      type="button"
      variant="ghost"
      onClick={() => void handleShare()}
      className="gap-2 text-muted-foreground"
    >
      {copied ? "Link copied" : "Share insight"}
      {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Share2 className="h-4 w-4" />}
    </Button>
  );
}

/**
 * Interactive support concierge form for the public Help Center.
 */
export function HelpConciergeForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [topic, setTopic] = useState("General question");
  const [details, setDetails] = useState("");
  const [updates, setUpdates] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || !details.trim()) {
      setError("Please fill in your name, a valid work email, and request details.");
      return;
    }
    setError("");
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <div className="space-y-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-sm">
        <div className="flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-300">
          <Check className="h-4 w-4" />
          Request logged for {topic}
        </div>
        <p className="text-muted-foreground">
          Thanks {name}! Our team will follow up at <span className="font-medium text-foreground">{email}</span> within one business day.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setSubmitted(false);
            setDetails("");
          }}
        >
          Send another request
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="help-name">Full name</Label>
          <Input
            id="help-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Alex Mercer"
            className="mt-1"
          />
        </div>
        <div>
          <Label htmlFor="help-email">Work email</Label>
          <Input
            id="help-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="alex@studio.com"
            className="mt-1"
          />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="help-company">Company</Label>
          <Input
            id="help-company"
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            placeholder="Studio North"
            className="mt-1"
          />
        </div>
        <div>
          <Label htmlFor="help-topic">Topic</Label>
          <div className="relative mt-1">
            <select
              id="help-topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option>General question</option>
              <option>Technical issue</option>
              <option>Billing</option>
              <option>Security</option>
              <option>Beta programs</option>
            </select>
          </div>
        </div>
      </div>
      <div>
        <Label htmlFor="help-details">Details</Label>
        <Textarea
          id="help-details"
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder="Share relevant links, timelines, or context so we can respond faster."
          className="mt-1 min-h-28"
        />
      </div>
      <div className="flex items-start gap-3 text-sm text-muted-foreground">
        <input
          type="checkbox"
          id="help-updates"
          checked={updates}
          onChange={(e) => setUpdates(e.target.checked)}
          className="mt-1 h-4 w-4 shrink-0"
        />
        <Label htmlFor="help-updates" className="cursor-pointer leading-snug">
          Keep me posted about launches and webinars
        </Label>
      </div>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
      <Button type="submit" className="w-full gap-2">
        Submit request
        <ArrowRight className="h-4 w-4" />
      </Button>
    </form>
  );
}
