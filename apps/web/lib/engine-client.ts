import type {
  ConsultationResponse,
  DiscoveryResponse,
  EvalSuite,
  LiveEvalRunResponse,
  ModelTier,
  RunState,
  SessionKeys,
  UserRole,
} from "./studio-types";

const ENGINE_URL =
  process.env.NEXT_PUBLIC_ENGINE_URL || "http://127.0.0.1:8000";

const KEYS_STORAGE = "agentic_studio_session_keys_v1";

export interface KBDocument {
  doc_id: string;
  title: string;
  content: string;
  roles: string[];
  updated_at: string;
  source: string;
}

export function loadSessionKeys(): SessionKeys {
  if (typeof window === "undefined") {
    return { providerKeys: {}, tavilyApiKey: "" };
  }
  try {
    const raw = window.sessionStorage.getItem(KEYS_STORAGE);
    if (!raw) return { providerKeys: {}, tavilyApiKey: "" };
    return JSON.parse(raw) as SessionKeys;
  } catch {
    return { providerKeys: {}, tavilyApiKey: "" };
  }
}

export function saveSessionKeys(keys: SessionKeys): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(KEYS_STORAGE, JSON.stringify(keys));
  } catch {
    // ignore
  }
}

export async function checkEngineHealth(): Promise<{
  ok: boolean;
  storage?: string;
  kb_documents?: number;
  mcp_tools_registered?: number;
}> {
  try {
    const res = await fetch(`${ENGINE_URL}/health`, { cache: "no-store" });
    if (!res.ok) return { ok: false };
    const data = await res.json();
    return { ok: true, ...data };
  } catch {
    return { ok: false };
  }
}

export async function runConsultation(payload: {
  company_domain?: string;
  workflow_description: string;
  monthly_volume: number;
  data_sensitivity: "standard" | "regulated_pii" | "strict_vpc";
  error_tolerance: "low_regulated" | "medium_reviewable" | "high_exploratory";
  is_rule_based_structured: boolean;
  data_readiness?: "clean_accessible" | "hybrid_partial" | "fragmented_silos";
  strategic_differentiation?: "core_moat" | "cross_system_ops" | "commodity_saas";
}): Promise<ConsultationResponse> {
  const res = await fetch(`${ENGINE_URL}/api/master/consult`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Consultation failed (${res.status}). Start the Python engine on ${ENGINE_URL}.`);
  }
  return res.json();
}

export async function startSpecDiscovery(payload: {
  workflow_requirement: string;
  monthly_volume: number;
  data_sensitivity: "standard" | "regulated_pii" | "strict_vpc";
  provider?: string;
  model_id?: string;
  api_key?: string;
}): Promise<DiscoveryResponse> {
  const res = await fetch(`${ENGINE_URL}/api/discovery/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Discovery Pass 1 failed (${res.status}). Ensure Python engine is running on ${ENGINE_URL}.`);
  }
  return res.json();
}

export async function resumeSpecDiscovery(payload: {
  thread_id: string;
  answers: Record<string, string>;
  use_assumptions_for_blank?: boolean;
  provider?: string;
  model_id?: string;
  api_key?: string;
}): Promise<DiscoveryResponse> {
  const res = await fetch(`${ENGINE_URL}/api/discovery/resume`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Discovery Pass 2 failed (${res.status}).`);
  }
  return res.json();
}

export async function startAgentRun(payload: {
  use_case: string;
  input_payload: Record<string, unknown>;
  provider: string;
  model_tier: ModelTier;
  model_id: string;
  temperature: number;
  max_tokens: number;
  role: UserRole;
  api_key?: string;
  tavily_api_key?: string;
}): Promise<RunState> {
  const res = await fetch(`${ENGINE_URL}/api/runs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Run failed (${res.status}). Ensure Python engine is running on ${ENGINE_URL}.`);
  }
  return res.json();
}

export async function fetchRunHistory(useCase?: string): Promise<RunState[]> {
  const q = useCase ? `?use_case=${encodeURIComponent(useCase)}` : "";
  const res = await fetch(`${ENGINE_URL}/api/runs${q}`, { cache: "no-store" });
  if (!res.ok) return [];
  const data = await res.json();
  return data.runs ?? [];
}

export async function resolveApproval(
  runId: string,
  payload: {
    approval_id: string;
    decision: "approve" | "edit" | "reject";
    edited_args?: Record<string, unknown>;
    reviewer_note: string;
    reviewer_role: UserRole;
  }
): Promise<RunState> {
  const res = await fetch(`${ENGINE_URL}/api/runs/${runId}/approve`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Approval failed (${res.status}).`);
  }
  return res.json();
}

export async function fetchEvalSuite(useCase: string): Promise<EvalSuite> {
  const res = await fetch(`${ENGINE_URL}/api/evals/${useCase}`, {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Eval suite fetch failed (${res.status}).`);
  }
  return res.json();
}

export async function executeLiveEvalSuite(
  useCase: string,
  payload: {
    provider: string;
    model_id: string;
    api_key?: string;
    tavily_api_key?: string;
  }
): Promise<LiveEvalRunResponse> {
  const res = await fetch(`${ENGINE_URL}/api/evals/${useCase}/run`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Live eval run failed (${res.status}).`);
  }
  return res.json();
}

export async function fetchKBDocuments(): Promise<KBDocument[]> {
  const res = await fetch(`${ENGINE_URL}/api/knowledge/documents`, { cache: "no-store" });
  if (!res.ok) return [];
  const data = await res.json();
  return data.documents ?? [];
}

export async function ingestKBDocument(payload: {
  title: string;
  content: string;
  roles: string[];
}): Promise<KBDocument> {
  const res = await fetch(`${ENGINE_URL}/api/knowledge/documents`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Document ingest failed (${res.status}).`);
  }
  const data = await res.json();
  return data.document;
}
