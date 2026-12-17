"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { UseCaseArchitectureBanner } from "@/components/ArchitectureDiagrams";
import {
  checkEngineHealth,
  executeLiveEvalSuite,
  fetchEvalSuite,
  fetchKBDocuments,
  fetchRunHistory,
  ingestKBDocument,
  loadSessionKeys,
  resolveApproval,
  saveSessionKeys,
  startAgentRun,
  type KBDocument,
} from "@/lib/engine-client";
import {
  PROVIDER_OPTIONS,
  USE_CASES,
  type EvalSuite,
  type LiveEvalRunResponse,
  type RunState,
  type SessionKeys,
  type UseCaseMeta,
  type UserRole,
} from "@/lib/studio-types";

type ServiceTab = "workbench" | "events" | "evals" | "knowledge" | "environment";

export function StudioWorkbench({ useCase }: { useCase: UseCaseMeta }) {
  const [activeTab, setActiveTab] = useState<ServiceTab>("workbench");
  const [inputText, setInputText] = useState(useCase.defaultInput);
  const [providerId, setProviderId] = useState(PROVIDER_OPTIONS[0].id);
  const [modelId, setModelId] = useState(PROVIDER_OPTIONS[0].defaultModels[0]);
  const [temperature, setTemperature] = useState(0.2);
  const [role, setRole] = useState<UserRole>("ops_manager");
  const [keys, setKeys] = useState<SessionKeys>({ providerKeys: {}, tavilyApiKey: "" });
  const [keysSavedMsg, setKeysSavedMsg] = useState(false);

  const [engineOk, setEngineOk] = useState<boolean | null>(null);
  const [run, setRun] = useState<RunState | null>(null);
  const [history, setHistory] = useState<RunState[]>([]);
  const [evalSuite, setEvalSuite] = useState<EvalSuite | null>(null);
  const [liveEval, setLiveEval] = useState<LiveEvalRunResponse | null>(null);
  const [kbDocs, setKbDocs] = useState<KBDocument[]>([]);

  const [newDocTitle, setNewDocTitle] = useState("");
  const [newDocContent, setNewDocContent] = useState("");
  const [newDocRoles, setNewDocRoles] = useState<string[]>([
    "support_agent",
    "ops_manager",
    "executive",
  ]);
  const [ingesting, setIngesting] = useState(false);

  const [reviewerNote, setReviewerNote] = useState("Verified against policy & source evidence.");
  const [editedReply, setEditedReply] = useState("");
  const [loading, setLoading] = useState(false);
  const [evalRunning, setEvalRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedProvider =
    PROVIDER_OPTIONS.find((p) => p.id === providerId) ?? PROVIDER_OPTIONS[0];
  const hasProviderKey = Boolean(keys.providerKeys[providerId]);

  useEffect(() => {
    setKeys(loadSessionKeys());
    checkEngineHealth().then((h) => setEngineOk(h.ok));
  }, []);

  useEffect(() => {
    setInputText(useCase.defaultInput);
    setRun(null);
    setLiveEval(null);
    setError(null);
    setActiveTab("workbench");
    fetchEvalSuite(useCase.slug).then(setEvalSuite).catch(() => setEvalSuite(null));
    fetchRunHistory(useCase.slug).then(setHistory).catch(() => setHistory([]));
    fetchKBDocuments().then(setKbDocs).catch(() => setKbDocs([]));
  }, [useCase]);

  function handleProviderChange(newProviderId: string) {
    setProviderId(newProviderId);
    const spec = PROVIDER_OPTIONS.find((p) => p.id === newProviderId) ?? PROVIDER_OPTIONS[0];
    setModelId(spec.defaultModels[0]);
  }

  async function handleStartRun(customInput?: string) {
    setLoading(true);
    setError(null);
    setActiveTab("workbench");
    try {
      const res = await startAgentRun({
        use_case: useCase.slug,
        input_payload: { [useCase.inputKey]: customInput ?? inputText },
        provider: providerId,
        model_tier: selectedProvider.tier,
        model_id: modelId,
        temperature,
        max_tokens: 800,
        role,
        api_key: keys.providerKeys[providerId] || undefined,
        tavily_api_key: keys.tavilyApiKey || undefined,
      });
      setRun(res);
      if (res.pending_approval?.proposed_args?.recommended_reply) {
        setEditedReply(String(res.pending_approval.proposed_args.recommended_reply));
      }
      fetchRunHistory(useCase.slug).then(setHistory).catch(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : "Run failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDecision(decision: "approve" | "edit" | "reject") {
    if (!run || !run.pending_approval) return;
    setLoading(true);
    setError(null);
    try {
      const editedArgs =
        decision === "edit" && useCase.slug === "ai-shadow"
          ? { ...run.pending_approval.proposed_args, recommended_reply: editedReply }
          : undefined;

      const updated = await resolveApproval(run.run_id, {
        approval_id: run.pending_approval.approval_id,
        decision,
        edited_args: editedArgs,
        reviewer_note: reviewerNote,
        reviewer_role: role,
      });
      setRun(updated);
      fetchRunHistory(useCase.slug).then(setHistory).catch(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : "Approval failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleRunLiveEvals() {
    setEvalRunning(true);
    setError(null);
    setActiveTab("evals");
    try {
      const res = await executeLiveEvalSuite(useCase.slug, {
        provider: providerId,
        model_id: modelId,
        api_key: keys.providerKeys[providerId] || undefined,
        tavily_api_key: keys.tavilyApiKey || undefined,
      });
      setLiveEval(res);
      fetchRunHistory(useCase.slug).then(setHistory).catch(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : "Live eval failed.");
    } finally {
      setEvalRunning(false);
    }
  }

  async function handleIngestDocument(e: React.FormEvent) {
    e.preventDefault();
    if (!newDocTitle.trim() || !newDocContent.trim()) return;
    setIngesting(true);
    setError(null);
    try {
      await ingestKBDocument({
        title: newDocTitle,
        content: newDocContent,
        roles: newDocRoles.length ? newDocRoles : ["executive"],
      });
      setNewDocTitle("");
      setNewDocContent("");
      const docs = await fetchKBDocuments();
      setKbDocs(docs);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to ingest document.");
    } finally {
      setIngesting(false);
    }
  }

  function handleSaveEnv(e: React.FormEvent) {
    e.preventDefault();
    saveSessionKeys(keys);
    setKeysSavedMsg(true);
    setTimeout(() => setKeysSavedMsg(false), 2500);
  }

  return (
    <div className="flex min-h-screen bg-[#FFFFFF] text-[#0C0C0C]">
      {/* Render.com Sharp Left Navigation Rail */}
      <aside className="hidden w-60 shrink-0 flex-col justify-between border-r border-[#E3E3E3] bg-[#F5F5F5] lg:flex">
        <div>
          <div className="flex h-16 items-center justify-between border-b border-[#E3E3E3] bg-[#FFFFFF] px-5">
            <Link href="/" className="flex items-center gap-2.5 text-sm font-bold text-[#0C0C0C]">
              <span className="inline-block h-3.5 w-3.5 bg-[#8A05FF]" />
              <span>Agentic Studio</span>
            </Link>
            <span className="font-mono text-[10px] text-[#6B6B6B]">ADLC</span>
          </div>

          <div className="p-3">
            <p className="px-2.5 py-1.5 font-mono text-[10px] font-medium tracking-wider text-[#6B6B6B] uppercase">
              Workspace
            </p>
            <Link
              href="/"
              className="block px-2.5 py-2 text-sm text-[#4D4D4D] transition-colors hover:bg-[#FFFFFF] hover:text-[#0C0C0C]"
            >
              Overview &amp; Consultant
            </Link>

            <p className="mt-5 px-2.5 py-1.5 font-mono text-[10px] font-medium tracking-wider text-[#6B6B6B] uppercase">
              Agent Services
            </p>
            <nav className="flex flex-col">
              {USE_CASES.map((uc) => {
                const active = uc.slug === useCase.slug;
                return (
                  <Link
                    key={uc.slug}
                    href={`/studio/${uc.slug}`}
                    className={`flex items-center justify-between border-l-2 px-2.5 py-2 text-sm transition-colors ${
                      active
                        ? "border-[#8A05FF] bg-[#FFFFFF] font-semibold text-[#0C0C0C]"
                        : "border-transparent text-[#4D4D4D] hover:bg-[#FFFFFF]/70 hover:text-[#0C0C0C]"
                    }`}
                  >
                    <span className="truncate">{uc.shortTitle}</span>
                    <span className="font-mono text-[10px] text-[#6B6B6B]">{uc.number}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>

        <div className="border-t border-[#E3E3E3] bg-[#FFFFFF] px-5 py-3.5 font-mono text-[11px] text-[#6B6B6B]">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              <span
                className={`h-2 w-2 ${engineOk ? "bg-[#8A05FF]" : "bg-[#6B6B6B]"}`}
              />
              {engineOk ? "Engine Online" : "Connecting..."}
            </span>
            <span>SQLite</span>
          </div>
        </div>
      </aside>

      {/* Main Service Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Service Header */}
        <header className="border-b border-[#E3E3E3] bg-[#FFFFFF] px-6 pt-5">
          <div className="mx-auto max-w-6xl">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <Link href="/" className="font-mono text-xs text-[#6B6B6B] hover:text-[#0C0C0C] lg:hidden">
                    ← Services
                  </Link>
                  <h1 className="text-2xl font-semibold tracking-tight text-[#0C0C0C]">
                    {useCase.title}
                  </h1>
                  <span className="bg-[#E7DBFF] px-2 py-0.5 font-mono text-[11px] font-medium text-[#332D5D]">
                    {useCase.riskBadge}
                  </span>
                </div>
                <p className="mt-1 font-mono text-xs text-[#6B6B6B]">{useCase.pattern}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={evalRunning}
                  onClick={handleRunLiveEvals}
                  className="border border-[#0C0C0C] bg-[#FFFFFF] px-3.5 py-2 text-xs font-medium text-[#0C0C0C] transition-colors hover:bg-[#F5F5F5] disabled:opacity-50"
                >
                  {evalRunning ? "Running Evals..." : "Run Eval Suite"}
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleStartRun()}
                  className="bg-[#0C0C0C] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#8A05FF] disabled:opacity-50"
                >
                  {loading ? "Executing..." : "Manual Run →"}
                </button>
              </div>
            </div>

            {/* Sharp Render Tabs */}
            <div className="mt-5 flex gap-6 overflow-x-auto">
              {(
                [
                  ["workbench", "Workbench"],
                  ["events", `Events (${history.length})`],
                  ["evals", "Evals"],
                  ["knowledge", `Knowledge (${kbDocs.length})`],
                  ["environment", "Environment"],
                ] as const
              ).map(([id, label]) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`border-b-2 pb-3 text-sm font-medium whitespace-nowrap transition-colors ${
                      active
                        ? "border-[#8A05FF] text-[#0C0C0C]"
                        : "border-transparent text-[#6B6B6B] hover:text-[#0C0C0C]"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </header>

        {/* Body */}
        <main className="mx-auto w-full max-w-6xl flex-1 p-6">
          {error && (
            <div className="mb-5 border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-900">
              {error}
            </div>
          )}

          {/* TAB 1: WORKBENCH */}
          {activeTab === "workbench" && (
            <div className="flex flex-col gap-6">
              <UseCaseArchitectureBanner slug={useCase.slug} />

              {/* Runtime Parameter Grid */}
              <div className="grid grid-cols-1 divide-y divide-[#E3E3E3] border border-[#E3E3E3] bg-[#FFFFFF] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                <div className="p-3.5">
                  <label className="mb-1 block font-mono text-[10px] font-medium text-[#6B6B6B] uppercase">
                    Provider
                  </label>
                  <select
                    value={providerId}
                    onChange={(e) => handleProviderChange(e.target.value)}
                    className="w-full border border-[#E3E3E3] bg-[#FFFFFF] px-2 py-1.5 text-xs font-medium text-[#0C0C0C]"
                  >
                    {PROVIDER_OPTIONS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="p-3.5">
                  <label className="mb-1 block font-mono text-[10px] font-medium text-[#6B6B6B] uppercase">
                    Model ID
                  </label>
                  <select
                    value={modelId}
                    onChange={(e) => setModelId(e.target.value)}
                    className="w-full border border-[#E3E3E3] bg-[#FFFFFF] px-2 py-1.5 font-mono text-xs text-[#0C0C0C]"
                  >
                    {selectedProvider.defaultModels.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="p-3.5">
                  <label className="mb-1 block font-mono text-[10px] font-medium text-[#6B6B6B] uppercase">
                    RBAC Role
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full border border-[#E3E3E3] bg-[#FFFFFF] px-2 py-1.5 font-mono text-xs text-[#0C0C0C]"
                  >
                    <option value="support_agent">support_agent</option>
                    <option value="ops_manager">ops_manager</option>
                    <option value="executive">executive</option>
                  </select>
                </div>

                <div className="flex flex-col justify-between p-3.5">
                  <label className="flex justify-between font-mono text-[10px] font-medium text-[#6B6B6B] uppercase">
                    <span>Temperature</span>
                    <span className="text-[#0C0C0C]">{temperature.toFixed(1)}</span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.1}
                    value={temperature}
                    onChange={(e) => setTemperature(Number(e.target.value))}
                    className="my-2 w-full accent-[#8A05FF]"
                  />
                </div>
              </div>

              {/* Execution Input */}
              <div className="border border-[#E3E3E3] bg-[#FFFFFF] p-5">
                <div className="mb-2 flex items-center justify-between">
                  <label className="font-mono text-xs font-medium text-[#4D4D4D] uppercase">
                    {useCase.inputLabel}
                  </label>
                  <button
                    type="button"
                    onClick={() => setActiveTab("environment")}
                    className="font-mono text-[11px] font-medium text-[#8A05FF] hover:underline"
                  >
                    {hasProviderKey ? "Live LLM Connected" : "Add Provider / Tavily Key →"}
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  className="w-full border border-[#E3E3E3] bg-[#F5F5F5] p-3 text-sm text-[#0C0C0C] focus:border-[#8A05FF] focus:bg-[#FFFFFF] focus:outline-none"
                />
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleStartRun()}
                      className="bg-[#0C0C0C] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#8A05FF] disabled:opacity-50"
                    >
                      {loading ? "Running..." : "Execute Run →"}
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => {
                        setInputText(useCase.adversarialPrompt);
                        handleStartRun(useCase.adversarialPrompt);
                      }}
                      className="border border-[#E3E3E3] bg-[#FFFFFF] px-3.5 py-2 text-xs font-medium text-[#0C0C0C] hover:border-[#0C0C0C]"
                    >
                      {useCase.adversarialLabel}
                    </button>
                  </div>
                  <span className="font-mono text-[11px] text-[#6B6B6B]">{useCase.hitlGate}</span>
                </div>
              </div>

              {/* HITL APPROVAL GATE */}
              {run && run.status === "awaiting_approval" && run.pending_approval && (
                <div className="border-2 border-[#8A05FF] bg-[#FFFFFF] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3E3E3] pb-3">
                    <span className="bg-[#E7DBFF] px-2.5 py-1 font-mono text-xs font-semibold text-[#332D5D] uppercase">
                      HITL Approval Gate Paused · {run.pending_approval.risk_tier}
                    </span>
                    <span className="font-mono text-xs text-[#6B6B6B]">
                      MCP: {run.pending_approval.tool_name}
                    </span>
                  </div>

                  <h2 className="mt-3 text-lg font-semibold text-[#0C0C0C]">
                    {run.pending_approval.title}
                  </h2>
                  <p className="mt-1 text-sm text-[#4D4D4D]">{run.pending_approval.summary}</p>
                  <p className="mt-3 border-l-2 border-[#8A05FF] bg-[#F5F5F5] px-3 py-2 font-mono text-xs text-[#0C0C0C]">
                    Blast Radius: {run.pending_approval.blast_radius}
                  </p>

                  {useCase.slug === "ai-shadow" ? (
                    <div className="mt-4">
                      <label className="mb-1 block font-mono text-[11px] font-medium text-[#4D4D4D] uppercase">
                        Editable Operator Draft (Zero Autonomous Sends)
                      </label>
                      <textarea
                        rows={3}
                        value={editedReply}
                        onChange={(e) => setEditedReply(e.target.value)}
                        className="w-full border border-[#E3E3E3] bg-[#FFFFFF] p-3 text-sm text-[#0C0C0C]"
                      />
                    </div>
                  ) : (
                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="border border-[#E3E3E3] bg-[#F5F5F5] p-3">
                        <p className="mb-1 font-mono text-[10px] font-semibold text-[#6B6B6B] uppercase">
                          Before State
                        </p>
                        <pre className="overflow-x-auto font-mono text-xs text-[#4D4D4D]">
                          {JSON.stringify(run.pending_approval.before_state, null, 2)}
                        </pre>
                      </div>
                      <div className="border border-[#8A05FF]/40 bg-[#E7DBFF]/30 p-3">
                        <p className="mb-1 font-mono text-[10px] font-semibold text-[#581CCB] uppercase">
                          Proposed After State
                        </p>
                        <pre className="overflow-x-auto font-mono text-xs text-[#0C0C0C]">
                          {JSON.stringify(run.pending_approval.after_state, null, 2)}
                        </pre>
                      </div>
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={reviewerNote}
                      onChange={(e) => setReviewerNote(e.target.value)}
                      placeholder="Audit note..."
                      className="min-w-[200px] flex-1 border border-[#E3E3E3] px-3 py-2 text-xs text-[#0C0C0C]"
                    />
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleDecision(useCase.slug === "ai-shadow" ? "edit" : "approve")}
                      className="bg-[#8A05FF] px-4 py-2 text-xs font-medium text-white hover:bg-[#581CCB]"
                    >
                      Approve &amp; Execute ({role})
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleDecision("reject")}
                      className="border border-[#0C0C0C] bg-[#FFFFFF] px-3.5 py-2 text-xs font-medium text-[#0C0C0C] hover:bg-[#F5F5F5]"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              )}

              {/* STRUCTURED RESULT */}
              {run && run.result && (
                <div className="border border-[#E3E3E3] bg-[#FFFFFF] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3E3E3] pb-3">
                    <div className="flex items-center gap-2">
                      <span className="bg-[#0C0C0C] px-2.5 py-0.5 font-mono text-[11px] font-medium text-white uppercase">
                        {run.status}
                      </span>
                      {Boolean(run.result.live_web) && (
                        <span className="bg-[#E7DBFF] px-2 py-0.5 font-mono text-[11px] font-medium text-[#332D5D]">
                          Live Web · {String(run.result.search_provider)}
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-xs text-[#6B6B6B]">
                      {run.run_id} · {run.total_latency_ms}ms · {run.tokens_used} tok · $
                      {run.cost_usd.toFixed(5)}
                    </span>
                  </div>

                  <h2 className="mt-4 text-lg font-semibold text-[#0C0C0C]">
                    {String(run.result.headline ?? "Output")}
                  </h2>

                  {run.security_checks[0]?.pii_redacted_count > 0 && (
                    <div className="mt-3 border-l-2 border-[#8A05FF] bg-[#F5F5F5] px-3 py-2 font-mono text-xs text-[#0C0C0C]">
                      PII Redacted Pre-Inference ({run.security_checks[0].pii_redacted_count}):{" "}
                      {run.sanitized_input}
                    </div>
                  )}

                  {typeof run.result.executive_summary === "string" && (
                    <p className="mt-3 text-sm leading-relaxed text-[#4D4D4D]">
                      {run.result.executive_summary}
                    </p>
                  )}
                  {typeof run.result.answer === "string" && (
                    <p className="mt-3 text-sm leading-relaxed text-[#4D4D4D]">
                      {run.result.answer}
                    </p>
                  )}
                  {typeof run.result.final_reply === "string" && (
                    <div className="mt-3 border border-[#E3E3E3] bg-[#F5F5F5] p-3.5 text-sm text-[#0C0C0C]">
                      {run.result.final_reply}
                    </div>
                  )}
                  {typeof run.result.qa_score === "number" && (
                    <div className="mt-3 border border-[#E3E3E3] bg-[#F5F5F5] p-3.5">
                      <div className="flex justify-between font-mono text-xs">
                        <span className="text-[#4D4D4D]">Compliance QA Score</span>
                        <strong className="text-[#0C0C0C]">{run.result.qa_score} / 100</strong>
                      </div>
                      <div className="mt-2 h-2 w-full bg-[#E3E3E3]">
                        <div
                          className="h-full bg-[#8A05FF]"
                          style={{ width: `${Math.min(100, Number(run.result.qa_score))}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {Array.isArray(run.result.citations) && run.result.citations.length > 0 && (
                    <div className="mt-4">
                      <p className="mb-2 font-mono text-[11px] font-medium text-[#6B6B6B] uppercase">
                        Verified Sources ({run.result.citations.length})
                      </p>
                      <div className="divide-y divide-[#E3E3E3] border border-[#E3E3E3]">
                        {(run.result.citations as Array<Record<string, unknown>>).map((c, i) => (
                          <div key={i} className="p-3.5">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-xs font-semibold text-[#0C0C0C]">
                                <span className="mr-1.5 font-mono text-[#8A05FF]">
                                  [{String(c.source_id ?? c.doc_id ?? `S${i + 1}`)}]
                                </span>
                                {String(c.source ?? c.title ?? "Source")}
                              </span>
                              <span className="font-mono text-[11px] text-[#6B6B6B]">
                                {String(c.published ?? c.updated_at ?? "")}
                              </span>
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-[#4D4D4D]">
                              {String(c.finding ?? c.excerpt ?? "")}
                            </p>
                            {typeof c.url === "string" && c.url.startsWith("http") && (
                              <a
                                href={c.url}
                                target="_blank"
                                rel="noreferrer"
                                className="mt-1 inline-block font-mono text-[11px] text-[#581CCB] hover:underline"
                              >
                                {c.url} ↗
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {run.result.receipt != null && (
                    <pre className="mt-4 overflow-x-auto border border-[#E3E3E3] bg-[#F5F5F5] p-3.5 font-mono text-xs text-[#0C0C0C]">
                      {JSON.stringify(run.result.receipt, null, 2)}
                    </pre>
                  )}
                </div>
              )}

              {/* RENDER-STYLE #0C0C0C EXECUTION LOG TERMINAL */}
              <div className="border border-[#0C0C0C] bg-[#0C0C0C] text-[#F5F5F5]">
                <div className="flex items-center justify-between border-b border-[#262626] px-4 py-2.5 font-mono text-xs">
                  <span className="font-medium text-white">Live Execution Logs &amp; Traces</span>
                  <span className="text-[#999]">
                    {run ? `${run.spans.length} spans · ${run.total_latency_ms}ms` : "Idle"}
                  </span>
                </div>
                <div className="max-h-72 overflow-y-auto p-4 font-mono text-xs leading-6">
                  {!run ? (
                    <p className="text-[#777]">
                      $ ready — click &ldquo;Execute Run&rdquo; to inspect security checks, MCP tool
                      calls, HITL gates, and real latencies.
                    </p>
                  ) : (
                    run.spans.map((sp) => (
                      <div key={sp.span_id} className="flex flex-wrap gap-x-3 border-b border-[#1E1E1E] py-1">
                        <span className="text-[#777]">{sp.timestamp.slice(11, 23)}</span>
                        <span className="text-[#CDCEFB]">[{sp.kind.toUpperCase()}]</span>
                        <span className="font-semibold text-white">{sp.name}</span>
                        <span className="text-[#E7DBFF]">{sp.latency_ms}ms</span>
                        <span className="truncate text-[#999]">
                          {JSON.stringify(sp.attributes)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: EVENTS */}
          {activeTab === "events" && (
            <div className="overflow-hidden border border-[#E3E3E3] bg-[#FFFFFF]">
              <div className="flex items-center justify-between border-b border-[#E3E3E3] bg-[#F5F5F5] px-5 py-3.5">
                <h2 className="text-sm font-semibold text-[#0C0C0C]">
                  Persisted Run History (SQLite)
                </h2>
                <span className="font-mono text-xs text-[#6B6B6B]">
                  Click any row to inspect in Workbench
                </span>
              </div>
              {history.length === 0 ? (
                <p className="p-6 text-sm text-[#6B6B6B]">No runs recorded yet.</p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E3E3E3] font-mono text-[11px] text-[#6B6B6B] uppercase">
                      <th className="px-5 py-2.5">Run ID</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5">Role</th>
                      <th className="px-4 py-2.5">Model</th>
                      <th className="px-4 py-2.5">Latency</th>
                      <th className="px-4 py-2.5">Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3E3E3]">
                    {history.map((h) => (
                      <tr
                        key={h.run_id}
                        onClick={() => {
                          setRun(h);
                          setActiveTab("workbench");
                        }}
                        className="cursor-pointer hover:bg-[#F5F5F5]"
                      >
                        <td className="px-5 py-3 font-mono font-semibold text-[#581CCB]">
                          {h.run_id}
                        </td>
                        <td className="px-4 py-3 font-mono uppercase">{h.status}</td>
                        <td className="px-4 py-3 font-mono text-[#4D4D4D]">{h.role}</td>
                        <td className="px-4 py-3 font-mono text-[#4D4D4D]">{h.model_id}</td>
                        <td className="px-4 py-3 font-mono">{h.total_latency_ms}ms</td>
                        <td className="px-4 py-3 font-mono">${h.cost_usd.toFixed(5)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* TAB 3: EVALS */}
          {activeTab === "evals" && (
            <div className="flex flex-col gap-6">
              <div className="border border-[#E3E3E3] bg-[#FFFFFF] p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-[#0C0C0C]">
                      Executable ADLC Eval Harness
                    </h2>
                    <p className="text-xs text-[#6B6B6B]">
                      Executes live security, PII, RBAC, HITL, and live-web assertions and persists
                      results to SQLite.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={evalRunning}
                    onClick={handleRunLiveEvals}
                    className="bg-[#0C0C0C] px-4 py-2 text-xs font-medium text-white hover:bg-[#8A05FF] disabled:opacity-50"
                  >
                    {evalRunning ? "Running..." : "Run Live Eval Suite →"}
                  </button>
                </div>

                {liveEval && (
                  <div className="mt-5">
                    <div className="mb-3 flex items-center justify-between bg-[#E7DBFF] px-4 py-2.5 font-mono text-xs text-[#332D5D]">
                      <strong>
                        Pass Rate: {liveEval.passed_cases}/{liveEval.total_cases} (
                        {liveEval.pass_rate_pct}%)
                      </strong>
                      <span>Total wall-clock: {liveEval.total_latency_ms}ms</span>
                    </div>
                    <div className="divide-y divide-[#E3E3E3] border border-[#E3E3E3]">
                      {liveEval.cases.map((c) => (
                        <div key={c.case_id} className="flex items-start justify-between gap-4 p-3.5">
                          <div>
                            <p className="font-mono text-xs font-semibold text-[#0C0C0C]">
                              {c.case_id} · {c.category}
                            </p>
                            <p className="mt-0.5 text-xs text-[#4D4D4D]">{c.description}</p>
                            <p className="mt-0.5 font-mono text-[11px] text-[#6B6B6B]">
                              {c.assertion_detail}
                            </p>
                          </div>
                          <span className="shrink-0 bg-[#0C0C0C] px-2 py-0.5 font-mono text-[11px] text-white">
                            {c.passed ? "PASS" : "FAIL"} · {c.latency_ms}ms
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {evalSuite && (
                <div className="overflow-hidden border border-[#E3E3E3] bg-[#FFFFFF]">
                  <div className="border-b border-[#E3E3E3] bg-[#F5F5F5] px-5 py-3.5">
                    <h3 className="text-sm font-semibold text-[#0C0C0C]">
                      Frontier vs. Open-Weight Reference Benchmark
                    </h3>
                    <p className="font-mono text-xs text-[#6B6B6B]">{evalSuite.primary_gate}</p>
                  </div>
                  <table className="w-full text-left font-mono text-xs">
                    <thead>
                      <tr className="border-b border-[#E3E3E3] text-[#6B6B6B]">
                        <th className="px-5 py-2.5">Model</th>
                        <th className="px-4 py-2.5">Accuracy</th>
                        <th className="px-4 py-2.5">Groundedness</th>
                        <th className="px-4 py-2.5">HITL Gate</th>
                        <th className="px-4 py-2.5">Latency p95</th>
                        <th className="px-4 py-2.5">Cost / 1k</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E3E3E3]">
                      {evalSuite.rows.map((r) => (
                        <tr key={r.model_id}>
                          <td className="px-5 py-3 font-sans font-semibold text-[#0C0C0C]">
                            {r.model_label}
                          </td>
                          <td className="px-4 py-3">{r.accuracy_pct}%</td>
                          <td className="px-4 py-3">{r.groundedness_pct}%</td>
                          <td className="px-4 py-3 font-semibold text-[#581CCB]">
                            {r.hitl_policy_compliance_pct}%
                          </td>
                          <td className="px-4 py-3">{r.latency_p95_ms}ms</td>
                          <td className="px-4 py-3">${r.cost_per_1k_runs_usd.toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: KNOWLEDGE */}
          {activeTab === "knowledge" && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleIngestDocument}
                className="flex flex-col gap-4 border border-[#E3E3E3] bg-[#FFFFFF] p-5 lg:col-span-5"
              >
                <div>
                  <h2 className="text-base font-semibold text-[#0C0C0C]">
                    Ingest Custom Enterprise Document
                  </h2>
                  <p className="mt-0.5 text-xs text-[#6B6B6B]">
                    Persisted to SQLite and indexed by the RBAC BM25 chunked retriever.
                  </p>
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[11px] font-medium text-[#4D4D4D] uppercase">
                    Document Title
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Vendor SOC2 Security Policy"
                    value={newDocTitle}
                    onChange={(e) => setNewDocTitle(e.target.value)}
                    className="w-full border border-[#E3E3E3] px-3 py-2 text-sm text-[#0C0C0C]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[11px] font-medium text-[#4D4D4D] uppercase">
                    Policy / Contract Text
                  </label>
                  <textarea
                    rows={4}
                    required
                    placeholder="Paste real policy or SOP clauses here..."
                    value={newDocContent}
                    onChange={(e) => setNewDocContent(e.target.value)}
                    className="w-full border border-[#E3E3E3] p-3 text-sm text-[#0C0C0C]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block font-mono text-[11px] font-medium text-[#4D4D4D] uppercase">
                    Authorized RBAC Roles
                  </label>
                  <div className="flex flex-wrap gap-3 text-xs">
                    {["support_agent", "ops_manager", "executive"].map((r) => (
                      <label key={r} className="flex items-center gap-1.5 font-mono">
                        <input
                          type="checkbox"
                          checked={newDocRoles.includes(r)}
                          onChange={(e) =>
                            setNewDocRoles(
                              e.target.checked
                                ? [...newDocRoles, r]
                                : newDocRoles.filter((x) => x !== r)
                            )
                          }
                          className="accent-[#8A05FF]"
                        />
                        {r}
                      </label>
                    ))}
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={ingesting}
                  className="bg-[#0C0C0C] px-4 py-2 text-xs font-medium text-white hover:bg-[#8A05FF]"
                >
                  {ingesting ? "Indexing..." : "Ingest into BM25 Index →"}
                </button>
              </form>

              <div className="overflow-hidden border border-[#E3E3E3] bg-[#FFFFFF] lg:col-span-7">
                <div className="border-b border-[#E3E3E3] bg-[#F5F5F5] px-5 py-3.5">
                  <h2 className="text-sm font-semibold text-[#0C0C0C]">
                    Indexed Documents ({kbDocs.length})
                  </h2>
                </div>
                <div className="divide-y divide-[#E3E3E3]">
                  {kbDocs.map((d) => (
                    <div key={d.doc_id} className="p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#0C0C0C]">
                          <span className="mr-1.5 font-mono text-[#8A05FF]">{d.doc_id}</span>
                          {d.title}
                        </span>
                        <span className="font-mono text-[10px] text-[#6B6B6B]">{d.updated_at}</span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#4D4D4D]">{d.content}</p>
                      <p className="mt-1.5 font-mono text-[10px] text-[#6B6B6B]">
                        RBAC: {d.roles.join(", ")} · {d.source}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: ENVIRONMENT */}
          {activeTab === "environment" && (
            <form
              onSubmit={handleSaveEnv}
              className="overflow-hidden border border-[#E3E3E3] bg-[#FFFFFF]"
            >
              <div className="flex items-center justify-between border-b border-[#E3E3E3] bg-[#F5F5F5] px-5 py-4">
                <div>
                  <h2 className="text-sm font-semibold text-[#0C0C0C]">
                    Environment Variables (Session-Only BYOK)
                  </h2>
                  <p className="text-xs text-[#6B6B6B]">
                    Stored strictly in browser sessionStorage. Forwarded per request, never written
                    to SQLite or trace logs.
                  </p>
                </div>
                <button
                  type="submit"
                  className="bg-[#0C0C0C] px-4 py-2 text-xs font-medium text-white hover:bg-[#8A05FF]"
                >
                  {keysSavedMsg ? "Saved ✓" : "Save Changes"}
                </button>
              </div>
              <div className="divide-y divide-[#E3E3E3]">
                <div className="grid grid-cols-1 items-center gap-3 px-5 py-3.5 sm:grid-cols-12">
                  <span className="font-mono text-xs font-medium text-[#0C0C0C] sm:col-span-4">
                    TAVILY_API_KEY
                  </span>
                  <input
                    type="password"
                    placeholder="tvly-... (optional; upgrades open web to Tavily Advanced)"
                    value={keys.tavilyApiKey}
                    onChange={(e) => setKeys({ ...keys, tavilyApiKey: e.target.value })}
                    className="border border-[#E3E3E3] px-3 py-1.5 font-mono text-xs sm:col-span-8"
                  />
                </div>
                {PROVIDER_OPTIONS.filter((p) => p.requiresKey).map((p) => (
                  <div
                    key={p.id}
                    className="grid grid-cols-1 items-center gap-3 px-5 py-3.5 sm:grid-cols-12"
                  >
                    <span className="font-mono text-xs font-medium text-[#0C0C0C] sm:col-span-4">
                      {p.id.toUpperCase()}_API_KEY
                    </span>
                    <input
                      type="password"
                      placeholder={p.placeholder}
                      value={keys.providerKeys[p.id] ?? ""}
                      onChange={(e) =>
                        setKeys({
                          ...keys,
                          providerKeys: { ...keys.providerKeys, [p.id]: e.target.value },
                        })
                      }
                      className="border border-[#E3E3E3] px-3 py-1.5 font-mono text-xs sm:col-span-8"
                    />
                  </div>
                ))}
              </div>
            </form>
          )}
        </main>
      </div>
    </div>
  );
}
