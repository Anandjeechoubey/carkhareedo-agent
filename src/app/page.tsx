"use client";

import { useState, useRef, useCallback } from "react";
import Link from "next/link";
import {
  Car,
  Mail,
  ArrowRight,
  Phone,
  PhoneOff,
  Mic,
  Loader2,
} from "lucide-react";
import { BolnaWebCalling } from "@/lib/bolna-webcall";

type CallStatus = "idle" | "connecting" | "active" | "ended";

export default function Home() {
  const [email, setEmail] = useState("");
  const [emailSubmitted, setEmailSubmitted] = useState(false);
  const [callStatus, setCallStatus] = useState<CallStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const bolnaRef = useRef<BolnaWebCalling | null>(null);

  const handleEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setError("Please enter a valid email address.");
      return;
    }

    setError(null);
    setEmailSubmitted(true);
  };

  const startCall = useCallback(() => {
    const agentId = process.env.NEXT_PUBLIC_BOLNA_AGENT_ID;
    const apiKey = process.env.NEXT_PUBLIC_BOLNA_API_KEY;
    const wsHost =
      process.env.NEXT_PUBLIC_BOLNA_WEBSOCKET_HOST || "wss://api.bolna.ai";

    if (!agentId || !apiKey) {
      setError(
        "Bolna agent configuration is missing. Please check environment variables."
      );
      return;
    }

    setCallStatus("connecting");
    setError(null);

    const bolna = new BolnaWebCalling({
      agentId,
      accessToken: apiKey,
      websocketHost: wsHost,
      contextData: {
        email: email,
        current_date_time: new Date().toISOString(),
      },
      onCallStateChange: (isActive: boolean) => {
        setCallStatus(isActive ? "active" : "ended");
      },
      onFirstAudioPacket: () => {
        setCallStatus("active");
      },
      onError: (type: string, err: unknown) => {
        console.error("Bolna error:", type, err);
        if (type === "microphone_access_error") {
          setError("Microphone access denied. Please allow microphone access.");
        } else {
          setError("An error occurred during the call. Please try again.");
        }
        setCallStatus("idle");
      },
      onMediaPermissionGranted: () => {
        console.log("Microphone access granted");
      },
    });

    bolnaRef.current = bolna;
    bolna.initiateWebCall();
  }, [email]);

  const endCall = useCallback(() => {
    if (bolnaRef.current) {
      bolnaRef.current.endWebCall();
      bolnaRef.current = null;
    }
    setCallStatus("ended");
  }, []);

  const resetFlow = () => {
    setEmailSubmitted(false);
    setCallStatus("idle");
    setError(null);
    setEmail("");
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4">
      {/* Background gradient orbs */}
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[500px] w-[700px] -translate-x-1/2 rounded-full bg-gradient-to-br from-blue-600/20 via-purple-600/10 to-transparent blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 right-0 h-[400px] w-[500px] rounded-full bg-gradient-to-tl from-emerald-600/15 via-cyan-600/10 to-transparent blur-3xl" />

      {/* Header */}
      <header className="absolute top-0 left-0 right-0 flex items-center justify-between px-6 py-5 sm:px-10">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-purple-600">
            <Car className="h-5 w-5 text-white" />
          </div>
          <span className="text-lg font-bold tracking-tight">CarKhareedo</span>
        </div>
        <Link
          href="/leads"
          className="text-sm font-medium text-zinc-400 transition-colors hover:text-zinc-200"
        >
          View Leads
        </Link>
      </header>

      {/* Main content */}
      <main className="z-10 flex w-full max-w-lg flex-col items-center text-center">
        {!emailSubmitted ? (
          /* Email input screen */
          <div className="flex w-full flex-col items-center gap-8">
            <div className="flex flex-col items-center gap-3">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500/20 to-purple-600/20 backdrop-blur-sm">
                <Car className="h-8 w-8 text-blue-400" />
              </div>
              <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
                Find Your{" "}
                <span className="bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
                  Dream Car
                </span>
              </h1>
              <p className="max-w-md text-base text-zinc-400 sm:text-lg">
                Talk to our AI voice agent to explore the best car deals.
                Enter your email to get started.
              </p>
            </div>

            <form
              onSubmit={handleEmailSubmit}
              className="flex w-full max-w-sm flex-col gap-3"
            >
              <div className="group relative">
                <Mail className="absolute left-4 z-10 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-500 transition-colors group-focus-within:text-blue-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError(null);
                  }}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900/80 py-3.5 pl-12 pr-4 text-base text-white placeholder-zinc-500 outline-none backdrop-blur-sm transition-all focus:border-blue-500/50 focus:ring-2 focus:ring-blue-500/20"
                  required
                  autoFocus
                />
              </div>
              <button
                type="submit"
                className="group flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 py-3.5 text-base font-semibold text-white transition-all hover:from-blue-500 hover:to-purple-500 hover:shadow-lg hover:shadow-blue-500/25 active:scale-[0.98]"
              >
                Talk to Our Agent
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </button>
            </form>

            {error && (
              <p className="text-sm text-red-400">{error}</p>
            )}

            <div className="flex items-center gap-6 text-sm text-zinc-500">
              <span className="flex items-center gap-1.5">
                <Mic className="h-3.5 w-3.5" /> Voice powered
              </span>
              <span className="h-1 w-1 rounded-full bg-zinc-700" />
              <span>Instant response</span>
              <span className="h-1 w-1 rounded-full bg-zinc-700" />
              <span>Free to use</span>
            </div>
          </div>
        ) : (
          /* Voice call screen */
          <div className="flex w-full flex-col items-center gap-8">
            <div className="flex flex-col items-center gap-2">
              <p className="text-sm text-zinc-500">Connected as</p>
              <p className="text-base font-medium text-zinc-300">{email}</p>
            </div>

            {/* Call visualization */}
            <div className="relative flex h-48 w-48 items-center justify-center">
              {callStatus === "active" && (
                <>
                  <div
                    className="absolute inset-0 rounded-full bg-blue-500/10"
                    style={{ animation: "pulse-ring 2s ease-in-out infinite" }}
                  />
                  <div
                    className="absolute inset-4 rounded-full bg-blue-500/15"
                    style={{
                      animation: "pulse-ring 2s ease-in-out infinite 0.3s",
                    }}
                  />
                  <div
                    className="absolute inset-8 rounded-full bg-blue-500/20"
                    style={{
                      animation: "pulse-ring 2s ease-in-out infinite 0.6s",
                    }}
                  />
                </>
              )}
              {callStatus === "connecting" && (
                <div className="absolute inset-0 rounded-full border-2 border-dashed border-blue-500/30 animate-spin" style={{ animationDuration: "3s" }} />
              )}
              <div
                className={`relative z-10 flex h-24 w-24 items-center justify-center rounded-full transition-all duration-500 ${
                  callStatus === "active"
                    ? "bg-gradient-to-br from-blue-500 to-purple-600 shadow-lg shadow-blue-500/30"
                    : callStatus === "connecting"
                    ? "bg-gradient-to-br from-blue-500/60 to-purple-600/60"
                    : callStatus === "ended"
                    ? "bg-zinc-800"
                    : "bg-gradient-to-br from-zinc-800 to-zinc-700"
                }`}
              >
                {callStatus === "connecting" ? (
                  <Loader2 className="h-10 w-10 text-white animate-spin" />
                ) : callStatus === "active" ? (
                  <Mic
                    className="h-10 w-10 text-white"
                    style={{ animation: "float 2s ease-in-out infinite" }}
                  />
                ) : (
                  <Phone className="h-10 w-10 text-zinc-400" />
                )}
              </div>
            </div>

            {/* Status text */}
            <div className="flex flex-col items-center gap-1">
              <h2 className="text-xl font-semibold">
                {callStatus === "idle" && "Ready to Connect"}
                {callStatus === "connecting" && "Connecting..."}
                {callStatus === "active" && "Call in Progress"}
                {callStatus === "ended" && "Call Ended"}
              </h2>
              <p className="text-sm text-zinc-500">
                {callStatus === "idle" &&
                  "Press the button below to start talking with our AI agent"}
                {callStatus === "connecting" &&
                  "Setting up your voice connection..."}
                {callStatus === "active" &&
                  "Speak naturally - our agent is listening"}
                {callStatus === "ended" &&
                  "Thank you for talking with us!"}
              </p>
            </div>

            {error && (
              <p className="text-sm text-red-400">{error}</p>
            )}

            {/* Call controls */}
            <div className="flex items-center gap-4">
              {callStatus === "idle" && (
                <button
                  onClick={startCall}
                  className="flex items-center gap-2 rounded-full bg-gradient-to-r from-green-600 to-emerald-600 px-8 py-3.5 text-base font-semibold text-white transition-all hover:from-green-500 hover:to-emerald-500 hover:shadow-lg hover:shadow-green-500/25 active:scale-[0.98]"
                >
                  <Phone className="h-5 w-5" />
                  Start Call
                </button>
              )}
              {callStatus === "connecting" && (
                <button
                  onClick={endCall}
                  className="flex items-center gap-2 rounded-full bg-zinc-800 px-8 py-3.5 text-base font-semibold text-zinc-300 transition-all hover:bg-zinc-700 active:scale-[0.98]"
                >
                  Cancel
                </button>
              )}
              {callStatus === "active" && (
                <button
                  onClick={endCall}
                  className="flex items-center gap-2 rounded-full bg-gradient-to-r from-red-600 to-rose-600 px-8 py-3.5 text-base font-semibold text-white transition-all hover:from-red-500 hover:to-rose-500 hover:shadow-lg hover:shadow-red-500/25 active:scale-[0.98]"
                >
                  <PhoneOff className="h-5 w-5" />
                  End Call
                </button>
              )}
              {callStatus === "ended" && (
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => {
                      setCallStatus("idle");
                      setError(null);
                    }}
                    className="flex items-center gap-2 rounded-full bg-gradient-to-r from-blue-600 to-purple-600 px-8 py-3.5 text-base font-semibold text-white transition-all hover:from-blue-500 hover:to-purple-500 hover:shadow-lg hover:shadow-blue-500/25 active:scale-[0.98]"
                  >
                    <Phone className="h-5 w-5" />
                    Call Again
                  </button>
                  <button
                    onClick={resetFlow}
                    className="rounded-full border border-zinc-700 px-6 py-3.5 text-sm font-medium text-zinc-400 transition-all hover:border-zinc-600 hover:text-zinc-300"
                  >
                    Start Over
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="absolute bottom-0 left-0 right-0 py-5 text-center text-xs text-zinc-600">
        Powered by Bolna AI Voice Agent
      </footer>
    </div>
  );
}
