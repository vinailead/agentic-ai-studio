# Agentic AI Studio — Enterprise Harness, MCP & Reliability Lab

An open, glass-box reference architecture for **Spec-Driven AI Discovery**, **Durable LangGraph Harnesses**, **Risk-Tiered Model Context Protocol (MCP)**, **Shadow-Mode Evaluation**, and **Human-in-the-Loop (HITL) Governance**.

Built by **Vinoth Nataraj** — AI Solutions Architect & Builder.

---

## Why This Repo Exists

Most AI demos only show a happy-path prompt. Enterprise production systems fail on **webhook loops, rubric drift, unauthorized writes, PII leakage, and runaway token spend**.

This repository demonstrates a production-grade **Agent Development Lifecycle (ADLC)** stack where every workflow is inspectable, testable, and calibrated in shadow mode before touching live customers or systems of record.

---

## Core Engineering Pillars

| Pillar | Implementation in This Repo |
| :--- | :--- |
| **Two-Pass Spec-Driven Discovery (`LangGraph interrupt()`)** | [`services/engine/agents/spec_discovery.py`](services/engine/agents/spec_discovery.py) — Pass 1 interrogates blocking operational unknowns and pauses via `interrupt()`; Pass 2 resumes via `Command(resume=...)` to emit an Atomic Workflow Decomposition, 3-Option Trade-Off Matrix, Failure Mode Register (FMEA), and exportable `spec.md` + `eval_set.json`. |
| **Risk-Tiered MCP Tool Registry (`mcp` v2.3+)** | [`services/engine/adlc/mcp_registry.py`](services/engine/adlc/mcp_registry.py) — Enforces strict `TIER_0_READ`, `TIER_1_DRAFT`, and `TIER_2_WRITE_HITL` execution locks with role-based access control. |
| **Security & Context Governance** | [`services/engine/adlc/security.py`](services/engine/adlc/security.py) & [`services/engine/adlc/retriever.py`](services/engine/adlc/retriever.py) — Ingress PII redaction, prompt-injection screening, and BM25 RBAC zero-leak retrieval with evidence-sufficiency abstention. |
| **Shadow-Mode Calibration & Support Lead Overrides** | [`services/engine/agents/zendesk_ces.py`](services/engine/agents/zendesk_ces.py) — Real-world Zendesk Customer Effort Score (1–5) & Slack escalation harness with deterministic pre-signals, SHA-256 webhook loop guard, 24h Slack deduplication, SQLite Support Lead override log, and a 12-ticket Shadow-Mode Batch Trial. |
| **Model-Agnostic BYOK + Structured Fallback** | [`services/engine/adlc/live_llm.py`](services/engine/adlc/live_llm.py) — Works out of the box with zero keys via structured fallback, or live via session-only BYOK across **Anthropic Claude, OpenAI, Google Gemini, Together AI, Nebius AI Studio, Groq, and local Ollama**. |
| **Visual Architecture Blueprints** | [`apps/web/components/ArchitectureDiagrams.tsx`](apps/web/components/ArchitectureDiagrams.tsx) — 6 interactive engineering blueprints covering Determinism Triage, Long-Horizon Harnesses, Active Metadata & MCP, Durable HITL, Shadow-Mode Evals, and Unit Economics. |

---

## Verified Local Benchmarks & Invariants

- **Backend Test Suite (`uv run pytest -v`):** Covers `TIER_2_WRITE_HITL` hard locks, RBAC enforcement, prompt-injection blocking, PII redaction, BM25 zero-leak isolation, Two-Pass LangGraph `interrupt()` / `Command(resume=...)` discovery, and Zendesk CES loop-guard + shadow trial.
- **Zendesk CES 12-Ticket Shadow-Mode Trial:**
  - `Within ±1 Agreement`: **100.0%**
  - `Mean Absolute Error (MAE)`: **0.17**
  - `Topic Accuracy`: **100.0%**
  - `High-Effort Recall (CES ≥ 4)`: **100.0%**
  - `False Escalation Rate`: **0.0%**
  - `Zendesk Writes / Slack Posts During Shadow Trial`: **0 / 0**

---

## Quickstart

### 1. Start the Python ADLC & LangGraph Engine (Port `8000`)
```bash
cd services/engine
uv sync --extra dev
uv run uvicorn api.main:app --reload --port 8000
```

### 2. Start the Next.js Studio UI (Port `3001`)
```bash
cd apps/web
npm install
npm run dev
```

Open **`http://localhost:3001`**.

### 3. Run Automated Verification
```bash
# Python backend tests & linter
cd services/engine
uv run pytest -v
uv run ruff check .

# Next.js TypeScript & production build
cd apps/web
npm run build
```

---

## Repository Structure

```text
agentic-ai-studio/
├── apps/web/                     # Next.js 16 + TypeScript + Tailwind v4 Studio UI
│   ├── app/                      # Overview + /studio/[slug] + /studio/zendesk-ces
│   └── components/               # Two-Pass Discovery Workbench, Blueprints, Workbenches
└── services/engine/              # Python 3.12 + FastAPI + LangGraph + MCP v2 + SQLite
    ├── adlc/                     # Harness, MCP Registry, Security, Retriever, Evals, Router
    ├── agents/                   # Spec Discovery (LangGraph), Zendesk CES, Master Consultant
    ├── api/                      # FastAPI REST endpoints
    └── tests/                    # Automated ADLC, HITL, RBAC & Discovery tests
```

## Resuming discovery across workers

By default the demo keeps checkpoints in memory. To resume after a restart, set
`DISCOVERY_DB_PATH` to a persistent SQLite file available to every worker on
the same host. Use a separate file per application. Discovery state includes
workflow descriptions and user answers. Apply the deployment's data retention
policy to the database and its backups. A thread expires after 24 hours and
is removed on the next resume attempt. This is not a background purge.

Send the provider key on each live request. Keys stay in request context and
are excluded from saved graph state. The offline path needs no provider key.
