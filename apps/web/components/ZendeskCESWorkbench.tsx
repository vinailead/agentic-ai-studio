"use client";

import { useEffect, useEffectEvent, useState } from "react";
import Link from "next/link";
import { loadSessionKeys } from "@/lib/engine-client";

const ENGINE_URL =
  process.env.NEXT_PUBLIC_ENGINE_URL || "http://127.0.0.1:8000";

interface TicketSnapshot {
  tickets: ZendeskTicket[];
  scores: CESScoreOutput[];
  corrections: CorrectionRecord[];
}

async function fetchTickets(signal?: AbortSignal): Promise<TicketSnapshot> {
  const res = await fetch(`${ENGINE_URL}/api/zendesk/tickets`, { cache: "no-store", signal });
  if (!res.ok) throw new Error(`Engine returned ${res.status}`);
  return res.json();
}

interface TicketMessage {
  author: "customer" | "rep";
  channel: "email" | "chat" | "phone";
  rep_name?: string | null;
  timestamp: string;
  body: string;
}

interface ZendeskTicket {
  ticket_id: string;
  cafe_name: string;
  subject: string;
  hours_open: number;
  messages: TicketMessage[];
  human_ground_truth_ces?: number;
  human_ground_truth_topic?: "hardware" | "billing" | "onboarding";
}

interface CESScoreOutput {
  ticket_id: string;
  cafe_name: string;
  subject: string;
  ces_score: number;
  topic: "hardware" | "billing" | "onboarding";
  urgency: "low" | "medium" | "high" | "critical";
  short_reason: string;
  signals: {
    customer_touches: number;
    rep_handoffs: number;
    channel_switches: number;
    hours_open: number;
    is_live_service_outage: boolean;
    has_churn_or_chargeback_signal: boolean;
    pii_redacted_count: number;
  };
  event_hash: string;
  shadow_mode: boolean;
  zendesk_writeback: {
    written: boolean;
    mode: string;
    custom_fields: Record<string, unknown>;
    tags_added: string[];
  };
  slack_escalation: {
    posted: boolean;
    channel: string;
    dedupe_key: string;
    header: string;
    summary: string;
    reason: string;
    metrics: string;
    zendesk_url: string;
  } | null;
  deduped_slack: boolean;
  loop_guard_skipped: boolean;
  inference_mode: string;
  latency_ms: number;
  scored_at: string;
}

interface CorrectionRecord {
  correction_id: string;
  ticket_id: string;
  original_ces: number;
  corrected_ces: number;
  original_topic: string;
  corrected_topic: string;
  reviewer: string;
  note: string;
  created_at: string;
}

interface TrialResponse {
  total_tickets: number;
  zendesk_writes: number;
  slack_posts_sent: number;
  exact_match_pct: number;
  within_one_pct: number;
  mae: number;
  topic_accuracy_pct: number;
  high_effort_recall_pct: number;
  false_escalation_pct: number;
  go_live_verdict: string;
  go_ready: boolean;
  latency_ms: number;
  rows: Array<{
    ticket_id: string;
    cafe_name: string;
    subject: string;
    human_ces: number;
    agent_ces: number;
    delta: number;
    human_topic: string;
    agent_topic: string;
    topic_match: boolean;
    would_escalate_slack: boolean;
    slack_channel: string | null;
    short_reason: string;
  }>;
}

