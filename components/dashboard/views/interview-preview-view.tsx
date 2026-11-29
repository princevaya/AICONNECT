"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

export default function InterviewPreviewView() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraOn, setCameraOn] = useState<boolean>(true);
  const [micOn, setMicOn] = useState<boolean>(true);
  const [permissionGranted, setPermissionGranted] = useState<boolean>(false);

  /* ================= CAMERA + MIC PREVIEW ================= */
  useEffect(() => {
    let localStream: MediaStream | null = null;

    const setupMedia = async () => {
      try {
        localStream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });

        setStream(localStream);
        setPermissionGranted(true);

        if (videoRef.current) {
          videoRef.current.srcObject = localStream;
        }
      } catch (error) {
        console.error("Camera/Mic permission error:", error);
        setPermissionGranted(false);
        alert("Please allow camera and microphone to continue");
      }
    };

    setupMedia();

    return () => {
      if (localStream) {
        localStream.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  /* ================= TOGGLES ================= */
  const toggleCamera = () => {
    if (!stream) return;
    const track = stream.getVideoTracks()[0];
    if (!track) return;

    track.enabled = !cameraOn;
    setCameraOn(!cameraOn);
  };

  const toggleMic = () => {
    if (!stream) return;
    const track = stream.getAudioTracks()[0];
    if (!track) return;

    track.enabled = !micOn;
    setMicOn(!micOn);
  };

  /* ================= UI ================= */
  return (
    <div className="min-h-[calc(100dvh-4rem)] flex flex-col lg:flex-row gap-4 sm:gap-6 p-4 sm:p-6 lg:p-8 bg-background text-foreground max-w-[1680px] mx-auto w-full">
      {/* 👤 USER PREVIEW */}
      <div className="flex-1 rounded-xl border border-border bg-slate-950 p-4 text-white flex flex-col">
        <h2 className="mb-2 text-lg font-semibold">You</h2>

        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="w-full aspect-video max-h-[50dvh] object-cover rounded-lg bg-zinc-900"
        />

        <div className="flex flex-wrap gap-3 mt-4">
          <button
            onClick={toggleCamera}
            className="px-4 py-2 rounded bg-secondary text-secondary-foreground hover:bg-secondary/80 text-sm"
          >
            {cameraOn ? "Camera OFF" : "Camera ON"}
          </button>

          <button
            onClick={toggleMic}
            className="px-4 py-2 rounded bg-secondary text-secondary-foreground hover:bg-secondary/80 text-sm"
          >
            {micOn ? "Mic OFF" : "Mic ON"}
          </button>
        </div>
      </div>

      {/* 🤖 AI PREVIEW */}
      <div className="flex-1 rounded-xl border border-border bg-card p-4 sm:p-6 text-center text-card-foreground flex flex-col items-center justify-center">
        <h2 className="text-lg font-semibold mb-4">AI Interviewer</h2>

        <img
          src="/ai/ai-interviewer.webp"
          alt="AI Interviewer Avatar"
          className="w-40 h-40 sm:w-60 sm:h-60 mx-auto rounded-full object-cover border border-border"
        />

        <p className="mt-6 text-sm sm:text-base text-muted-foreground">
          You are about to start your AI interview.
          <br />
          Please check camera and microphone.
        </p>

        {/* ▶️ START INTERVIEW */}
        <button
          onClick={() => router.push("/dashboard/ai-interview/live")}
          disabled={!permissionGranted || !cameraOn || !micOn}
          className={`mt-6 sm:mt-8 w-full sm:w-auto px-6 py-3 rounded-lg text-white transition ${
            permissionGranted && cameraOn && micOn
              ? "bg-blue-600 hover:bg-blue-700"
              : "bg-muted text-muted-foreground cursor-not-allowed"
          }`}
        >
          Start Interview
        </button>
      </div>
    </div>
  );
}
