"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Circle,
  Loader2,
  Mic,
  MicOff,
  Phone,
  Radio,
  Sparkles,
  Upload,
  Video,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { InterviewEvaluation } from "@/lib/interview-types";

type FormState = {
  name: string;
  email: string;
  phone: string;
  jobRole: string;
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
  abort?: () => void;
};

type SpeechRecognitionEventLike = {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
};

const steps = [
  "Candidate Details",
  "Resume Upload",
  "Question Generation",
  "Microphone Test",
  "Camera Test",
  "Live Interview",
];

const recruiterAvatar = "/ai/ai-interviewer.webp";
const liveInterviewStorageKey = "aiconnect-live-interview";

const initialFormState: FormState = {
  name: "",
  email: "",
  phone: "",
  jobRole: "",
};

function statusChip(success: boolean, successLabel: string, failureLabel: string) {
  return success ? (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
      <CheckCircle2 className="h-3.5 w-3.5" />
      {successLabel}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
      <XCircle className="h-3.5 w-3.5" />
      {failureLabel}
    </span>
  );
}

export default function InterviewWorkflow() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const [currentStep, setCurrentStep] = useState(1);
  const [form, setForm] = useState<FormState>(initialFormState);
  const [formError, setFormError] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [resumeText, setResumeText] = useState("");
  const [resumeFileName, setResumeFileName] = useState("");
  const [resumeUploading, setResumeUploading] = useState(false);
  const [resumeError, setResumeError] = useState("");
  const [questions, setQuestions] = useState<string[]>([]);
  const [questionLoading, setQuestionLoading] = useState(false);
  const [questionError, setQuestionError] = useState("");
  const [microphoneTranscript, setMicrophoneTranscript] = useState("");
  const [microphoneReady, setMicrophoneReady] = useState(false);
  const [microphoneListening, setMicrophoneListening] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState("");
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [currentAnswer, setCurrentAnswer] = useState("");
  const [answers, setAnswers] = useState<string[]>([]);
  const [evaluations, setEvaluations] = useState<InterviewEvaluation[]>([]);
  const [interviewRecording, setInterviewRecording] = useState(false);
  const [interviewError, setInterviewError] = useState("");
  const [evaluationLoading, setEvaluationLoading] = useState(false);
  const [latestFeedback, setLatestFeedback] = useState<InterviewEvaluation | null>(null);
  const [hrSpeaking, setHrSpeaking] = useState(false);

  const progress = useMemo(() => (currentStep / steps.length) * 100, [currentStep]);

  useEffect(() => {
    if (videoRef.current && cameraStream) {
      videoRef.current.srcObject = cameraStream;
    }
  }, [cameraStream]);

  useEffect(() => {
    if (currentStep === 6 && questions[currentQuestionIndex]) {
      stopAnswerRecording();
      setCurrentAnswer("");
      setInterviewError("");
      setHrSpeaking(true);
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(questions[currentQuestionIndex]);
      utterance.rate = 0.96;
      utterance.pitch = 1;
      utterance.onend = () => setHrSpeaking(false);
      utterance.onerror = () => setHrSpeaking(false);
      window.speechSynthesis.speak(utterance);
    }
  }, [currentQuestionIndex, currentStep, questions]);

  useEffect(() => {
    if (currentStep === 6 && !cameraStream) {
      void startCamera();
    }
  }, [cameraStream, currentStep]);

  useEffect(() => {
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach((track) => track.stop());
      }
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      window.speechSynthesis.cancel();
    };
  }, [cameraStream]);

  function updateForm<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((previous) => ({ ...previous, [key]: value }));
  }

  function createRecognition({
    onTranscript,
    onEnd,
  }: {
    onTranscript: (value: string) => void;
    onEnd?: () => void;
  }) {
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
      onTranscript(transcript);
    };
    recognition.onend = () => {
      onEnd?.();
    };
    recognition.onerror = (event) => {
      if (event.error === "aborted") {
        setInterviewError("Mic test was interrupted. Please click Start Mic Test again and say Hello Hello.");
      } else if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setInterviewError("Microphone permission is blocked. Allow microphone access in the browser and try again.");
      } else if (event.error === "no-speech") {
        setInterviewError("No speech detected. Please say Hello Hello clearly and try again.");
      } else {
        setInterviewError(event.error || "Speech recognition error");
      }
      setMicrophoneListening(false);
      setInterviewRecording(false);
    };

    recognitionRef.current = recognition;
    return recognition;
  }

  async function submitCandidateDetails() {
    setFormError("");

    if (
      form.name.trim().length < 2 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email) ||
      form.phone.trim().length < 8 ||
      form.jobRole.trim().length < 2
    ) {
      setFormError("Please complete all candidate details with valid information.");
      return;
    }

    const response = await fetch("/api/interview/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });

    const data = await response.json();
    if (!response.ok) {
      setFormError(data.error || "Unable to create interview session.");
      return;
    }

    setSessionId(data.session.id);
    setCurrentStep(2);
  }

  async function uploadResume(file: File) {
    if (!sessionId) return;

    setResumeUploading(true);
    setResumeError("");
    const formData = new FormData();
    formData.append("sessionId", sessionId);
    formData.append("file", file);

    try {
      const response = await fetch("/api/upload-resume", {
        method: "POST",
        body: formData,
      });
      const data = await response.json();

      if (!response.ok) {
        setResumeError(data.error || "Failed to upload resume.");
        return;
      }

      setResumeText(data.extractedText || "");
      setResumeFileName(file.name);
      setCurrentStep(3);
    } finally {
      setResumeUploading(false);
    }
  }

  async function generateQuestions() {
    if (!sessionId) return;
    setQuestionLoading(true);
    setQuestionError("");

    try {
      const response = await fetch("/api/generate-questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
      const data = await response.json();

      if (!response.ok) {
        setQuestionError(data.error || "Failed to generate questions.");
        return;
      }

      setQuestions(data.questions || []);
      setCurrentStep(4);
    } finally {
      setQuestionLoading(false);
    }
  }

  function startMicrophoneTest() {
    setInterviewError("");
    setMicrophoneTranscript("");
    setMicrophoneReady(false);
    setMicrophoneListening(true);
    window.speechSynthesis.cancel();
    recognitionRef.current?.abort?.();
    recognitionRef.current?.stop();
    recognitionRef.current = null;

    try {
      const recognition = createRecognition({
        onTranscript: (transcript) => {
          setMicrophoneTranscript(transcript);
          if (transcript.toLowerCase().includes("hello")) {
            setMicrophoneReady(true);
          }
        },
        onEnd: () => setMicrophoneListening(false),
      });
      recognition.start();
    } catch (error) {
      setMicrophoneListening(false);
      setInterviewError(error instanceof Error ? error.message : "Speech recognition is unavailable.");
    }
  }

  async function continueAfterMicrophone() {
    if (!sessionId) return;
    await fetch(`/api/interview/session/${sessionId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ micReady: microphoneReady, status: "mic_verified" }),
    });
    setCurrentStep(5);
  }

  async function startCamera() {
    setCameraError("");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      setCameraStream(stream);
      setCameraReady(stream.getVideoTracks().length > 0);
    } catch (error) {
      setCameraReady(false);
      setCameraError(error instanceof Error ? error.message : "Unable to access webcam.");
    }
  }

  async function continueAfterCamera() {
    if (!sessionId) return;
    await fetch(`/api/interview/session/${sessionId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cameraReady, status: "camera_verified" }),
    });
    window.sessionStorage.setItem(
      liveInterviewStorageKey,
      JSON.stringify({
        sessionId,
        candidateName: form.name,
        jobRole: form.jobRole,
        questions,
      })
    );
    router.push(`/dashboard/interview/live?sessionId=${sessionId}`);
  }

  function startAnswerRecording() {
    setInterviewError("");
    setLatestFeedback(null);
    setCurrentAnswer("");
    window.speechSynthesis.cancel();
    recognitionRef.current?.abort?.();
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setHrSpeaking(false);
    setInterviewRecording(true);

    try {
      const recognition = createRecognition({
        onTranscript: (transcript) => setCurrentAnswer(transcript),
        onEnd: () => setInterviewRecording(false),
      });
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

  async function submitAnswer() {
    if (!sessionId || !questions[currentQuestionIndex] || !currentAnswer.trim()) {
      setInterviewError("Please record or type an answer before submitting.");
      return;
    }

    setEvaluationLoading(true);
    setInterviewError("");
    stopAnswerRecording();

    try {
      const response = await fetch("/api/interview/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          questionIndex: currentQuestionIndex,
          answer: currentAnswer.trim(),
        }),
      });
      const data = await response.json();

      if (!response.ok) {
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

      if (currentQuestionIndex === questions.length - 1) {
        router.push(`/dashboard/interview/report/${sessionId}`);
        return;
      }

      setCurrentQuestionIndex((value) => value + 1);
      setCurrentAnswer("");
    } finally {
      setEvaluationLoading(false);
    }
  }

  return (
    <div className="space-y-6 text-foreground max-w-6xl mx-auto pb-12">
      {/* Top Banner */}
      <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-600/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
              <Sparkles className="h-3.5 w-3.5" />
              AI Interview Studio
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Resume-Aware AI Interviews &amp; Instant Scoring
            </h1>
            <p className="max-w-3xl text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Step through candidate verification, automated resume parsing, Gemini-driven dynamic questioning, and real-time speech evaluation.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-muted/30 px-4 py-3 text-sm shrink-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Current Stage</p>
            <p className="mt-1 text-base font-bold text-foreground">Step {currentStep} of {steps.length}: {steps[currentStep - 1]}</p>
          </div>
        </div>

        {/* Progress Bar & Stepper */}
        <div className="mt-6 space-y-4">
          <div className="h-2 overflow-hidden rounded-full bg-muted/60">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-500 shadow-sm"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="grid gap-2 grid-cols-2 sm:grid-cols-3 xl:grid-cols-6">
            {steps.map((step, index) => {
              const done = index + 1 < currentStep;
              const active = index + 1 === currentStep;
              return (
                <div
                  key={step}
                  className={cn(
                    "rounded-xl border px-3 py-2 text-xs transition-all flex items-center gap-2",
                    active
                      ? "border-blue-600 bg-blue-600 text-white font-semibold shadow-xs"
                      : done
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-medium"
                        : "border-border bg-muted/20 text-muted-foreground"
                  )}
                >
                  {done ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  ) : (
                    <span className={cn(
                      "h-4 w-4 shrink-0 rounded-full flex items-center justify-center text-[10px] font-bold border",
                      active ? "border-white bg-white/20 text-white" : "border-muted-foreground/40 text-muted-foreground"
                    )}>
                      {index + 1}
                    </span>
                  )}
                  <span className="truncate">{step}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* STEP 1: Candidate Details */}
      {currentStep === 1 && (
        <Card className="border-border bg-card rounded-2xl shadow-sm overflow-hidden">
          <CardHeader className="border-b border-border/60 bg-muted/20 pb-4">
            <CardTitle className="text-lg font-bold text-foreground">Step 1: Candidate Details</CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Capture candidate contact information and initialize the interview session.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 pt-5 md:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Candidate Name</label>
              <Input
                placeholder="e.g. Alex Morgan"
                value={form.name}
                onChange={(event) => updateForm("name", event.target.value)}
                className="h-10 rounded-xl border-border bg-background/80 focus-visible:ring-blue-600"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Email Address</label>
              <Input
                placeholder="e.g. alex@example.com"
                value={form.email}
                onChange={(event) => updateForm("email", event.target.value)}
                className="h-10 rounded-xl border-border bg-background/80 focus-visible:ring-blue-600"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Phone Number</label>
              <Input
                placeholder="e.g. +1 555-0199"
                value={form.phone}
                onChange={(event) => updateForm("phone", event.target.value)}
                className="h-10 rounded-xl border-border bg-background/80 focus-visible:ring-blue-600"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Job Role</label>
              <Input
                placeholder="e.g. Senior Frontend Engineer"
                value={form.jobRole}
                onChange={(event) => updateForm("jobRole", event.target.value)}
                className="h-10 rounded-xl border-border bg-background/80 focus-visible:ring-blue-600"
              />
            </div>
            {formError ? <p className="md:col-span-2 text-xs font-medium text-rose-500 bg-rose-500/10 p-3 rounded-xl border border-rose-500/20">{formError}</p> : null}
            <div className="md:col-span-2 flex justify-end border-t border-border/60 pt-4">
              <Button onClick={submitCandidateDetails} className="h-11 rounded-xl bg-blue-600 text-white hover:bg-blue-700 font-semibold px-6 shadow-md shadow-blue-500/20">
                Continue to Resume Upload
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 2: Resume Upload */}
      {currentStep === 2 && (
        <Card className="border-border bg-card rounded-2xl shadow-sm overflow-hidden">
          <CardHeader className="border-b border-border/60 bg-muted/20 pb-4">
            <CardTitle className="text-lg font-bold text-foreground">Step 2: Upload Resume</CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Upload the candidate's PDF resume for automated skill and experience extraction.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-5">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-blue-500/30 bg-blue-500/5 p-10 text-center transition hover:bg-blue-500/10">
              <div className="h-12 w-12 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-3">
                <Upload className="h-6 w-6" />
              </div>
              <span className="text-base font-semibold text-foreground">Click to upload or drag &amp; drop PDF</span>
              <span className="mt-1 text-xs text-muted-foreground">PDF files up to 10MB supported</span>
              <input
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    void uploadResume(file);
                  }
                }}
              />
            </label>
            {resumeUploading ? (
              <div className="flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-blue-400 bg-blue-500/10 p-3 rounded-xl border border-blue-500/20">
                <Loader2 className="h-4 w-4 animate-spin" />
                Parsing resume structure and extracting text...
              </div>
            ) : null}
            {resumeFileName ? (
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4" />
                {resumeFileName} uploaded &amp; processed successfully.
              </div>
            ) : null}
            {resumeText ? (
              <div className="rounded-xl border border-border bg-muted/30 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Extracted Resume Content Preview</p>
                <p className="mt-2 text-xs leading-relaxed text-foreground font-mono max-h-36 overflow-y-auto">{resumeText.slice(0, 700)}...</p>
              </div>
            ) : null}
            {resumeError ? <p className="text-xs font-medium text-rose-500 bg-rose-500/10 p-3 rounded-xl border border-rose-500/20">{resumeError}</p> : null}
          </CardContent>
        </Card>
      )}

      {/* STEP 3: Question Generation */}
      {currentStep === 3 && (
        <Card className="border-border bg-card rounded-2xl shadow-sm overflow-hidden">
          <CardHeader className="border-b border-border/60 bg-muted/20 pb-4">
            <CardTitle className="text-lg font-bold text-foreground">Step 3: AI Question Generation</CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Gemini analyzes the parsed resume against the targeted job role to create personalized interview questions.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-5">
            <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-4 flex items-start gap-3">
              <Sparkles className="mt-0.5 h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-foreground">Ready to generate targeted questions</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Target Role: <span className="font-semibold text-foreground">{form.jobRole}</span>. The AI will evaluate experience and customize scenario queries.
                </p>
              </div>
            </div>

            {questions.length > 0 ? (
              <div className="grid gap-2.5">
                {questions.map((question, index) => (
                  <div key={question} className="rounded-xl border border-border bg-muted/20 p-3.5 text-xs text-foreground flex items-start gap-2">
                    <span className="font-bold text-blue-600 dark:text-blue-400 shrink-0">Q{index + 1}.</span>
                    <span>{question}</span>
                  </div>
                ))}
              </div>
            ) : null}
            {questionError ? <p className="text-xs font-medium text-rose-500 bg-rose-500/10 p-3 rounded-xl border border-rose-500/20">{questionError}</p> : null}
            <div className="flex justify-end border-t border-border/60 pt-4">
              <Button
                onClick={generateQuestions}
                disabled={questionLoading}
                className="h-11 rounded-xl bg-blue-600 text-white hover:bg-blue-700 font-semibold px-6 shadow-md shadow-blue-500/20"
              >
                {questionLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Generate Questions
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 4: Microphone Test */}
      {currentStep === 4 && (
        <Card className="border-border bg-card rounded-2xl shadow-sm overflow-hidden">
          <CardHeader className="border-b border-border/60 bg-muted/20 pb-4">
            <CardTitle className="text-lg font-bold text-foreground">Step 4: Microphone Test</CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Say “Hello Hello” to verify browser speech recognition before starting the interview.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-5">
            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={startMicrophoneTest} className="h-10 rounded-xl bg-blue-600 text-white hover:bg-blue-700 font-semibold px-4">
                <Mic className="mr-1.5 h-4 w-4" />
                Start Mic Test
              </Button>
              {microphoneListening ? statusChip(false, "", "Listening for voice...") : null}
              {statusChip(microphoneReady, "Voice Detected", "Awaiting Voice Input")}
            </div>
            <Textarea
              value={microphoneTranscript}
              onChange={(event) => setMicrophoneTranscript(event.target.value)}
              placeholder="Detected speech transcript will appear here in real time..."
              className="min-h-24 rounded-xl border-border bg-background/80 text-foreground"
            />
            {interviewError ? <p className="text-xs font-medium text-rose-500 bg-rose-500/10 p-3 rounded-xl border border-rose-500/20">{interviewError}</p> : null}
            <div className="flex justify-end border-t border-border/60 pt-4">
              <Button
                onClick={() => void continueAfterMicrophone()}
                disabled={!microphoneReady}
                className="h-11 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 font-semibold px-6 shadow-md shadow-emerald-600/20"
              >
                Continue to Camera Test
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 5: Camera Test */}
      {currentStep === 5 && (
        <Card className="border-border bg-card rounded-2xl shadow-sm overflow-hidden">
          <CardHeader className="border-b border-border/60 bg-muted/20 pb-4">
            <CardTitle className="text-lg font-bold text-foreground">Step 5: Camera Test</CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Verify your camera feed and framing prior to beginning the interview.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-5">
            <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr] items-start">
              <div className="overflow-hidden rounded-2xl border border-border bg-muted/40 shadow-inner">
                <video ref={videoRef} autoPlay muted playsInline className="aspect-video h-full w-full object-cover scale-x-[-1]" />
                {!cameraReady ? (
                  <div className="flex aspect-video items-center justify-center bg-muted/60 text-xs text-muted-foreground">
                    Camera preview will appear here
                  </div>
                ) : null}
              </div>
              <div className="rounded-2xl border border-border bg-muted/20 p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <Video className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                  <p className="text-sm font-bold text-foreground">Webcam Verification</p>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Position your camera at eye level with good lighting. An active stream validates camera readiness.
                </p>
                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <Button onClick={() => void startCamera()} className="h-10 rounded-xl bg-blue-600 text-white hover:bg-blue-700 font-semibold px-4">
                    Start Camera
                  </Button>
                  {statusChip(cameraReady, "Camera Ready", "Camera Inactive")}
                </div>
                {cameraError ? <p className="text-xs font-medium text-rose-500 bg-rose-500/10 p-3 rounded-xl border border-rose-500/20">{cameraError}</p> : null}
              </div>
            </div>
            <div className="flex justify-end border-t border-border/60 pt-4">
              <Button
                onClick={() => void continueAfterCamera()}
                disabled={!cameraReady}
                className="h-11 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 font-semibold px-6 shadow-md shadow-emerald-600/20"
              >
                Start Live Interview
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 6: Live Interview */}
      {currentStep === 6 && (
        <div className="grid gap-6 xl:grid-cols-[1.1fr_1fr] items-start">
          <Card className="border-border bg-card rounded-2xl shadow-sm overflow-hidden">
            <CardHeader className="border-b border-border/60 bg-muted/20 pb-4">
              <CardTitle className="text-base font-bold text-foreground">Candidate Live Video</CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Your video remains live for AI non-verbal evaluation.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 pt-5">
              <div className="overflow-hidden rounded-2xl border border-border bg-muted/40 shadow-inner">
                <video ref={videoRef} autoPlay muted playsInline className="aspect-video h-full w-full object-cover scale-x-[-1]" />
              </div>
              <div className="grid gap-2.5 sm:grid-cols-3">
                <div className="rounded-xl border border-border bg-muted/20 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Candidate</p>
                  <p className="mt-1 text-sm font-bold text-foreground truncate">{form.name}</p>
                </div>
                <div className="rounded-xl border border-border bg-muted/20 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Target Role</p>
                  <p className="mt-1 text-sm font-bold text-foreground truncate">{form.jobRole}</p>
                </div>
                <div className="rounded-xl border border-border bg-muted/20 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Question</p>
                  <p className="mt-1 text-sm font-bold text-blue-600 dark:text-blue-400">
                    {currentQuestionIndex + 1} of {questions.length}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border bg-card rounded-2xl shadow-sm overflow-hidden">
            <CardHeader className="border-b border-border/60 bg-muted/20 pb-4">
              <CardTitle className="text-base font-bold text-foreground">AI HR Recruiter</CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Listen to the spoken question, record your answer, and submit for evaluation.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 pt-5">
              <div className="rounded-2xl border border-blue-500/20 bg-blue-500/5 p-4">
                <div className="flex items-center gap-4">
                  <div className="relative h-20 w-20 overflow-hidden rounded-2xl border border-border shadow-sm shrink-0">
                    <Image
                      src={recruiterAvatar}
                      alt="AI HR recruiter avatar"
                      fill
                      sizes="80px"
                      className="object-cover"
                      priority
                    />
                    <div
                      className={cn(
                        "absolute inset-0 rounded-2xl transition-all",
                        hrSpeaking ? "animate-pulse bg-blue-500/20" : "bg-transparent"
                      )}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-foreground">AI Recruiter</span>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                          hrSpeaking
                            ? "border-blue-500/30 bg-blue-500/15 text-blue-600 dark:text-blue-400"
                            : "border-border bg-muted/40 text-muted-foreground"
                        )}
                      >
                        <Radio className={cn("h-3 w-3", hrSpeaking ? "animate-pulse" : "")} />
                        {hrSpeaking ? "Speaking..." : "Listening"}
                      </span>
                    </div>
                    <p className="mt-2 text-xs sm:text-sm font-medium leading-relaxed text-foreground">
                      {questions[currentQuestionIndex]}
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-border bg-muted/20 p-4 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  {!interviewRecording ? (
                    <Button
                      onClick={startAnswerRecording}
                      disabled={hrSpeaking}
                      className="h-9 rounded-xl bg-blue-600 text-white hover:bg-blue-700 font-semibold px-3 text-xs"
                    >
                      <Mic className="mr-1.5 h-3.5 w-3.5" />
                      Record Answer
                    </Button>
                  ) : (
                    <Button
                      onClick={stopAnswerRecording}
                      variant="outline"
                      className="h-9 rounded-xl border-rose-500/30 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 font-semibold px-3 text-xs"
                    >
                      <MicOff className="mr-1.5 h-3.5 w-3.5" />
                      Stop Recording
                    </Button>
                  )}
                  <Button
                    onClick={() => {
                      stopAnswerRecording();
                      setCurrentAnswer("");
                      setHrSpeaking(true);
                      window.speechSynthesis.cancel();
                      const utterance = new SpeechSynthesisUtterance(questions[currentQuestionIndex]);
                      utterance.onend = () => setHrSpeaking(false);
                      utterance.onerror = () => setHrSpeaking(false);
                      window.speechSynthesis.speak(utterance);
                    }}
                    variant="outline"
                    className="h-9 rounded-xl border-border px-3 text-xs hover:bg-muted"
                  >
                    <Phone className="mr-1.5 h-3.5 w-3.5" />
                    Replay
                  </Button>
                </div>
                <Textarea
                  value={currentAnswer}
                  onChange={(event) => setCurrentAnswer(event.target.value)}
                  placeholder="Spoken answer will appear here or can be typed manually..."
                  className="min-h-32 rounded-xl border-border bg-background/80 text-foreground text-xs leading-relaxed"
                />
                {interviewError ? <p className="text-xs font-medium text-rose-500 bg-rose-500/10 p-2.5 rounded-xl border border-rose-500/20">{interviewError}</p> : null}
                <div className="flex justify-end pt-1">
                  <Button
                    onClick={() => void submitAnswer()}
                    disabled={evaluationLoading}
                    className="h-10 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 font-semibold px-5 shadow-md shadow-emerald-600/20 text-xs"
                  >
                    {evaluationLoading ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
                    {currentQuestionIndex === questions.length - 1 ? "Finish Interview & View Report" : "Submit Answer"}
                  </Button>
                </div>
              </div>

              {latestFeedback ? (
                <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Latest Evaluation</p>
                  <p className="text-2xl font-extrabold text-foreground">{latestFeedback.score}/10</p>
                  <p className="text-xs leading-relaxed text-muted-foreground">{latestFeedback.feedback}</p>
                </div>
              ) : null}

              <div className="grid gap-2.5 sm:grid-cols-2">
                <div className="rounded-xl border border-border bg-muted/20 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Answered</p>
                  <p className="mt-1 text-xl font-bold text-foreground">{answers.filter(Boolean).length} / {questions.length}</p>
                </div>
                <div className="rounded-xl border border-border bg-muted/20 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Average Score</p>
                  <p className="mt-1 text-xl font-bold text-blue-600 dark:text-blue-400">
                    {evaluations.length
                      ? (evaluations.reduce((sum, item) => sum + item.score, 0) / evaluations.length).toFixed(1)
                      : "0.0"}
                    <span className="text-xs font-normal text-muted-foreground"> / 10</span>
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