export function ZendeskCESWorkbench() {
  const [tab, setTab] = useState<"queue" | "trial" | "corrections">("queue");
  const [tickets, setTickets] = useState<ZendeskTicket[]>([]);
  const [scoresByTicket, setScoresByTicket] = useState<Record<string, CESScoreOutput>>({});
  const [corrections, setCorrections] = useState<CorrectionRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>("ZD-4821");
  const [activeScore, setActiveScore] = useState<CESScoreOutput | null>(null);
  const [trial, setTrial] = useState<TrialResponse | null>(null);

  // Support Lead Correction state
  const [corrCes, setCorrCes] = useState<number>(4);
  const [corrTopic, setCorrTopic] = useState<"hardware" | "billing" | "onboarding">("hardware");
  const [corrNote, setCorrNote] = useState("");
  const [corrSaved, setCorrSaved] = useState(false);

  const [loading, setLoading] = useState(false);
  const [trialLoading, setTrialLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function selectTicket(id: string, scores: Record<string, CESScoreOutput>) {
    setSelectedId(id);
    const existing = scores[id] ?? null;
    setActiveScore(existing);
    if (existing) {
      setCorrCes(existing.ces_score);
      setCorrTopic(existing.topic);
    }
    setCorrSaved(false);
  }

  function applyTickets(data: TicketSnapshot) {
    setTickets(data.tickets ?? []);
    const map: Record<string, CESScoreOutput> = {};
    for (const score of data.scores ?? []) map[score.ticket_id] = score;
    setScoresByTicket(map);
    selectTicket(selectedId, map);
    setCorrections(data.corrections ?? []);
  }

  async function refreshData() {
    try {
      applyTickets(await fetchTickets());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load Zendesk tickets.");
    }
  }

  const onTickets = useEffectEvent(applyTickets);
  useEffect(() => {
    const controller = new AbortController();
    fetchTickets(controller.signal)
      .then(data => { if (!controller.signal.aborted) onTickets(data); })
      .catch(err => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : "Failed to load Zendesk tickets.");
        }
      });
    return () => controller.abort();
  }, []);

  const selectedTicket = tickets.find((t) => t.ticket_id === selectedId) ?? tickets[0] ?? null;

  async function handleScoreTicket(shadowMode = false) {
    if (!selectedTicket) return;
    setLoading(true);
    setError(null);
    try {
      const keys = loadSessionKeys();
      const res = await fetch(`${ENGINE_URL}/api/zendesk/score`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticket_id: selectedTicket.ticket_id,
          shadow_mode: shadowMode,
          api_key: keys.providerKeys.together || keys.providerKeys.openai || undefined,
        }),
      });
      if (!res.ok) throw new Error(`Scoring failed (${res.status})`);
      const scored: CESScoreOutput = await res.json();
      setActiveScore(scored);
      setCorrCes(scored.ces_score);
      setCorrTopic(scored.topic);
      await refreshData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Scoring failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCorrection(e: React.FormEvent) {
    e.preventDefault();
    if (!activeScore) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${ENGINE_URL}/api/zendesk/correct`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticket_id: activeScore.ticket_id,
          corrected_ces: corrCes,
          corrected_topic: corrTopic,
          reviewer: "Support Lead",
          note: corrNote || "Calibrated by support lead.",
        }),
      });
      if (!res.ok) throw new Error(`Correction failed (${res.status})`);
      setCorrNote("");
      setCorrSaved(true);
      await refreshData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Correction failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleRunShadowTrial() {
    setTrialLoading(true);
    setError(null);
    setTab("trial");
    try {
      const res = await fetch(`${ENGINE_URL}/api/zendesk/trial`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!res.ok) throw new Error(`Batch trial failed (${res.status})`);
      const data: TrialResponse = await res.json();
      setTrial(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Shadow batch trial failed.");
    } finally {
      setTrialLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#0C0C0C]">
      {/* Render.com Top Header */}
      <header className="sticky top-0 z-40 border-b border-[#E3E3E3] bg-[#FFFFFF]">
        <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between px-6">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="flex items-center gap-2 text-sm font-bold text-[#0C0C0C] hover:text-[#8A05FF]"
            >
              <span className="inline-block h-3.5 w-3.5 bg-[#8A05FF]" />
              <span>Agentic Studio</span>
            </Link>
            <span className="text-[#E3E3E3]">/</span>
            <h1 className="text-sm font-semibold text-[#0C0C0C]">
              Zendesk CES Scoring &amp; Slack Escalation
            </h1>
            <span className="hidden bg-[#E7DBFF] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#332D5D] sm:inline">
              PHASE 1 · NO REPLY DRAFTING
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={trialLoading}
              onClick={handleRunShadowTrial}
              className="bg-[#8A05FF] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#581CCB] disabled:opacity-50"
            >
              {trialLoading ? "Running Shadow Trial..." : "Run 12-Ticket Shadow Trial →"}
            </button>
          </div>
        </div>

        {/* Service Tabs */}
        <div className="mx-auto flex max-w-[1320px] gap-6 border-t border-[#E3E3E3] px-6">
          {(
            [
              ["queue", "Live Ticket Queue & Slack Routing"],
              ["trial", "Shadow-Mode Batch Trial (Go/No-Go)"],
              ["corrections", `Support Lead Corrections (${corrections.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`border-b-2 py-3 text-sm font-medium transition-colors ${
                tab === id
                  ? "border-[#8A05FF] text-[#0C0C0C]"
                  : "border-transparent text-[#6B6B6B] hover:text-[#0C0C0C]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-[1320px] p-6">
        {error && (
          <div className="mb-5 border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-900">
            {error}
          </div>
        )}

        {/* TAB 1: LIVE QUEUE & SCORING */}
        {tab === "queue" && (
          <div className="grid grid-cols-1 border border-[#E3E3E3] lg:grid-cols-12">
            {/* Left: Zendesk Ticket Queue */}
            <aside className="divide-y divide-[#E3E3E3] border-b border-[#E3E3E3] bg-[#F5F5F5] lg:col-span-4 lg:border-r lg:border-b-0">
              <div className="bg-[#FFFFFF] px-4 py-3 font-mono text-[11px] font-semibold text-[#6B6B6B] uppercase">
                Zendesk Incoming Queue ({tickets.length} POS Tickets)
              </div>
              <div className="max-h-[760px] divide-y divide-[#E3E3E3] overflow-y-auto">
                {tickets.map((t) => {
                  const sc = scoresByTicket[t.ticket_id];
                  const active = t.ticket_id === selectedId;
                  return (
                    <button
                      key={t.ticket_id}
                      type="button"
                      onClick={() => selectTicket(t.ticket_id, scoresByTicket)}
                      className={`flex w-full flex-col gap-1 border-l-2 px-4 py-3.5 text-left transition-colors ${
                        active
                          ? "border-[#8A05FF] bg-[#FFFFFF]"
                          : "border-transparent bg-[#F5F5F5] hover:bg-[#FFFFFF]/70"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-[#581CCB]">
                          {t.ticket_id} · {t.cafe_name}
                        </span>
                        {sc ? (
                          <span
                            className={`px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                              sc.ces_score >= 4
                                ? "bg-[#0C0C0C] text-white"
                                : "bg-[#E7DBFF] text-[#332D5D]"
                            }`}
                          >
                            CES {sc.ces_score}/5
                          </span>
                        ) : (
                          <span className="font-mono text-[10px] text-[#6B6B6B]">UNSCORED</span>
                        )}
                      </div>
                      <p className="line-clamp-1 text-xs font-medium text-[#0C0C0C]">{t.subject}</p>
                      <p className="font-mono text-[10px] text-[#6B6B6B]">
                        {t.messages.filter((m) => m.author === "customer").length} customer replies ·{" "}
                        {t.hours_open}h open
                      </p>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Right: Selected Ticket History + Scoring Output + Slack + Lead Correction */}
            <section className="flex flex-col divide-y divide-[#E3E3E3] bg-[#FFFFFF] lg:col-span-8">
              {selectedTicket && (
                <>
                  {/* Ticket Header & Actions */}
                  <div className="flex flex-wrap items-start justify-between gap-4 p-5">
                    <div>
                      <p className="font-mono text-xs text-[#6B6B6B]">
                        {selectedTicket.ticket_id} · {selectedTicket.cafe_name} · Open{" "}
                        {selectedTicket.hours_open}h
                      </p>
                      <h2 className="mt-1 text-xl font-semibold text-[#0C0C0C]">
                        {selectedTicket.subject}
                      </h2>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => handleScoreTicket(false)}
                        className="bg-[#0C0C0C] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#8A05FF] disabled:opacity-50"
                      >
                        {loading
                          ? "Scoring..."
                          : activeScore
                            ? "Re-fire Webhook (Test Loop Guard)"
                            : "Score & Write Back →"}
                      </button>
                    </div>
                  </div>

                  {/* Full Ticket Conversation History */}
                  <div className="bg-[#F5F5F5]/60 p-5">
                    <p className="mb-3 font-mono text-[11px] font-semibold text-[#6B6B6B] uppercase">
                      Full Zendesk Ticket History ({selectedTicket.messages.length} events)
                    </p>
                    <div className="flex flex-col gap-2.5">
                      {selectedTicket.messages.map((m, idx) => (
                        <div
                          key={idx}
                          className={`border p-3 text-xs ${
                            m.author === "customer"
                              ? "border-[#E3E3E3] bg-[#FFFFFF]"
                              : "border-[#E3E3E3] bg-[#F5F5F5]"
                          }`}
                        >
                          <div className="mb-1 flex items-center justify-between font-mono text-[10px] text-[#6B6B6B]">
                            <span className="font-semibold text-[#0C0C0C] uppercase">
                              {m.author === "customer"
                                ? `Customer (${selectedTicket.cafe_name})`
                                : `Rep: ${m.rep_name ?? "Support"}`}
                            </span>
                            <span>
                              via {m.channel} · {m.timestamp.slice(11, 16)} UTC
                            </span>
                          </div>
                          <p className="leading-relaxed text-[#0C0C0C]">{m.body}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Agent Scoring Result + Zendesk Write-Back + Slack Preview + Support Lead Override */}
                  {activeScore && (
                    <div className="flex flex-col gap-5 p-5">
                      {activeScore.loop_guard_skipped && (
                        <div className="border-l-2 border-[#8A05FF] bg-[#E7DBFF]/50 px-3.5 py-2.5 font-mono text-xs text-[#332D5D]">
                          Webhook Loop Guard Triggered: event hash{" "}
                          <strong>{activeScore.event_hash}</strong> already scored—ignored duplicate
                          webhook and prevented Slack re-alert.
                        </div>
                      )}

                      {/* Effort Signals Strip */}
                      <div className="grid grid-cols-2 divide-x divide-[#E3E3E3] border border-[#E3E3E3] sm:grid-cols-5">
                        <div className="bg-[#0C0C0C] p-3 text-white">
                          <p className="font-mono text-[10px] text-[#CDCEFB] uppercase">CES Score</p>
                          <p className="mt-1 font-mono text-2xl font-bold">
                            {activeScore.ces_score}/5
                          </p>
                        </div>
                        <div className="p-3">
                          <p className="font-mono text-[10px] text-[#6B6B6B] uppercase">Topic</p>
                          <p className="mt-1 font-mono text-sm font-semibold text-[#581CCB] uppercase">
                            {activeScore.topic}
                          </p>
                        </div>
                        <div className="p-3">
                          <p className="font-mono text-[10px] text-[#6B6B6B] uppercase">Touches</p>
                          <p className="mt-1 font-mono text-sm font-semibold text-[#0C0C0C]">
                            {activeScore.signals.customer_touches}
                          </p>
                        </div>
                        <div className="p-3">
                          <p className="font-mono text-[10px] text-[#6B6B6B] uppercase">Handoffs</p>
                          <p className="mt-1 font-mono text-sm font-semibold text-[#0C0C0C]">
                            {activeScore.signals.rep_handoffs}
                          </p>
                        </div>
                        <div className="p-3">
                          <p className="font-mono text-[10px] text-[#6B6B6B] uppercase">PII Masked</p>
                          <p className="mt-1 font-mono text-sm font-semibold text-[#0C0C0C]">
                            {activeScore.signals.pii_redacted_count}
                          </p>
                        </div>
                      </div>

                      <p className="text-sm text-[#0C0C0C]">
                        <strong>Reason:</strong> {activeScore.short_reason}
                      </p>

                      {/* Zendesk Write-Back & Slack Escalation Side-by-Side */}
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="border border-[#E3E3E3] bg-[#F5F5F5] p-4">
                          <p className="mb-2 font-mono text-[10px] font-semibold text-[#6B6B6B] uppercase">
                            Zendesk Custom Field Write-Back
                          </p>
                          <pre className="overflow-x-auto font-mono text-[11px] text-[#0C0C0C]">
                            {JSON.stringify(activeScore.zendesk_writeback.custom_fields, null, 2)}
                          </pre>
                        </div>

                        <div className="border border-[#0C0C0C] bg-[#0C0C0C] p-4 text-white">
                          <p className="mb-2 font-mono text-[10px] font-semibold text-[#CDCEFB] uppercase">
                            Slack Escalation Output
                          </p>
                          {activeScore.slack_escalation ? (
                            <div className="flex flex-col gap-1.5 text-xs">
                              <span className="font-mono font-semibold text-[#E7DBFF]">
                                {activeScore.slack_escalation.channel}
                              </span>
                              <p className="font-semibold text-white">
                                {activeScore.slack_escalation.header}
                              </p>
                              <p className="text-[#CCCCCC]">
                                {activeScore.slack_escalation.summary}
                              </p>
                              <p className="font-mono text-[11px] text-[#999999]">
                                {activeScore.slack_escalation.metrics}
                              </p>
                              <p className="font-mono text-[10px] text-[#CDCEFB]">
                                Dedupe key: {activeScore.slack_escalation.dedupe_key}
                              </p>
                            </div>
                          ) : (
                            <p className="font-mono text-xs text-[#999999]">
                              No Slack alert sent (CES {activeScore.ces_score}/5 &lt; escalation
                              threshold 4).
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Support Lead Inline Correction Form */}
                      <form
                        onSubmit={handleCorrection}
                        className="border border-[#E3E3E3] bg-[#F5F5F5] p-4"
                      >
                        <div className="mb-3 flex items-center justify-between">
                          <p className="font-mono text-[11px] font-semibold text-[#0C0C0C] uppercase">
                            Support Lead Override &amp; Calibration Log
                          </p>
                          {corrSaved && (
                            <span className="font-mono text-xs font-semibold text-[#581CCB]">
                              Saved to SQLite Audit Log ✓
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                          <select
                            value={corrCes}
                            onChange={(e) => setCorrCes(Number(e.target.value))}
                            className="border border-[#E3E3E3] bg-[#FFFFFF] px-2.5 py-2 font-mono text-xs sm:col-span-2"
                          >
                            {[1, 2, 3, 4, 5].map((n) => (
                              <option key={n} value={n}>
                                CES {n}
                              </option>
                            ))}
                          </select>
                          <select
                            value={corrTopic}
                            onChange={(e) =>
                              setCorrTopic(e.target.value as "hardware" | "billing" | "onboarding")
                            }
                            className="border border-[#E3E3E3] bg-[#FFFFFF] px-2.5 py-2 font-mono text-xs sm:col-span-3"
                          >
                            <option value="hardware">hardware</option>
                            <option value="billing">billing</option>
                            <option value="onboarding">onboarding</option>
                          </select>
                          <input
                            type="text"
                            placeholder="Short calibration note..."
                            value={corrNote}
                            onChange={(e) => setCorrNote(e.target.value)}
                            className="border border-[#E3E3E3] bg-[#FFFFFF] px-3 py-2 text-xs sm:col-span-5"
                          />
                          <button
                            type="submit"
                            disabled={loading}
                            className="bg-[#0C0C0C] px-3 py-2 text-xs font-medium text-white hover:bg-[#8A05FF] sm:col-span-2"
                          >
                            Save Override
                          </button>
                        </div>
                      </form>
                    </div>
                  )}
                </>
              )}
            </section>
          </div>
        )}

        {/* TAB 2: SHADOW-MODE BATCH TRIAL */}
        {tab === "trial" && (
          <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border border-[#E3E3E3] bg-[#F5F5F5] p-5">
              <div>
                <h2 className="text-lg font-semibold text-[#0C0C0C]">
                  Pre-Launch Shadow-Mode Batch Trial (Agent vs. Support Team)
                </h2>
                <p className="mt-0.5 text-xs text-[#4D4D4D]">
                  Scores 12 historical human-labeled POS tickets with zero Zendesk writes and zero
                  Slack posts to validate agreement before go-live.
                </p>
              </div>
              <button
                type="button"
                disabled={trialLoading}
                onClick={handleRunShadowTrial}
                className="bg-[#0C0C0C] px-4 py-2 text-xs font-medium text-white hover:bg-[#8A05FF] disabled:opacity-50"
              >
                {trialLoading ? "Running..." : "Run Batch Trial →"}
              </button>
            </div>

            {trial && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 bg-[#E7DBFF] px-5 py-3.5 font-mono text-xs text-[#332D5D]">
                  <strong className="text-sm">{trial.go_live_verdict}</strong>
                  <span>
                    Shadow Mode: {trial.zendesk_writes} Zendesk writes · {trial.slack_posts_sent}{" "}
                    Slack posts · {trial.latency_ms}ms
                  </span>
                </div>

                <div className="grid grid-cols-2 divide-x divide-y divide-[#E3E3E3] border border-[#E3E3E3] sm:grid-cols-6 sm:divide-y-0">
                  {[
                    ["Exact Match", `${trial.exact_match_pct}%`],
                    ["Within ±1 CES", `${trial.within_one_pct}%`],
                    ["MAE", `${trial.mae}`],
                    ["High-Effort Recall", `${trial.high_effort_recall_pct}%`],
                    ["False Escalation", `${trial.false_escalation_pct}%`],
                    ["Topic Accuracy", `${trial.topic_accuracy_pct}%`],
                  ].map(([label, val]) => (
                    <div key={label} className="p-4">
                      <p className="font-mono text-[10px] text-[#6B6B6B] uppercase">{label}</p>
                      <p className="mt-1 font-mono text-xl font-bold text-[#0C0C0C]">{val}</p>
                    </div>
                  ))}
                </div>

                <div className="overflow-x-auto border border-[#E3E3E3]">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E3E3E3] bg-[#F5F5F5] font-mono text-[11px] text-[#6B6B6B] uppercase">
                        <th className="px-4 py-2.5">Ticket</th>
                        <th className="px-4 py-2.5">Human CES</th>
                        <th className="px-4 py-2.5">Agent CES</th>
                        <th className="px-4 py-2.5">Delta</th>
                        <th className="px-4 py-2.5">Topic</th>
                        <th className="px-4 py-2.5">Slack Route</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E3E3E3]">
                      {trial.rows.map((r) => (
                        <tr key={r.ticket_id} className="hover:bg-[#F5F5F5]">
                          <td className="px-4 py-3">
                            <span className="font-mono font-semibold text-[#581CCB]">
                              {r.ticket_id}
                            </span>{" "}
                            <span className="font-medium text-[#0C0C0C]">{r.cafe_name}</span>
                            <p className="text-[11px] text-[#6B6B6B]">{r.subject}</p>
                          </td>
                          <td className="px-4 py-3 font-mono font-semibold">{r.human_ces}/5</td>
                          <td className="px-4 py-3 font-mono font-semibold">{r.agent_ces}/5</td>
                          <td className="px-4 py-3 font-mono">
                            {r.delta === 0 ? "0" : r.delta > 0 ? `+${r.delta}` : r.delta}
                          </td>
                          <td className="px-4 py-3 font-mono">
                            {r.agent_topic} {r.topic_match ? "✓" : `(gt: ${r.human_topic})`}
                          </td>
                          <td className="px-4 py-3 font-mono text-[#4D4D4D]">
                            {r.slack_channel ?? "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 3: SUPPORT LEAD CORRECTION AUDIT LOG */}
        {tab === "corrections" && (
          <div className="overflow-hidden border border-[#E3E3E3]">
            <div className="border-b border-[#E3E3E3] bg-[#F5F5F5] px-5 py-3.5">
              <h2 className="text-sm font-semibold text-[#0C0C0C]">
                Support Lead Corrections &amp; Calibration Audit Log (SQLite)
              </h2>
            </div>
            {corrections.length === 0 ? (
              <p className="p-6 text-sm text-[#6B6B6B]">
                No manual overrides yet. Score a ticket in the Live Queue tab and submit a Support
                Lead correction to log it here.
              </p>
            ) : (
              <table className="w-full text-left font-mono text-xs">
                <thead>
                  <tr className="border-b border-[#E3E3E3] text-[#6B6B6B] uppercase">
                    <th className="px-5 py-2.5">Ticket</th>
                    <th className="px-4 py-2.5">CES Change</th>
                    <th className="px-4 py-2.5">Topic Change</th>
                    <th className="px-4 py-2.5">Reviewer</th>
                    <th className="px-4 py-2.5">Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E3E3]">
                  {corrections.map((c) => (
                    <tr key={c.correction_id}>
                      <td className="px-5 py-3 font-semibold text-[#581CCB]">{c.ticket_id}</td>
                      <td className="px-4 py-3">
                        {c.original_ces} → <strong>{c.corrected_ces}</strong>
                      </td>
                      <td className="px-4 py-3">
                        {c.original_topic} → <strong>{c.corrected_topic}</strong>
                      </td>
                      <td className="px-4 py-3">{c.reviewer}</td>
                      <td className="px-4 py-3 font-sans text-[#4D4D4D]">{c.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
