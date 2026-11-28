"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

/* 🔹 Interview Questions */
const QUESTIONS = [
  "Tell me about yourself.",
  "What technical skills do you have?",
  "Tell me about a project you worked on.",
  "Why should we hire you?",
];

type SpeechRecognitionEventLike = {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
};

type SpeechRecognitionLike = {
  lang: string;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
};

type WindowWithSpeech = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

export default function LiveInterviewPage() {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [questionIndex, setQuestionIndex] = useState(0);
  const [userText, setUserText] = useState("");
  const [listening, setListening] = useState(false);
  const [speechError, setSpeechError] = useState("");

  const aiText =
    questionIndex < QUESTIONS.length
      ? QUESTIONS[questionIndex]
      : "Thank you. Your interview is completed.";

  /* ================= CAMERA SETUP ================= */
  useEffect(() => {
    let localStream: MediaStream | undefined;

    navigator.mediaDevices
      .getUserMedia({ video: true, audio: true })
      .then((mediaStream) => {
        localStream = mediaStream;

        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
        }
      });

    return () => {
      if (localStream) {
        localStream.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  /* ================= ASK QUESTION ================= */
  useEffect(() => {
    const utterance = new SpeechSynthesisUtterance(aiText);
    utterance.lang = "en-US";
    utterance.rate = 1;

    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }, [aiText]);

  /* ================= USER SPEAK ================= */
  const startListening = () => {
    setSpeechError("");
    const speechWindow = window as WindowWithSpeech;
    const SpeechRecognition =
      speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setSpeechError("Speech Recognition is not supported in this browser.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";

    recognition.onstart = () => setListening(true);

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      setUserText(event.results[0][0].transcript);

      setTimeout(() => {
        setQuestionIndex((prev) => prev + 1);
      }, 1200);
    };

    recognition.onend = () => setListening(false);

    recognition.start();
  };

  /* ================= UI ================= */
  return (
    <div className="min-h-[calc(100dvh-5rem)] w-full max-w-[1680px] mx-auto flex flex-col lg:flex-row gap-4 sm:gap-6 px-3 sm:px-6 lg:px-10 py-4 sm:py-6 bg-background text-foreground">
      {/* 👤 USER VIDEO */}
      <div className="flex-1 min-w-0 rounded-xl border border-border bg-slate-950 p-3 sm:p-4 text-white">
        <h2 className="mb-2 text-base sm:text-lg font-semibold">You</h2>

        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="aspect-video lg:aspect-auto lg:h-[calc(100%-2.5rem)] w-full object-cover rounded-lg"
        />
      </div>

      {/* 🤖 AI INTERVIEWER */}
      <div className="flex-1 min-w-0 rounded-xl border border-border bg-card p-4 sm:p-6 text-center text-card-foreground">
        <h2 className="text-base sm:text-lg font-semibold mb-4">AI Interviewer</h2>

        <Image
          src="/ai/ai-interviewer.webp"
          alt="AI Avatar"
          width={224}
          height={224}
          className="w-36 h-36 sm:w-56 sm:h-56 mx-auto rounded-full object-cover border border-border"
        />

        <p className="mt-4 sm:mt-6 text-foreground">
          <strong>AI:</strong> {aiText}
        </p>

        {questionIndex < QUESTIONS.length && (
          <button
            onClick={startListening}
            className="mt-4 sm:mt-6 px-6 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg"
          >
            {listening ? "Listening..." : "Answer"}
          </button>
        )}

        {speechError && (
          <p className="mt-3 text-sm text-destructive">{speechError}</p>
        )}

        {userText && (
          <p className="mt-4 text-foreground">
            <strong>You:</strong> {userText}
          </p>
        )}
      </div>
    </div>
  );
}
