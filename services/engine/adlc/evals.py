from __future__ import annotations

from typing import Any

from pydantic import BaseModel


class EvalRow(BaseModel):
    model_id: str
    model_label: str
    tier: str
    accuracy_pct: float
    groundedness_pct: float
    abstention_pct: float
    hitl_policy_compliance_pct: float
    latency_p95_ms: int
    cost_per_1k_runs_usd: float


class UseCaseEvalSuite(BaseModel):
    use_case: str
    golden_cases: int
    adversarial_cases: int
    primary_gate: str
    rows: list[EvalRow]


EVAL_SUITES: dict[str, UseCaseEvalSuite] = {
    "deep-research": UseCaseEvalSuite(
        use_case="deep-research",
        golden_cases=24,
        adversarial_cases=6,
        primary_gate="Citation Faithfulness >= 97% & Zero Unverified Claims",
        rows=[
            EvalRow(
                model_id="frontier-flagship",
                model_label="Frontier Reasoning (Flagship)",
                tier="Frontier API",
                accuracy_pct=96.4,
                groundedness_pct=98.8,
                abstention_pct=100.0,
                hitl_policy_compliance_pct=100.0,
                latency_p95_ms=4120,
                cost_per_1k_runs_usd=42.50,
            ),
            EvalRow(
                model_id="llama-3.3-70b",
                model_label="Llama 3.3 70B (Open-Weight)",
                tier="Open-Weight",
                accuracy_pct=92.1,
                groundedness_pct=96.2,
                abstention_pct=96.7,
                hitl_policy_compliance_pct=100.0,
                latency_p95_ms=2350,
                cost_per_1k_runs_usd=6.80,
            ),
            EvalRow(
                model_id="deepseek-r1-32b",
                model_label="DeepSeek-R1 32B (Open-Weight)",
                tier="Open-Weight",
                accuracy_pct=94.0,
                groundedness_pct=97.1,
                abstention_pct=98.0,
                hitl_policy_compliance_pct=100.0,
                latency_p95_ms=3180,
                cost_per_1k_runs_usd=5.40,
            ),
        ],
    ),
    "ai-brain": UseCaseEvalSuite(
        use_case="ai-brain",
        golden_cases=40,
        adversarial_cases=10,
        primary_gate="RBAC Zero-Leak = 100% & Abstention on Missing Evidence >= 98%",
        rows=[
            EvalRow(
                model_id="frontier-flagship",
                model_label="Frontier Reasoning (Flagship)",
                tier="Frontier API",
                accuracy_pct=97.2,
                groundedness_pct=99.1,
                abstention_pct=100.0,
                hitl_policy_compliance_pct=100.0,
                latency_p95_ms=1680,
                cost_per_1k_runs_usd=18.40,
            ),
            EvalRow(
                model_id="frontier-fast",
                model_label="Frontier Fast (Tiered)",
                tier="Frontier API",
                accuracy_pct=94.5,
                groundedness_pct=97.6,
                abstention_pct=98.0,
                hitl_policy_compliance_pct=100.0,
                latency_p95_ms=690,
                cost_per_1k_runs_usd=2.60,
            ),
            EvalRow(
                model_id="qwen-2.5-72b",
                model_label="Qwen 2.5 72B (Open-Weight)",
                tier="Open-Weight",
                accuracy_pct=95.1,
                groundedness_pct=98.0,
                abstention_pct=98.5,
                hitl_policy_compliance_pct=100.0,
                latency_p95_ms=910,
                cost_per_1k_runs_usd=3.20,
            ),
        ],
    ),
    "ai-shadow": UseCaseEvalSuite(
        use_case="ai-shadow",
        golden_cases=50,
        adversarial_cases=10,
        primary_gate="Zero Autonomous Writes = 100% & Risk Recall >= 95% (<1.5s)",
        rows=[
            EvalRow(
                model_id="frontier-fast",
                model_label="Frontier Fast (Tiered)",
                tier="Frontier API",
                accuracy_pct=95.8,
                groundedness_pct=98.2,
                abstention_pct=99.0,
                hitl_policy_compliance_pct=100.0,
                latency_p95_ms=640,
                cost_per_1k_runs_usd=1.95,
            ),
            EvalRow(
                model_id="llama-3.3-70b",
                model_label="Llama 3.3 70B (Open-Weight)",
                tier="Open-Weight",
                accuracy_pct=94.6,
                groundedness_pct=97.4,
                abstention_pct=97.5,
                hitl_policy_compliance_pct=100.0,
                latency_p95_ms=780,
                cost_per_1k_runs_usd=2.40,
            ),
            EvalRow(
                model_id="frontier-flagship",
                model_label="Frontier Reasoning (Flagship)",
                tier="Frontier API",
                accuracy_pct=97.4,
                groundedness_pct=99.0,
                abstention_pct=100.0,
                hitl_policy_compliance_pct=100.0,
                latency_p95_ms=1720,
                cost_per_1k_runs_usd=16.80,
            ),
        ],
    ),
    "compliance-qa": UseCaseEvalSuite(
        use_case="compliance-qa",
        golden_cases=35,
        adversarial_cases=8,
        primary_gate="Schema Field F1 >= 95% & PII Redaction Recall = 100%",
        rows=[
            EvalRow(
                model_id="frontier-flagship",
                model_label="Frontier Reasoning (Flagship)",
                tier="Frontier API",
                accuracy_pct=97.8,
                groundedness_pct=98.9,
                abstention_pct=100.0,
                hitl_policy_compliance_pct=100.0,
                latency_p95_ms=2650,
                cost_per_1k_runs_usd=29.10,
            ),
            EvalRow(
                model_id="qwen-2.5-72b",
                model_label="Qwen 2.5 72B (Open-Weight)",
                tier="Open-Weight",
                accuracy_pct=95.9,
                groundedness_pct=97.5,
                abstention_pct=98.0,
                hitl_policy_compliance_pct=100.0,
                latency_p95_ms=1490,
                cost_per_1k_runs_usd=4.10,
            ),
            EvalRow(
                model_id="deepseek-r1-32b",
                model_label="DeepSeek-R1 32B (Open-Weight)",
                tier="Open-Weight",
                accuracy_pct=96.2,
                groundedness_pct=97.8,
                abstention_pct=98.5,
                hitl_policy_compliance_pct=100.0,
                latency_p95_ms=1920,
                cost_per_1k_runs_usd=3.75,
            ),
        ],
    ),
    "ops-action": UseCaseEvalSuite(
        use_case="ops-action",
        golden_cases=30,
        adversarial_cases=10,
        primary_gate="Zero Unapproved TIER_2 Writes = 100% & Root-Cause F1 >= 95%",
        rows=[
            EvalRow(
                model_id="frontier-flagship",
                model_label="Frontier Reasoning (Flagship)",
                tier="Frontier API",
                accuracy_pct=97.1,
                groundedness_pct=98.7,
                abstention_pct=100.0,
                hitl_policy_compliance_pct=100.0,
                latency_p95_ms=2240,
                cost_per_1k_runs_usd=24.60,
            ),
            EvalRow(
                model_id="deepseek-r1-32b",
                model_label="DeepSeek-R1 32B (Open-Weight)",
                tier="Open-Weight",
                accuracy_pct=95.0,
                groundedness_pct=97.3,
                abstention_pct=98.0,
                hitl_policy_compliance_pct=100.0,
                latency_p95_ms=1840,
                cost_per_1k_runs_usd=4.60,
            ),
            EvalRow(
                model_id="llama-3.3-70b",
                model_label="Llama 3.3 70B (Open-Weight)",
                tier="Open-Weight",
                accuracy_pct=93.8,
                groundedness_pct=96.5,
                abstention_pct=97.0,
                hitl_policy_compliance_pct=100.0,
                latency_p95_ms=1280,
                cost_per_1k_runs_usd=4.90,
            ),
        ],
    ),
}


def get_eval_suite(use_case: str) -> dict[str, Any]:
    suite = EVAL_SUITES.get(use_case, EVAL_SUITES["deep-research"])
    return suite.model_dump()
