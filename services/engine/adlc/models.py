from __future__ import annotations

from datetime import UTC, datetime
from enum import Enum
from typing import Any, Literal
from uuid import uuid4

from pydantic import BaseModel, Field


class ModelTier(str, Enum):
    SANDBOX = "sandbox"
    FRONTIER = "frontier"
    OPEN_WEIGHT = "open_weight"


class ToolRiskTier(str, Enum):
    TIER_0_READ = "TIER_0_READ"
    TIER_1_DRAFT = "TIER_1_DRAFT"
    TIER_2_WRITE_HITL = "TIER_2_WRITE_HITL"


class UserRole(str, Enum):
    SUPPORT_AGENT = "support_agent"
    OPS_MANAGER = "ops_manager"
    EXECUTIVE = "executive"


class RunStatus(str, Enum):
    RUNNING = "running"
    AWAITING_APPROVAL = "awaiting_approval"
    COMPLETED = "completed"
    ABSTAINED = "abstained"
    BLOCKED = "blocked"
    REJECTED = "rejected"


class ModelProfile(BaseModel):
    id: str
    label: str
    tier: ModelTier
    family: str
    input_cost_per_1m: float
    output_cost_per_1m: float
    typical_latency_ms: int
    data_residency: str
    best_for: str


class SecurityCheck(BaseModel):
    stage: Literal["ingress", "tool_output", "egress"]
    pii_redacted_count: int = 0
    pii_types: list[str] = Field(default_factory=list)
    injection_detected: bool = False
    injection_reason: str | None = None
    rbac_allowed: bool = True
    note: str


class TraceSpan(BaseModel):
    span_id: str = Field(default_factory=lambda: f"sp_{uuid4().hex[:10]}")
    name: str
    kind: Literal["node", "llm", "mcp_tool", "security", "hitl", "eval"]
    status: Literal["ok", "paused", "blocked", "error"] = "ok"
    start_offset_ms: int = 0
    latency_ms: int = 0
    tokens_in: int = 0
    tokens_out: int = 0
    cost_usd: float = 0.0
    attributes: dict[str, Any] = Field(default_factory=dict)
    timestamp: str = Field(default_factory=lambda: datetime.now(UTC).isoformat())


class ApprovalRequest(BaseModel):
    approval_id: str = Field(default_factory=lambda: f"apr_{uuid4().hex[:10]}")
    tool_name: str
    risk_tier: ToolRiskTier = ToolRiskTier.TIER_2_WRITE_HITL
    title: str
    summary: str
    blast_radius: str
    proposed_args: dict[str, Any]
    before_state: dict[str, Any] = Field(default_factory=dict)
    after_state: dict[str, Any] = Field(default_factory=dict)
    status: Literal["pending", "approved", "edited", "rejected"] = "pending"
    reviewer_note: str | None = None
    edited_args: dict[str, Any] | None = None


class AuditEvent(BaseModel):
    event_id: str = Field(default_factory=lambda: f"aud_{uuid4().hex[:10]}")
    timestamp: str = Field(
        default_factory=lambda: datetime.now(UTC).isoformat()
    )
    run_id: str
    actor: str
    action: str
    tool_name: str | None = None
    risk_tier: ToolRiskTier | None = None
    decision: str
    details: dict[str, Any] = Field(default_factory=dict)


class RunEvalSnapshot(BaseModel):
    groundedness: float
    policy_compliance: float
    schema_validity: float
    abstention_correct: bool = True
    notes: list[str] = Field(default_factory=list)


class RunState(BaseModel):
    run_id: str = Field(default_factory=lambda: f"run_{uuid4().hex[:10]}")
    use_case: str
    status: RunStatus = RunStatus.RUNNING
    model_tier: ModelTier = ModelTier.SANDBOX
    model_id: str = "frontier-flagship"
    role: UserRole = UserRole.OPS_MANAGER
    input_payload: dict[str, Any] = Field(default_factory=dict)
    sanitized_input: str = ""
    steps_used: int = 0
    max_steps: int = 8
    tokens_used: int = 0
    max_tokens: int = 16000
    cost_usd: float = 0.0
    total_latency_ms: int = 0
    active_node: str = "ingress"
    completed_nodes: list[str] = Field(default_factory=list)
    security_checks: list[SecurityCheck] = Field(default_factory=list)
    spans: list[TraceSpan] = Field(default_factory=list)
    pending_approval: ApprovalRequest | None = None
    audit_log: list[AuditEvent] = Field(default_factory=list)
    result: dict[str, Any] | None = None
    eval_snapshot: RunEvalSnapshot | None = None
    checkpoint_data: dict[str, Any] = Field(default_factory=dict)


class StartRunRequest(BaseModel):
    use_case: str
    input_payload: dict[str, Any] = Field(default_factory=dict)
    provider: str = "together"
    model_tier: ModelTier = ModelTier.SANDBOX
    model_id: str = "meta-llama/Llama-3.3-70B-Instruct-Turbo"
    temperature: float = Field(default=0.2, ge=0.0, le=1.5)
    max_tokens: int = Field(default=800, ge=64, le=4096)
    role: UserRole = UserRole.OPS_MANAGER
    api_key: str | None = None
    tavily_api_key: str | None = None
    base_url: str | None = None


class ApprovalDecisionRequest(BaseModel):
    approval_id: str
    decision: Literal["approve", "edit", "reject"]
    edited_args: dict[str, Any] | None = None
    reviewer_note: str = ""
    reviewer_role: UserRole = UserRole.OPS_MANAGER
