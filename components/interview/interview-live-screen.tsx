"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Loader2,
  Mic,
  MicOff,
  Phone,
  Radio,
  Send,
  User,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { InterviewEvaluation } from "@/lib/interview-types";
import Webcam from "react-webcam";

type LiveInterviewPayload = {
  sessionId: string;
  candidateName: string;
  jobRole: string;
  questions: string[];
};

type InterviewSessionResponse = {
  session?: {
    id: string;
    candidateName: string;
    jobRole: string;
    questions: string[];
  };
  error?: string;
};

type EvaluateInterviewResponse = {
  evaluation?: InterviewEvaluation;
  nextQuestion?: string | null;
  session?: {
    id: string;
    candidateName: string;
    jobRole: string;
    questions: string[];
  };
  error?: string;
};

type WindowWithSpeech = Window & {
  SpeechRecognition?: new () => SpeechRecognition;
  webkitSpeechRecognition?: new () => SpeechRecognition;
};

type SpeechRecognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechRecognitionEventLike = {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
};

const recruiterAvatar = "/ai/ai-interviewer.webp";
const sessionStorageKey = "aiconnect-live-interview";
const preferredFemaleVoiceNames = [
  "zira",
  "samantha",
  "susan",
  "victoria",
  "karen",
  "hazel",
  "female",
  "woman",
];

function persistPayload(payload: LiveInterviewPayload) {
  window.sessionStorage.setItem(sessionStorageKey, JSON.stringify(payload));
}

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

function getPreferredFemaleVoice() {
  const voices = window.speechSynthesis.getVoices();
  const englishVoices = voices.filter((voice) => voice.lang.toLowerCase().startsWith("en"));

  return (
    englishVoices.find((voice) =>
      preferredFemaleVoiceNames.some((name) => voice.name.toLowerCase().includes(name))
    ) ||
    voices.find((voice) => preferredFemaleVoiceNames.some((name) => voice.name.toLowerCase().includes(name))) ||
    englishVoices[0] ||
    voices[0]
  );
}

