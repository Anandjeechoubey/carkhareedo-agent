"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Car,
  ChevronDown,
  ChevronUp,
  Mail,
  Calendar,
  Clock,
  Tag,
  CheckCircle2,
  XCircle,
  Loader2,
  ArrowLeft,
  MessageSquareText,
  Sparkles,
} from "lucide-react";

interface ExtractedData {
  customer_email?: string;
  car_condition_preference?: string;
  car_model?: string;
  appointment_booked?: boolean;
  booking_slot?: string;
  [key: string]: unknown;
}

interface Lead {
  _id: string;
  id: string;
  agent_id: string;
  created_at: string;
  conversation_duration: number;
  total_cost: number;
  transcript: string;
  extracted_data: ExtractedData | null;
  summary: string | null;
  status: string;
  provider: string;
}

function parseTranscript(raw: string) {
  if (!raw) return [];
  return raw
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => {
      const colonIdx = line.indexOf(":");
      if (colonIdx === -1) return { role: "system", text: line.trim() };
      const role = line.slice(0, colonIdx).trim().toLowerCase();
      const text = line.slice(colonIdx + 1).trim();
      return { role, text };
    });
}

function formatDuration(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}m ${s}s`;
}

function formatDate(dateStr: string) {
  try {
    return new Date(dateStr).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return dateStr;
  }
}

function ExtractedDataGrid({ data }: { data: ExtractedData }) {
  const entries = Object.entries(data);
  if (entries.length === 0)
    return <p className="text-sm text-zinc-500">No extracted data</p>;

  const getIcon = (key: string) => {
    if (key.includes("email")) return <Mail className="h-4 w-4" />;
    if (key.includes("model") || key.includes("car"))
      return <Car className="h-4 w-4" />;
    if (key.includes("appointment") || key.includes("book"))
      return <Calendar className="h-4 w-4" />;
    if (key.includes("slot") || key.includes("time") || key.includes("date"))
      return <Clock className="h-4 w-4" />;
    return <Tag className="h-4 w-4" />;
  };

  const formatValue = (key: string, value: unknown) => {
    if (typeof value === "boolean") {
      return value ? (
        <span className="flex items-center gap-1 text-emerald-400">
          <CheckCircle2 className="h-3.5 w-3.5" /> Yes
        </span>
      ) : (
        <span className="flex items-center gap-1 text-red-400">
          <XCircle className="h-3.5 w-3.5" /> No
        </span>
      );
    }
    if (
      typeof value === "string" &&
      (key.includes("slot") || key.includes("date"))
    ) {
      return formatDate(value);
    }
    return String(value ?? "—");
  };

  const formatKey = (key: string) =>
    key
      .replace(/_/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {entries.map(([key, value]) => (
        <div
          key={key}
          className="flex items-start gap-3 rounded-lg border border-zinc-800 bg-zinc-900/50 px-4 py-3"
        >
          <div className="mt-0.5 text-zinc-500">{getIcon(key)}</div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
              {formatKey(key)}
            </p>
            <p className="mt-0.5 text-sm font-medium text-zinc-200 break-words">
              {formatValue(key, value)}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}

function TranscriptAccordion({ transcript }: { transcript: string }) {
  const [open, setOpen] = useState(false);
  const messages = parseTranscript(transcript);

  if (messages.length === 0) return null;

  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900/30">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-zinc-800/40"
      >
        <span className="flex items-center gap-2 text-sm font-medium text-zinc-300">
          <MessageSquareText className="h-4 w-4 text-zinc-500" />
          Transcript ({messages.length} messages)
        </span>
        {open ? (
          <ChevronUp className="h-4 w-4 text-zinc-500" />
        ) : (
          <ChevronDown className="h-4 w-4 text-zinc-500" />
        )}
      </button>
      {open && (
        <div className="border-t border-zinc-800 px-4 py-3">
          <div className="flex max-h-96 flex-col gap-2.5 overflow-y-auto pr-2">
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`flex flex-col gap-0.5 ${
                  msg.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <span className="text-[10px] font-semibold uppercase tracking-widest text-zinc-600">
                  {msg.role}
                </span>
                <div
                  className={`max-w-[85%] rounded-lg px-3 py-2 text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "bg-blue-600/20 text-blue-200"
                      : "bg-zinc-800 text-zinc-300"
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const color =
    status === "completed"
      ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
      : status === "in-progress"
      ? "bg-blue-500/10 text-blue-400 border-blue-500/20"
      : "bg-zinc-500/10 text-zinc-400 border-zinc-500/20";

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${color}`}
    >
      {status}
    </span>
  );
}

