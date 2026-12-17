from __future__ import annotations

from adlc.models import ModelProfile, ModelTier

MODEL_CATALOG: dict[str, ModelProfile] = {
    "frontier-flagship": ModelProfile(
        id="frontier-flagship",
        label="Frontier Reasoning (Flagship)",
        tier=ModelTier.FRONTIER,
        family="Frontier API",
        input_cost_per_1m=3.0,
        output_cost_per_1m=15.0,
        typical_latency_ms=1450,
        data_residency="Hosted API (Zero-Data-Retention Enterprise Tier)",
        best_for="Complex multi-step synthesis, executive briefs, and subtle policy edge cases.",
    ),
    "frontier-fast": ModelProfile(
        id="frontier-fast",
        label="Frontier Fast (Tiered)",
        tier=ModelTier.FRONTIER,
        family="Frontier API",
        input_cost_per_1m=0.40,
        output_cost_per_1m=1.60,
        typical_latency_ms=520,
        data_residency="Hosted API (Zero-Data-Retention)",
        best_for="High-volume intent classification, extraction, and structured routing.",
    ),
    "llama-3.3-70b": ModelProfile(
        id="llama-3.3-70b",
        label="Llama 3.3 70B (Open-Weight)",
        tier=ModelTier.OPEN_WEIGHT,
        family="Open-Weight (vLLM / Groq / Ollama)",
        input_cost_per_1m=0.59,
        output_cost_per_1m=0.79,
        typical_latency_ms=640,
        data_residency="Self-Hosted VPC or Dedicated Open-Weight Endpoint",
        best_for="Balanced RAG synthesis, compliance extraction, and privacy-first deployments.",
    ),
    "qwen-2.5-72b": ModelProfile(
        id="qwen-2.5-72b",
        label="Qwen 2.5 72B (Open-Weight)",
        tier=ModelTier.OPEN_WEIGHT,
        family="Open-Weight (vLLM / Ollama)",
        input_cost_per_1m=0.45,
        output_cost_per_1m=0.65,
        typical_latency_ms=710,
        data_residency="Self-Hosted VPC / On-Premise",
        best_for="Strict JSON schema extraction, structured QA rubrics, and multilingual workflows.",
    ),
    "deepseek-r1-32b": ModelProfile(
        id="deepseek-r1-32b",
        label="DeepSeek-R1 32B (Open-Weight Reasoning)",
        tier=ModelTier.OPEN_WEIGHT,
        family="Open-Weight (vLLM / Ollama)",
        input_cost_per_1m=0.35,
        output_cost_per_1m=0.90,
        typical_latency_ms=980,
        data_residency="Self-Hosted VPC / Air-Gapped Ready",
        best_for="Root-cause analysis and multi-step reasoning inside regulated VPCs.",
    ),
}


def get_model_profile(model_id: str) -> ModelProfile:
    return MODEL_CATALOG.get(model_id, MODEL_CATALOG["frontier-flagship"])


def estimate_cost_usd(model_id: str, tokens_in: int, tokens_out: int) -> float:
    profile = get_model_profile(model_id)
    cost = (tokens_in / 1_000_000) * profile.input_cost_per_1m + (
        tokens_out / 1_000_000
    ) * profile.output_cost_per_1m
    return round(cost, 6)