export default function InterviewLiveScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const webcamRef = useRef<Webcam | null>(null);
  const [payload, setPayload] = useState<LiveInterviewPayload | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [cameraReady, setCameraReady] = useState(false);
  const [candidateVideoReady, setCandidateVideoReady] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [currentAnswer, setCurrentAnswer] = useState("");
  const [answers, setAnswers] = useState<string[]>([]);
  const [evaluations, setEvaluations] = useState<InterviewEvaluation[]>([]);
  const [latestFeedback, setLatestFeedback] = useState<InterviewEvaluation | null>(null);
  const [interviewRecording, setInterviewRecording] = useState(false);
  const [interviewError, setInterviewError] = useState("");
  const [evaluationLoading, setEvaluationLoading] = useState(false);
  const [hrSpeaking, setHrSpeaking] = useState(false);
  const [showStats, setShowStats] = useState(false);

  const questions = payload?.questions || [];
  const currentQuestion = questions[currentQuestionIndex] || "";
  const averageScore = useMemo(() => {
    if (!evaluations.length) return "0.0";
    return (evaluations.reduce((sum, item) => sum + item.score, 0) / evaluations.length).toFixed(1);
  }, [evaluations]);

  function speakQuestion(question: string) {
    setHrSpeaking(true);
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(question);
    const voice = getPreferredFemaleVoice();
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    }
    utterance.rate = 0.94;
    utterance.pitch = 1.12;
    utterance.onend = () => setHrSpeaking(false);
    utterance.onerror = () => setHrSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }

  useEffect(() => {
    let cancelled = false;

    async function loadSession() {
      const stored = window.sessionStorage.getItem(sessionStorageKey);
      let nextPayload: LiveInterviewPayload | null = null;

      if (stored) {
        try {
          const parsed = JSON.parse(stored) as LiveInterviewPayload;
          if (parsed?.sessionId && Array.isArray(parsed.questions)) {
            nextPayload = parsed;
          }
        } catch {
          nextPayload = null;
        }
      }

      const sessionIdFromUrl = searchParams.get("sessionId");
      const sessionId = sessionIdFromUrl || nextPayload?.sessionId;

      if (!sessionId) {
        if (!cancelled) {
          setPayload(nextPayload);
          setSessionLoading(false);
        }
        return;
      }

      try {
        const response = await fetch(`/api/interview/session/${sessionId}`, { cache: "no-store" });
        const data = (await response.json()) as InterviewSessionResponse;

        if (!response.ok || !data.session) {
          throw new Error(data.error || "Unable to load interview session.");
        }

        const refreshedPayload = {
          sessionId: data.session.id,
          candidateName: data.session.candidateName,
          jobRole: data.session.jobRole,
          questions: data.session.questions || nextPayload?.questions || [],
        } satisfies LiveInterviewPayload;

        if (!cancelled) {
          setPayload(refreshedPayload);
          persistPayload(refreshedPayload);
        }
      } catch {
        if (!cancelled) {
          setPayload(nextPayload);
        }
      } finally {
        if (!cancelled) {
          setSessionLoading(false);
        }
      }
    }

    void loadSession();

    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  useEffect(() => {
    if (!payload || !currentQuestion) return;

    stopAnswerRecording();
    setCurrentAnswer("");
    setInterviewError("");
    setLatestFeedback(null);
    speakQuestion(currentQuestion);
  }, [currentQuestion, payload]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      window.speechSynthesis.cancel();
    };
  }, []);

  function createRecognition() {
    const speechWindow = window as WindowWithSpeech;
    const Recognition = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;

    if (!Recognition) {
      throw new Error("Speech recognition is not supported in this browser.");
    }

    const recognition = new Recognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0]?.transcript || "")
        .join(" ")
        .trim();
      setCurrentAnswer(transcript);
    };
    recognition.onerror = (event) => {
      setInterviewError(event.error || "Speech recognition error");
      setInterviewRecording(false);
    };
    recognition.onend = () => {
      setInterviewRecording(false);
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    return recognition;
  }

  function startAnswerRecording() {
    setInterviewError("");
    setCurrentAnswer("");
    setLatestFeedback(null);
    setInterviewRecording(true);
    setHrSpeaking(false);
    window.speechSynthesis.cancel();

    try {
      const recognition = createRecognition();
      recognition.start();
    } catch (error) {
      setInterviewRecording(false);
      setInterviewError(error instanceof Error ? error.message : "Speech recognition is unavailable.");
    }
  }

  function stopAnswerRecording() {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setInterviewRecording(false);
  }

  async function replayQuestion() {
    if (!currentQuestion) return;
    stopAnswerRecording();
    setCurrentAnswer("");
    speakQuestion(currentQuestion);
  }

  async function submitAnswer() {
    if (!payload?.sessionId || !currentQuestion || !currentAnswer.trim()) {
      setInterviewError("Please record or type an answer before submitting.");
      return;
    }

    stopAnswerRecording();
    setEvaluationLoading(true);
    setInterviewError("");

    try {
      const response = await fetch("/api/interview/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: payload.sessionId,
          questionIndex: currentQuestionIndex,
          answer: currentAnswer.trim(),
        }),
      });
      const data = (await response.json()) as EvaluateInterviewResponse;

      if (!response.ok || !data.evaluation) {
        setInterviewError(data.error || "Evaluation failed.");
        return;
      }

      const nextAnswers = [...answers];
      nextAnswers[currentQuestionIndex] = currentAnswer.trim();
      setAnswers(nextAnswers);

      const nextEvaluations = [...evaluations];
      nextEvaluations[currentQuestionIndex] = data.evaluation;
      setEvaluations(nextEvaluations);
      setLatestFeedback(data.evaluation);

      if (data.session) {
        const nextPayload = {
          sessionId: data.session.id,
          candidateName: data.session.candidateName,
          jobRole: data.session.jobRole,
          questions: data.session.questions,
        } satisfies LiveInterviewPayload;

        setPayload(nextPayload);
        persistPayload(nextPayload);
      } else if (data.nextQuestion && questions[currentQuestionIndex + 1]) {
        const nextQuestions = [...questions];
        nextQuestions[currentQuestionIndex + 1] = data.nextQuestion;
        const nextPayload = { ...payload, questions: nextQuestions };
        setPayload(nextPayload);
        persistPayload(nextPayload);
      }

      if (currentQuestionIndex === questions.length - 1) {
        window.sessionStorage.removeItem(sessionStorageKey);
        router.push(`/dashboard/interview/report/${payload.sessionId}`);
        return;
      }

      setCurrentQuestionIndex((value) => value + 1);
      setCurrentAnswer("");
    } finally {
      setEvaluationLoading(false);
    }
  }

  if (sessionLoading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center px-3">
        <Card className="w-full max-w-xl border-border bg-card text-card-foreground">
          <CardContent className="flex items-center justify-center gap-3 p-6 sm:p-8 text-sm text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
            Loading your live interview room...
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!payload) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center px-3">
        <Card className="w-full max-w-xl border-border bg-card text-card-foreground">
          <CardContent className="space-y-4 p-6 sm:p-8 text-center">
            <p className="text-xl sm:text-2xl font-semibold">Interview session not ready</p>
            <p className="text-sm text-muted-foreground">
              Start the interview from the setup flow so we can prepare the resume-based questions and live session data first.
            </p>
            <div className="flex justify-center">
              <Button onClick={() => router.push("/dashboard/interview")} className="bg-cyan-500 text-slate-950 hover:bg-cyan-400 dark:bg-cyan-400 dark:hover:bg-cyan-300">
                Back to Interview Setup
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[1680px] mx-auto px-3 sm:px-6 lg:px-8 py-3 sm:py-5">
    <div className="relative flex flex-col min-h-[calc(100dvh-7rem)] overflow-hidden rounded-2xl sm:rounded-[1.4rem] border border-border bg-background text-foreground shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 border-b border-border bg-card/95 px-3 py-2.5 sm:px-6 sm:py-3.5 backdrop-blur-md">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3 text-xs sm:text-sm text-muted-foreground">
          <span className="shrink-0 rounded-full border border-border bg-muted px-2.5 py-1 font-medium text-foreground">AIConnect</span>
          <span className="truncate font-medium text-foreground">{payload.candidateName}</span>
          <span className="hidden text-muted-foreground/60 md:inline">|</span>
          <span className="hidden truncate md:inline">{payload.jobRole}</span>
        </div>
        <div className="flex items-center gap-2 text-sm font-semibold tracking-tight text-foreground sm:text-lg lg:text-2xl">
          <span className="flex h-7 w-7 sm:h-9 sm:w-9 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-xs sm:text-base text-cyan-700 dark:text-cyan-300">
            AI
          </span>
          <span className="hidden sm:inline">AI Interview</span>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => router.push("/dashboard/interview")}
          className="shrink-0"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="hidden xs:inline sm:inline">Back</span>
        </Button>
      </div>

      <div className="relative flex-1">
        <div className="grid grid-cols-1 divide-y-2 lg:grid-cols-2 lg:divide-x-2 lg:divide-y-0 divide-border bg-muted/20">
            <div className="relative h-48 sm:h-64 overflow-hidden bg-slate-950 lg:h-[calc(100dvh-20rem)] lg:min-h-[380px]">
              <Image
                src={recruiterAvatar}
                alt="AI HR interviewer"
                fill
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="object-contain object-center"
                priority
              />
              <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(10,10,10,0),rgba(10,10,10,0.08),rgba(10,10,10,0.26))]" />

              <div className="absolute left-2.5 top-2.5 flex flex-wrap items-center gap-1.5 sm:left-4 sm:top-4 sm:gap-2">
                <span className="rounded-md border border-white/15 bg-slate-950/65 px-2 py-1 text-[10px] font-semibold tracking-[0.14em] text-white/95 backdrop-blur-md sm:px-3 sm:py-1.5 sm:text-xs">
                  AI INTERVIEWER
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[10px] backdrop-blur-md sm:px-3 sm:py-1.5 sm:text-xs",
                    hrSpeaking
                      ? "border-cyan-300/30 bg-cyan-400/20 text-cyan-100"
                      : "border-white/15 bg-black/55 text-slate-200"
                  )}
                >
                  <Radio className={cn("h-3 w-3 sm:h-3.5 sm:w-3.5", hrSpeaking ? "animate-pulse" : "")} />
                  {hrSpeaking ? "Speaking" : "Ready"}
                </span>
              </div>

              {/* Question overlay removed from video to avoid covering the interviewer screen. */}
            </div>

            <div className="relative h-48 sm:h-64 overflow-hidden bg-black lg:h-[calc(100dvh-20rem)] lg:min-h-[380px]">
              <div className="absolute right-2.5 top-2.5 z-10 flex items-center gap-1.5 sm:right-4 sm:top-4 sm:gap-2">
                <span className="rounded-md border border-white/15 bg-slate-950/65 px-2 py-1 text-[10px] font-semibold tracking-[0.14em] text-white/95 backdrop-blur-md sm:px-3 sm:py-1.5 sm:text-xs">
                  CANDIDATE
                </span>
                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-300/25 bg-emerald-500/20 px-2 py-1 text-[10px] text-emerald-100 backdrop-blur-md sm:px-3 sm:py-1.5 sm:text-xs">
                  <Video className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  {candidateVideoReady ? "Live" : "Connecting"}
                </span>
              </div>

              <div className="relative h-full bg-black">
                <Webcam
                  ref={webcamRef}
                  audio={false}
                  mirrored
                  screenshotFormat="image/jpeg"
                  videoConstraints={{
                    facingMode: "user",
                    width: { ideal: 1280 },
                    height: { ideal: 720 },
                  }}
                  onUserMedia={() => {
                    setCameraReady(true);
                    setCandidateVideoReady(true);
                    setCameraError("");
                  }}
                  onUserMediaError={(error) => {
                    setCameraReady(false);
                    setCandidateVideoReady(false);
                    setCameraError(error instanceof Error ? error.message : "Unable to access webcam.");
                  }}
                  className={cn(
                    "h-full w-full bg-black object-cover object-center transition-opacity",
                    candidateVideoReady ? "opacity-100" : "opacity-0"
                  )}
                />
                {!candidateVideoReady ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-900 px-3 text-slate-300">
                    <div className="flex h-12 w-12 sm:h-16 sm:w-16 items-center justify-center rounded-full border border-white/15 bg-white/5 text-base sm:text-lg font-semibold text-white">
                      {getInitials(payload.candidateName) || <User className="h-6 w-6 sm:h-7 sm:w-7" />}
                    </div>
                    <p className="text-xs sm:text-sm">{cameraReady ? "Connecting preview..." : "Starting camera..."}</p>
                    {cameraError ? <p className="max-w-[260px] text-center text-xs text-rose-300">{cameraError}</p> : null}
                  </div>
                ) : null}
              </div>

              {/* Candidate answer overlay removed from video to keep camera view clear. */}
            </div>
        </div>

      </div>

      <div className="border-t border-border bg-muted/20 p-3 sm:p-5">
        <div className="mx-auto flex max-w-4xl flex-col items-center gap-3">
          <div className="w-full max-w-3xl rounded-xl border border-border bg-card/95 p-3 shadow-md backdrop-blur-md">
            <div className="mb-2 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Question</p>
                <p className="mt-1 text-sm leading-5 text-foreground line-clamp-2">{currentQuestion || "No question loaded"}</p>
              </div>
              <div className="flex shrink-0 flex-col items-end">
                <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Answer Draft</p>
                <span className="text-xs font-medium text-foreground">{currentQuestionIndex + 1}/{questions.length}</span>
              </div>
            </div>
            <Textarea
              value={currentAnswer}
              onChange={(event) => setCurrentAnswer(event.target.value)}
              placeholder="Speak or type your answer..."
              className="min-h-12 resize-none border-input bg-background text-sm leading-5 text-foreground"
            />
            {interviewError ? <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-300">{interviewError}</p> : null}
          </div>

          {showStats || latestFeedback ? (
            <div className="w-full max-w-3xl rounded-xl border border-border bg-card/95 p-3 text-sm shadow-md backdrop-blur-md">
              {showStats ? (
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-border bg-muted/40 p-3">
                    <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Answered</p>
                    <p className="mt-1 text-xl font-semibold text-foreground">{answers.filter(Boolean).length}</p>
                  </div>
                  <div className="rounded-lg border border-border bg-muted/40 p-3">
                    <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Avg Score</p>
                    <p className="mt-1 text-xl font-semibold text-foreground">{averageScore}/10</p>
                  </div>
                </div>
              ) : null}

              {latestFeedback ? (
                <div className={cn("rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-3", showStats ? "mt-3" : "")}>
                  <p className="text-[10px] uppercase tracking-[0.22em] text-emerald-700 dark:text-emerald-200">Latest Evaluation</p>
                  <p className="mt-1 text-sm leading-5 text-foreground">
                    <span className="mr-2 text-lg font-semibold">{latestFeedback.score}/10</span>
                    {latestFeedback.feedback}
                  </p>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="grid w-full max-w-xl grid-cols-4 items-center gap-2 rounded-2xl border border-border bg-card/95 p-2 shadow-lg backdrop-blur-md sm:flex sm:w-auto sm:flex-wrap sm:justify-center sm:rounded-full sm:px-4 sm:py-2.5 sm:gap-3">
              {!interviewRecording ? (
                <Button
                  onClick={startAnswerRecording}
                  disabled={hrSpeaking}
                  className="flex h-12 min-w-0 flex-col gap-0.5 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 px-2 sm:h-14 sm:min-w-20 sm:gap-1 sm:rounded-full"
                >
                  <Mic className="h-4 w-4" />
                  <span className="text-[11px] sm:text-xs">Record</span>
                </Button>
              ) : (
                <Button
                  onClick={stopAnswerRecording}
                  className="flex h-12 min-w-0 flex-col gap-0.5 rounded-xl bg-rose-500 text-white hover:bg-rose-400 px-2 sm:h-14 sm:min-w-20 sm:gap-1 sm:rounded-full"
                >
                  <MicOff className="h-4 w-4" />
                  <span className="text-[11px] sm:text-xs">Stop</span>
                </Button>
              )}
              <Button
                variant="secondary"
                onClick={() => void replayQuestion()}
                className="flex h-12 min-w-0 flex-col gap-0.5 rounded-xl px-2 sm:h-14 sm:min-w-20 sm:gap-1 sm:rounded-full"
              >
                <Phone className="h-4 w-4" />
                <span className="text-[11px] sm:text-xs">Replay</span>
              </Button>
              <Button
                variant="secondary"
                onClick={() => setShowStats((value) => !value)}
                className="flex h-12 min-w-0 flex-col gap-0.5 rounded-xl px-2 sm:h-14 sm:min-w-20 sm:gap-1 sm:rounded-full"
              >
                <span className="truncate text-[11px] sm:text-xs">{showStats ? "Hide" : "Status"}</span>
              </Button>
                <Button
                  onClick={() => void submitAnswer()}
                  disabled={evaluationLoading}
                  className="flex h-12 min-w-0 flex-col gap-0.5 rounded-xl bg-red-600 text-white hover:bg-red-700 px-2 sm:h-14 sm:min-w-20 sm:gap-1 sm:rounded-full"
                >
                  {evaluationLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  <span className="text-[11px] sm:text-xs">{currentQuestionIndex === questions.length - 1 ? "Finish" : "Submit"}</span>
                </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