export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchLeads() {
      try {
        const res = await fetch("/api/leads");
        const data = await res.json();
        if (data.success) {
          setLeads(data.leads);
        } else {
          setError(data.error || "Failed to fetch leads");
        }
      } catch {
        setError("Failed to fetch leads");
      } finally {
        setLoading(false);
      }
    }
    fetchLeads();
  }, []);

  return (
    <div className="relative min-h-screen px-4 py-6 sm:px-8">
      {/* Background */}
      <div className="pointer-events-none fixed -top-40 left-1/2 h-[500px] w-[700px] -translate-x-1/2 rounded-full bg-gradient-to-br from-blue-600/15 via-purple-600/8 to-transparent blur-3xl" />

      {/* Header */}
      <header className="mx-auto flex max-w-5xl items-center justify-between pb-8">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 text-zinc-400 transition-colors hover:border-zinc-700 hover:text-zinc-200"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Leads</h1>
            <p className="text-sm text-zinc-500">
              {leads.length} lead{leads.length !== 1 ? "s" : ""} generated
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-purple-600">
            <Car className="h-5 w-5 text-white" />
          </div>
          <span className="text-lg font-bold tracking-tight">CarKhareedo</span>
        </div>
      </header>

      {/* Content */}
      <main className="mx-auto max-w-5xl">
        {loading && (
          <div className="flex flex-col items-center justify-center gap-3 py-32">
            <Loader2 className="h-8 w-8 animate-spin text-blue-400" />
            <p className="text-sm text-zinc-500">Loading leads...</p>
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm text-red-400">
            {error}
          </div>
        )}

        {!loading && !error && leads.length === 0 && (
          <div className="flex flex-col items-center justify-center gap-3 py-32 text-zinc-500">
            <Sparkles className="h-10 w-10" />
            <p className="text-base">No leads yet</p>
            <Link
              href="/"
              className="text-sm text-blue-400 hover:text-blue-300 underline underline-offset-2"
            >
              Go start a conversation
            </Link>
          </div>
        )}

        {!loading && !error && leads.length > 0 && (
          <div className="flex flex-col gap-5">
            <p className="text-sm text-gray-400">*** It takes a few seconds to update the latest records, if you don't find the most recent call lead, wait for 5-10s and refresh!</p>
            {leads.map((lead) => (
              <div
                key={lead._id}
                className="rounded-xl border border-zinc-800 bg-zinc-900/40 backdrop-blur-sm"
              >
                {/* Lead header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 px-5 py-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-blue-500/20 to-purple-600/20">
                      <Mail className="h-5 w-5 text-blue-400" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-zinc-200">
                        {lead.extracted_data?.customer_email || "Unknown"}
                      </p>
                      <p className="text-xs text-zinc-500">
                        {formatDate(lead.created_at)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-zinc-500">
                      {formatDuration(lead.conversation_duration)}
                    </span>
                    <StatusBadge status={lead.status} />
                  </div>
                </div>

                {/* Body */}
                <div className="flex flex-col gap-4 px-5 py-4">
                  {/* Summary */}
                  {lead.summary && (
                    <p className="text-sm leading-relaxed text-zinc-400">
                      {lead.summary}
                    </p>
                  )}

                  {/* Extracted Data */}
                  {lead.extracted_data && (
                    <div>
                      <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                        <Sparkles className="h-3.5 w-3.5" /> Extracted Data
                      </h3>
                      <ExtractedDataGrid data={lead.extracted_data} />
                    </div>
                  )}

                  {/* Transcript Accordion */}
                  {lead.transcript && (
                    <TranscriptAccordion transcript={lead.transcript} />
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
