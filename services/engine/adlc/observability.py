from __future__ import annotations

from adlc.models import AuditEvent, RunState, ToolRiskTier, TraceSpan
from adlc.storage import GLOBAL_SQLITE_STORE


class RunStore:
    """SQLite-backed checkpoint, OpenTelemetry trace, and immutable audit store."""

    def __init__(self) -> None:
        self._cache: dict[str, RunState] = {}

    def save(self, run: RunState) -> RunState:
        self._cache[run.run_id] = run
        GLOBAL_SQLITE_STORE.save_run(run)
        return run

    def get(self, run_id: str) -> RunState | None:
        if run_id in self._cache:
            return self._cache[run_id]
        loaded = GLOBAL_SQLITE_STORE.get_run(run_id)
        if loaded:
            self._cache[run_id] = loaded
        return loaded

    def list_runs(self, use_case: str | None = None, limit: int = 25) -> list[RunState]:
        return GLOBAL_SQLITE_STORE.list_runs(use_case=use_case, limit=limit)


def record_span(
    run: RunState,
    name: str,
    kind: str,
    latency_ms: int = 0,
    tokens_in: int = 0,
    tokens_out: int = 0,
    cost_usd: float = 0.0,
    status: str = "ok",
    attributes: dict | None = None,
) -> TraceSpan:
    span = TraceSpan(
        name=name,
        kind=kind,  # type: ignore[arg-type]
        status=status,  # type: ignore[arg-type]
        start_offset_ms=run.total_latency_ms,
        latency_ms=max(1, latency_ms),
        tokens_in=tokens_in,
        tokens_out=tokens_out,
        cost_usd=cost_usd,
        attributes=attributes or {},
    )
    run.spans.append(span)
    run.tokens_used += tokens_in + tokens_out
    run.cost_usd = round(run.cost_usd + cost_usd, 6)
    run.total_latency_ms += max(1, latency_ms)
    return span


def record_audit(
    run: RunState,
    actor: str,
    action: str,
    decision: str,
    tool_name: str | None = None,
    risk_tier: ToolRiskTier | None = None,
    details: dict | None = None,
) -> AuditEvent:
    event = AuditEvent(
        run_id=run.run_id,
        actor=actor,
        action=action,
        tool_name=tool_name,
        risk_tier=risk_tier,
        decision=decision,
        details=details or {},
    )
    run.audit_log.append(event)
    return event


GLOBAL_RUN_STORE = RunStore()
