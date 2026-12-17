"use client";

import { useEffect, useState } from "react";
import {
  loadSessionKeys,
  resumeSpecDiscovery,
  startSpecDiscovery,
} from "@/lib/engine-client";
import {
  PROVIDER_OPTIONS,
  type DiscoveryResponse,
  type WorkflowStep,
} from "@/lib/studio-types";

type PackTab = "decomposition" | "tradeoffs" | "fmea" | "evals";

const ACTOR_BADGE: Record<WorkflowStep["actor_type"], { label: string; cls: string }> = {
  DETERMINISTIC_CODE: {
    label: "DETERMINISTIC CODE",
    cls: "bg-[#F5F5F5] text-[#0C0C0C] border border-[#0C0C0C]",
  },
  SINGLE_LLM_CALL: {
    label: "SINGLE LLM CALL",
    cls: "bg-[#E7DBFF] text-[#332D5D]",
  },
  AGENT_HARNESS: {
    label: "AGENT HARNESS",
    cls: "bg-[#8A05FF] text-[#FFFFFF]",
  },
  HUMAN_GATE: {
    label: "HUMAN GATE (HITL)",
    cls: "bg-[#0C0C0C] text-[#CDCEFB]",
  },
};

export function MasterConsultantWorkbench() {
  const [workflow, setWorkflow] = useState("");
  const [volume, setVolume] = useState(5000);
  const [sensitivity, setSensitivity] = useState<"standard" | "regulated_pii" | "strict_vpc">(
    "regulated_pii"
  );

  // BYOK Runtime (optional; falls back cleanly to structured engine when blank)
  const [providerId, setProviderId] = useState("openrouter");
  const [modelId, setModelId] = useState("meta-llama/llama-3.3-70b-instruct:free");
  const [apiKey, setApiKey] = useState("");

  const [session, setSession] = useState<DiscoveryResponse | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [activeTab, setActiveTab] = useState<PackTab>("decomposition");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedProvider =
    PROVIDER_OPTIONS.find((p) => p.id === providerId) ?? PROVIDER_OPTIONS[0];

  useEffect(() => {
    const saved = loadSessionKeys();
    if (saved.providerKeys[providerId]) {
      setApiKey(saved.providerKeys[providerId]);
    }
  }, [providerId]);

  function handleProviderChange(nextId: string) {
    setProviderId(nextId);
    const spec = PROVIDER_OPTIONS.find((p) => p.id === nextId) ?? PROVIDER_OPTIONS[0];
    setModelId(spec.defaultModels[0]);
    const saved = loadSessionKeys();
    setApiKey(saved.providerKeys[nextId] ?? "");
  }

  async function handleStartPass1(e: React.FormEvent) {
    e.preventDefault();
    if (workflow.trim().length < 12) return;
    setLoading(true);
    setError(null);
    setSession(null);
    setAnswers({});

    try {
      const res = await startSpecDiscovery({
        workflow_requirement: workflow.trim(),
        monthly_volume: volume,
        data_sensitivity: sensitivity,
        provider: apiKey.trim() || providerId === "ollama" ? providerId : undefined,
        model_id: apiKey.trim() || providerId === "ollama" ? modelId : undefined,
        api_key: apiKey.trim() || undefined,
      });
      setSession(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start discovery.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResumePass2(useAssumptionsOnly = false) {
    if (!session) return;
    setLoading(true);
    setError(null);

    try {
      const res = await resumeSpecDiscovery({
        thread_id: session.thread_id,
        answers: useAssumptionsOnly ? {} : answers,
        use_assumptions_for_blank: true,
        provider: apiKey.trim() || providerId === "ollama" ? providerId : undefined,
        model_id: apiKey.trim() || providerId === "ollama" ? modelId : undefined,
        api_key: apiKey.trim() || undefined,
      });
      setSession(res);
      setActiveTab("decomposition");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to resume discovery.");
    } finally {
      setLoading(false);
    }
  }

  function downloadFile(content: string, filename: string, mime: string) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="border border-[#E3E3E3] bg-[#FFFFFF]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E3E3E3] bg-[#F5F5F5] px-6 py-4">
        <div>
          <p className="font-mono text-[11px] font-medium text-[#581CCB] uppercase">
            Two-Pass Spec-Driven Discovery Workbench · LangGraph interrupt()
          </p>
          <h2 className="mt-0.5 text-lg font-semibold text-[#0C0C0C]">
            Interrogate Unknowns First — Then Generate an Executable Architecture &amp; Eval Pack
          </h2>
        </div>
        <span className="font-mono text-[11px] text-[#6B6B6B]">
          BYOK Live LLM + Structured Fallback · Zero Fake Certainty
        </span>
      </div>

      <div className="grid grid-cols-1 divide-y divide-[#E3E3E3] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        {/* Left: Pass 1 Requirement Intake + BYOK Config */}
        <form onSubmit={handleStartPass1} className="flex flex-col gap-4 p-6 lg:col-span-5">
          <div>
            <label className="mb-1 block font-mono text-[11px] font-medium text-[#4D4D4D] uppercase">
              01 · Business Workflow, Bottleneck, or RFP
            </label>
            <textarea
              rows={6}
              value={workflow}
              onChange={(e) => setWorkflow(e.target.value)}
              required
              minLength={12}
              placeholder="Paste a real business problem, RFP, or operational bottleneck (systems involved, failure pain, what must stay human-reviewed)..."
              className="w-full border border-[#E3E3E3] bg-[#FFFFFF] p-3 text-sm text-[#0C0C0C] placeholder-[#8A8A8A] focus:border-[#8A05FF] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-mono text-[11px] font-medium text-[#4D4D4D] uppercase">
                02 · Monthly Volume
              </label>
              <input
                type="number"
                min={10}
                max={5000000}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="w-full border border-[#E3E3E3] bg-[#FFFFFF] px-3 py-2 font-mono text-xs text-[#0C0C0C]"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] font-medium text-[#4D4D4D] uppercase">
                03 · Data Residency / GRC
              </label>
              <select
                value={sensitivity}
                onChange={(e) =>
                  setSensitivity(e.target.value as "standard" | "regulated_pii" | "strict_vpc")
                }
                className="w-full border border-[#E3E3E3] bg-[#FFFFFF] px-2.5 py-2 text-xs text-[#0C0C0C]"
              >
                <option value="standard">Commercial Cloud (ZDR)</option>
                <option value="regulated_pii">Regulated / PII Redaction</option>
                <option value="strict_vpc">Strict Sovereign VPC</option>
              </select>
            </div>
          </div>

          {/* Optional BYOK Drawer */}
          <details className="border border-[#E3E3E3] bg-[#F5F5F5]">
            <summary className="flex cursor-pointer items-center justify-between px-3 py-2 font-mono text-[11px] font-medium text-[#0C0C0C]">
              <span>Runtime: {apiKey.trim() ? `BYOK (${selectedProvider.label})` : "Structured Fallback (No Key)"}</span>
              <span className="text-[10px] text-[#581CCB]">BYOK Config</span>
            </summary>
            <div className="flex flex-col gap-2.5 border-t border-[#E3E3E3] bg-[#FFFFFF] p-3">
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={providerId}
                  onChange={(e) => handleProviderChange(e.target.value)}
                  className="border border-[#E3E3E3] bg-[#FFFFFF] px-2 py-1.5 text-xs text-[#0C0C0C]"
                >
                  {PROVIDER_OPTIONS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
                <select
                  value={modelId}
                  onChange={(e) => setModelId(e.target.value)}
                  className="border border-[#E3E3E3] bg-[#FFFFFF] px-2 py-1.5 font-mono text-[11px] text-[#0C0C0C]"
                >
                  {selectedProvider.defaultModels.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              {selectedProvider.requiresKey && (
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={`Optional ${selectedProvider.label} API key (session only, never stored)`}
                  className="w-full border border-[#E3E3E3] bg-[#FFFFFF] px-2.5 py-1.5 font-mono text-[11px] text-[#0C0C0C] placeholder-[#8A8A8A]"
                />
              )}
            </div>
          </details>

          <button
            type="submit"
            disabled={loading}
            className="mt-1 bg-[#0C0C0C] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#8A05FF] disabled:opacity-50"
          >
            {loading && !session
              ? "Pass 1: Auditing Blocking Unknowns..."
              : "Start Discovery Audit (Pass 1) →"}
          </button>

          {error && (
            <p className="border border-red-300 bg-red-50 p-3 text-xs text-red-900">{error}</p>
          )}
        </form>

        {/* Right: Two-Pass Interactive Harness Output */}
        <div className="flex flex-col justify-between gap-5 p-6 lg:col-span-7">
          {/* IDLE STATE */}
          {!session && (
            <div className="flex h-full flex-col justify-center gap-5">
              <div>
                <p className="font-mono text-xs text-[#8A05FF]">
                  HOW THIS HARNESS AVOIDS AI SLOP
                </p>
                <h3 className="mt-1 text-xl font-semibold text-[#0C0C0C]">
                  Real architects interrogate missing constraints before recommending a stack.
                </h3>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#4D4D4D]">
                  Powered by a durable LangGraph <code className="font-mono text-xs text-[#581CCB]">interrupt()</code>{" "}
                  workflow. Pass 1 surfaces blocking operational unknowns and pauses for your input;
                  Pass 2 resumes to emit an exportable engineering specification and starter eval suite.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-px border border-[#E3E3E3] bg-[#E3E3E3] sm:grid-cols-2">
                <div className="bg-[#F5F5F5] p-3.5">
                  <p className="font-mono text-[10px] font-semibold text-[#581CCB] uppercase">
                    01 · Atomic Decomposition
                  </p>
                  <p className="mt-1 text-xs text-[#4D4D4D]">
                    Tags every step as Deterministic Code, Single LLM, Agent Harness, or Human Gate.
                  </p>
                </div>
                <div className="bg-[#F5F5F5] p-3.5">
                  <p className="font-mono text-[10px] font-semibold text-[#581CCB] uppercase">
                    02 · 3-Option Trade-Offs
                  </p>
                  <p className="mt-1 text-xs text-[#4D4D4D]">
                    Compares Minimal AI vs. Bounded Workflow vs. Autonomous Agent with cost ranges.
                  </p>
                </div>
                <div className="bg-[#F5F5F5] p-3.5">
                  <p className="font-mono text-[10px] font-semibold text-[#581CCB] uppercase">
                    03 · Failure Mode Register (FMEA)
                  </p>
                  <p className="mt-1 text-xs text-[#4D4D4D]">
                    Names exact production failure modes (loops, drift, PII) and their controls.
                  </p>
                </div>
                <div className="bg-[#F5F5F5] p-3.5">
                  <p className="font-mono text-[10px] font-semibold text-[#581CCB] uppercase">
                    04 · Starter Eval Contract
                  </p>
                  <p className="mt-1 text-xs text-[#4D4D4D]">
                    Exports spec.md + eval_set.json with 5 domain test cases and Go/No-Go gates.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* PASS 1 PAUSED: LANGGRAPH INTERRUPT() */}
          {session && session.status === "awaiting_clarification" && (
            <div className="flex flex-col gap-4">
              <div className="border border-[#8A05FF] bg-[#E7DBFF]/55 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                  <span className="font-semibold text-[#581CCB]">
                    PAUSED AT LANGGRAPH INTERRUPT() · {session.thread_id}
                  </span>
                  <span className="bg-[#FFFFFF] px-2 py-0.5 text-[10px] text-[#0C0C0C]">
                    {session.inference_mode}
                  </span>
                </div>
                <p className="mt-2 text-xs font-semibold text-[#0C0C0C]">
                  Detected Domain: {session.detected_domain} · Systems:{" "}
                  {session.detected_systems.join(", ")}
                </p>
                <p className="mt-1 text-xs text-[#332D5D]">
                  Answer the blocking unknowns below to calibrate the spec, or proceed with
                  explicitly documented assumptions.
                </p>
                {session.inference_note && (
                  <p className="mt-2 border-t border-[#8A05FF]/30 pt-1.5 font-mono text-[10px] text-[#332D5D]">
                    Runtime note: {session.inference_note}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-3">
                {session.blocking_questions.map((q, idx) => (
                  <div key={q.id} className="border border-[#E3E3E3] bg-[#FFFFFF] p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-semibold text-[#581CCB] uppercase">
                        Q{idx + 1} · {q.impact_area}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-[#0C0C0C]">{q.question}</p>
                    <p className="mt-0.5 text-[11px] text-[#6B6B6B]">{q.why_it_matters}</p>
                    <input
                      type="text"
                      value={answers[q.id] ?? ""}
                      onChange={(e) =>
                        setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                      }
                      placeholder={`Default assumption if blank: ${q.default_assumption}`}
                      className="mt-2 w-full border border-[#E3E3E3] bg-[#F5F5F5] px-2.5 py-1.5 text-xs text-[#0C0C0C] placeholder-[#6B6B6B] focus:border-[#8A05FF] focus:bg-[#FFFFFF] focus:outline-none"
                    />
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleResumePass2(false)}
                  className="bg-[#0C0C0C] px-4 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[#8A05FF] disabled:opacity-50"
                >
                  {loading
                    ? "Resuming Thread & Synthesizing Pack..."
                    : "Resume & Generate Engineering Pack →"}
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleResumePass2(true)}
                  className="border border-[#0C0C0C] bg-[#FFFFFF] px-4 py-2.5 text-xs font-medium text-[#0C0C0C] transition-colors hover:bg-[#F5F5F5] disabled:opacity-50"
                >
                  Proceed with Explicit Assumptions
                </button>
              </div>
            </div>
          )}

          {/* PASS 2 COMPLETED: EXECUTABLE ENGINEERING PACK */}
          {session && session.status === "completed" && session.pack && (
            <div className="flex flex-col gap-4">
              {/* Executive Summary Strip */}
              <div className="border border-[#E3E3E3] bg-[#F5F5F5] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="bg-[#0C0C0C] px-2 py-0.5 font-semibold text-white">
                      {session.pack.funding_gate}
                    </span>
                    <span className="bg-[#E7DBFF] px-2 py-0.5 font-semibold text-[#332D5D]">
                      {session.pack.deterministic_share_pct}% DETERMINISTIC / NON-AI
                    </span>
                  </div>
                  <span className="text-[#6B6B6B]">{session.inference_mode}</span>
                </div>
                <h3 className="mt-2.5 text-base font-semibold text-[#0C0C0C]">
                  {session.pack.headline}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#4D4D4D]">
                  {session.pack.executive_summary}
                </p>
                {session.inference_note && (
                  <p className="mt-1.5 font-mono text-[10px] text-[#581CCB]">
                    Runtime note: {session.inference_note}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#E3E3E3] pt-3">
                  <button
                    type="button"
                    onClick={() =>
                      downloadFile(
                        session.pack!.spec_markdown,
                        "spec.md",
                        "text/markdown;charset=utf-8"
                      )
                    }
                    className="bg-[#0C0C0C] px-3 py-1.5 font-mono text-[11px] font-medium text-white hover:bg-[#8A05FF]"
                  >
                    Export spec.md ↓
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadFile(
                        session.pack!.eval_set_json,
                        "eval_set.json",
                        "application/json;charset=utf-8"
                      )
                    }
                    className="border border-[#0C0C0C] bg-[#FFFFFF] px-3 py-1.5 font-mono text-[11px] font-medium text-[#0C0C0C] hover:bg-[#0C0C0C] hover:text-white"
                  >
                    Export eval_set.json ↓
                  </button>
                </div>
              </div>

              {/* 4-Artifact Tabs */}
              <div className="grid grid-cols-2 divide-x divide-y divide-[#E3E3E3] border border-[#E3E3E3] sm:grid-cols-4 sm:divide-y-0">
                {(
                  [
                    ["decomposition", "01 · Decomposition"],
                    ["tradeoffs", "02 · 3-Option Matrix"],
                    ["fmea", "03 · Failure Modes"],
                    ["evals", "04 · Starter Evals"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`px-3 py-2 font-mono text-[11px] font-medium transition-colors ${
                      activeTab === id
                        ? "bg-[#0C0C0C] text-white"
                        : "bg-[#FFFFFF] text-[#4D4D4D] hover:bg-[#F5F5F5]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Tab 1: Atomic Workflow Decomposition */}
              {activeTab === "decomposition" && (
                <div className="divide-y divide-[#E3E3E3] border border-[#E3E3E3]">
                  {session.pack.workflow_decomposition.map((step) => {
                    const badge = ACTOR_BADGE[step.actor_type];
                    return (
                      <div key={step.step_number} className="p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#0C0C0C]">
                            <span className="mr-1.5 font-mono text-[#8A05FF]">
                              0{step.step_number}
                            </span>
                            {step.step_name}
                          </span>
                          <span className={`px-2 py-0.5 font-mono text-[10px] font-semibold ${badge.cls}`}>
                            {badge.label}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#4D4D4D]">{step.rationale}</p>
                        <p className="mt-1 font-mono text-[10px] text-[#6B6B6B]">
                          Guardrail: {step.guardrail}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Tab 2: 3-Option Architecture Trade-Off Matrix */}
              {activeTab === "tradeoffs" && (
                <div className="grid grid-cols-1 gap-3">
                  {session.pack.tradeoff_matrix.map((opt) => (
                    <div
                      key={opt.option_id}
                      className={`border p-3.5 ${
                        opt.recommended
                          ? "border-[#8A05FF] bg-[#E7DBFF]/30"
                          : "border-[#E3E3E3] bg-[#FFFFFF]"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#0C0C0C]">
                          Option {opt.option_id}: {opt.label}
                        </span>
                        {opt.recommended && (
                          <span className="bg-[#8A05FF] px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                            PHASE-1 RECOMMENDED
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[#4D4D4D]">{opt.summary}</p>
                      <div className="mt-2.5 grid grid-cols-2 gap-2 border-t border-[#E3E3E3] pt-2 font-mono text-[10px] sm:grid-cols-4">
                        <div>
                          <span className="text-[#6B6B6B]">Risk:</span>{" "}
                          <strong className="text-[#0C0C0C]">{opt.failure_risk}</strong>
                        </div>
                        <div>
                          <span className="text-[#6B6B6B]">Latency:</span>{" "}
                          <strong className="text-[#0C0C0C]">{opt.latency_profile}</strong>
                        </div>
                        <div>
                          <span className="text-[#6B6B6B]">Effort:</span>{" "}
                          <strong className="text-[#0C0C0C]">{opt.build_effort}</strong>
                        </div>
                        <div>
                          <span className="text-[#6B6B6B]">Est:</span>{" "}
                          <strong className="text-[#581CCB]">{opt.monthly_cost_range_usd}</strong>
                        </div>
                      </div>
                      <p className="mt-1.5 font-mono text-[10px] text-[#6B6B6B]">
                        Assumptions: {opt.cost_assumptions}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Tab 3: Failure Mode Register (FMEA) */}
              {activeTab === "fmea" && (
                <div className="divide-y divide-[#E3E3E3] border border-[#E3E3E3]">
                  {session.pack.fmea_register.map((f) => (
                    <div key={f.id} className="p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#0C0C0C]">
                          <span className="mr-1.5 font-mono text-[#581CCB]">{f.id}</span>
                          {f.failure_mode}
                        </span>
                        <span
                          className={`px-2 py-0.5 font-mono text-[10px] font-semibold ${
                            f.severity === "Critical"
                              ? "bg-[#0C0C0C] text-[#FFFFFF]"
                              : "bg-[#E7DBFF] text-[#332D5D]"
                          }`}
                        >
                          {f.severity}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#4D4D4D]">
                        <strong className="text-[#0C0C0C]">Blast Radius:</strong> {f.blast_radius}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-[#581CCB]">
                        Control: {f.engineering_control}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Tab 4: Day-1 Starter Eval Contract + Assumptions */}
              {activeTab === "evals" && (
                <div className="flex flex-col gap-3">
                  <div className="divide-y divide-[#E3E3E3] border border-[#E3E3E3]">
                    {session.pack.starter_eval_suite.map((ev) => (
                      <div key={ev.case_id} className="p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-semibold text-[#0C0C0C]">
                            {ev.case_id} · {ev.category}
                          </span>
                          <span className="bg-[#E7DBFF] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#332D5D]">
                            {ev.pass_threshold}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#4D4D4D]">{ev.scenario}</p>
                        <p className="mt-0.5 text-[11px] text-[#6B6B6B]">
                          Expected: {ev.expected_behavior}
                        </p>
                      </div>
                    ))}
                  </div>

                  {session.pack.assumptions_used.length > 0 && (
                    <div className="border border-[#E3E3E3] bg-[#F5F5F5] p-3">
                      <p className="font-mono text-[10px] font-semibold text-[#0C0C0C] uppercase">
                        Explicit Assumptions Applied (Unanswered Discovery Questions)
                      </p>
                      <ul className="mt-1.5 space-y-1 text-[11px] text-[#4D4D4D]">
                        {session.pack.assumptions_used.map((a) => (
                          <li key={a}>• {a}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
