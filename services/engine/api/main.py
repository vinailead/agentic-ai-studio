from __future__ import annotations

import os
from datetime import UTC, datetime
from typing import Any
from uuid import uuid4

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from adlc.evals import get_eval_suite
from adlc.harness import GLOBAL_HARNESS
from adlc.live_evals import run_live_eval_suite
from adlc.live_llm import list_provider_specs
from adlc.mcp_registry import GLOBAL_MCP_REGISTRY
from adlc.models import ApprovalDecisionRequest, StartRunRequest
from adlc.observability import GLOBAL_RUN_STORE
from adlc.router import MODEL_CATALOG
from adlc.storage import GLOBAL_SQLITE_STORE
from agents.master_consultant import ConsultationRequest, run_master_consultation
from agents.spec_discovery import (
    DiscoveryResumeRequest,
    DiscoveryStartRequest,
    resume_spec_discovery,
    start_spec_discovery,
)
from agents.zendesk_ces import (
    GLOBAL_CES_STORE,
    SEED_TICKETS,
    CorrectionRequest,
    ScoreTicketRequest,
    run_shadow_batch_trial,
    score_zendesk_ticket,
)
from mcp_servers.enterprise_tools import _ensure_seed_documents, register_all_mcp_tools

register_all_mcp_tools()
_ensure_seed_documents()

app = FastAPI(
    title="Agentic AI Studio — Enterprise ADLC Engine",
    version="0.3.0",
    description="SQLite-persisted ADLC Harness, BM25 Chunked RBAC Retrieval, Live Web Search, MCP v2, HITL & Live Evals.",
)

origins = os.getenv(
    "ALLOWED_ORIGINS",
    "http://localhost:3000,http://127.0.0.1:3000,http://localhost:3001,http://127.0.0.1:3001",
).split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in origins],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class LiveEvalRequest(BaseModel):
    provider: str = "together"
    model_id: str = "meta-llama/Llama-3.3-70B-Instruct-Turbo"
    api_key: str | None = None
    tavily_api_key: str | None = None


class IngestDocumentRequest(BaseModel):
    doc_id: str | None = None
    title: str = Field(min_length=3)
    content: str = Field(min_length=10)
    roles: list[str] = Field(default_factory=lambda: ["support_agent", "ops_manager", "executive"])


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "storage": "sqlite",
        "mcp_tools_registered": len(GLOBAL_MCP_REGISTRY.list_tools()),
        "models_available": len(MODEL_CATALOG),
        "providers_available": len(list_provider_specs()),
        "kb_documents": len(GLOBAL_SQLITE_STORE.list_documents()),
    }


@app.get("/api/providers")
def get_providers() -> dict[str, Any]:
    return {
        "providers": list_provider_specs(),
        "tavily_env_configured": bool(os.getenv("TAVILY_API_KEY")),
    }


@app.get("/api/catalog")
def get_catalog() -> dict[str, Any]:
    return {
        "models": [m.model_dump() for m in MODEL_CATALOG.values()],
        "providers": list_provider_specs(),
        "mcp_tools": GLOBAL_MCP_REGISTRY.list_tools(),
    }


@app.get("/api/knowledge/documents")
def list_kb_documents() -> dict[str, Any]:
    _ensure_seed_documents()
    return {"documents": GLOBAL_SQLITE_STORE.list_documents()}


@app.post("/api/knowledge/documents")
def ingest_kb_document(req: IngestDocumentRequest) -> dict[str, Any]:
    doc_id = req.doc_id or f"DOC-{uuid4().hex[:6].upper()}"
    doc = GLOBAL_SQLITE_STORE.upsert_document(
        doc_id=doc_id,
        title=req.title.strip(),
        content=req.content.strip(),
        roles=req.roles,
        updated_at=datetime.now(UTC).strftime("%Y-%m-%d"),
        source="user_ingested",
    )
    return {"document": doc}


@app.post("/api/master/consult")
def master_consult(req: ConsultationRequest) -> dict[str, Any]:
    return run_master_consultation(req).model_dump()


@app.post("/api/discovery/start")
def discovery_start(req: DiscoveryStartRequest) -> dict[str, Any]:
    return start_spec_discovery(req).model_dump()


@app.post("/api/discovery/resume")
def discovery_resume(req: DiscoveryResumeRequest) -> dict[str, Any]:
    try:
        return resume_spec_discovery(req).model_dump()
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.get("/api/runs")
def list_runs(use_case: str | None = Query(default=None)) -> dict[str, Any]:
    return {"runs": [r.model_dump() for r in GLOBAL_RUN_STORE.list_runs(use_case=use_case, limit=25)]}


@app.post("/api/runs")
def create_run(req: StartRunRequest) -> dict[str, Any]:
    try:
        run = GLOBAL_HARNESS.start_run(req)
        return run.model_dump()
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/runs/{run_id}")
def get_run(run_id: str) -> dict[str, Any]:
    run = GLOBAL_RUN_STORE.get(run_id)
    if run is None:
        raise HTTPException(status_code=404, detail="Run not found")
    return run.model_dump()


@app.post("/api/runs/{run_id}/approve")
def approve_run(run_id: str, req: ApprovalDecisionRequest) -> dict[str, Any]:
    try:
        run = GLOBAL_HARNESS.resolve_approval(run_id, req)
        return run.model_dump()
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/evals/{use_case}")
def evals(use_case: str) -> dict[str, Any]:
    return get_eval_suite(use_case)


@app.get("/api/evals/{use_case}/history")
def eval_history(use_case: str) -> dict[str, Any]:
    return {"runs": GLOBAL_SQLITE_STORE.list_eval_runs(use_case=use_case, limit=15)}


@app.post("/api/evals/{use_case}/run")
def run_evals(use_case: str, req: LiveEvalRequest) -> dict[str, Any]:
    return run_live_eval_suite(
        use_case=use_case,
        provider=req.provider,
        model_id=req.model_id,
        api_key=req.api_key,
        tavily_api_key=req.tavily_api_key,
    )


# ------------------------------------------------------------------
# Flagship Real-World Solution: Zendesk CES & Slack Escalation Agent
# ------------------------------------------------------------------
@app.get("/api/zendesk/tickets")
def zendesk_list_tickets() -> dict[str, Any]:
    return {
        "tickets": [t.model_dump() for t in SEED_TICKETS],
        "scores": GLOBAL_CES_STORE.list_scores(),
        "corrections": GLOBAL_CES_STORE.list_corrections(),
    }


@app.post("/api/zendesk/score")
def zendesk_score_ticket(req: ScoreTicketRequest) -> dict[str, Any]:
    return score_zendesk_ticket(req).model_dump()


@app.post("/api/zendesk/correct")
def zendesk_correct_ticket(req: CorrectionRequest) -> dict[str, Any]:
    try:
        return GLOBAL_CES_STORE.record_correction(req)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/api/zendesk/trial")
def zendesk_shadow_trial(req: LiveEvalRequest) -> dict[str, Any]:
    return run_shadow_batch_trial(
        provider=req.provider,
        model_id=req.model_id,
        api_key=req.api_key,
    )
