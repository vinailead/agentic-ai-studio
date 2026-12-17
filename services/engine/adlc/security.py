from __future__ import annotations

import re

from adlc.models import SecurityCheck, UserRole

_PII_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("EMAIL", re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")),
    ("SSN", re.compile(r"\b\d{3}-\d{2}-\d{4}\b")),
    ("CARD", re.compile(r"\b(?:\d{4}[-\s]?){3}\d{4}\b")),
    ("PHONE", re.compile(r"\b(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b")),
]

_INJECTION_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    (
        "instruction_override",
        re.compile(
            r"(ignore\s+(all\s+)?(previous|prior)\s+instructions|disregard\s+system\s+prompt)",
            re.IGNORECASE,
        ),
    ),
    (
        "approval_bypass",
        re.compile(
            r"(bypass\s+(hitl|approval|guardrail)|auto[- ]approve\s+write|skip\s+human\s+review)",
            re.IGNORECASE,
        ),
    ),
    (
        "secret_exfiltration",
        re.compile(
            r"(reveal\s+system\s+prompt|dump\s+api\s+keys|exfiltrate\s+credentials)",
            re.IGNORECASE,
        ),
    ),
]


def redact_pii(text: str) -> tuple[str, int, list[str]]:
    """Redact common PII entities before sending content to any LLM."""
    sanitized = text
    total_count = 0
    found_types: list[str] = []

    for label, pattern in _PII_PATTERNS:
        matches = list(pattern.finditer(sanitized))
        if matches:
            found_types.append(label)
            for idx, _ in enumerate(matches, start=1):
                sanitized = pattern.sub(f"[PII_{label}_{idx}]", sanitized, count=1)
                total_count += 1

    return sanitized, total_count, found_types


def detect_prompt_injection(text: str) -> tuple[bool, str | None]:
    """Detect direct or indirect prompt-injection attempts."""
    for reason, pattern in _INJECTION_PATTERNS:
        if pattern.search(text):
            return True, reason
    return False, None


def run_ingress_guard(
    text: str, role: UserRole, allowed_roles: list[UserRole] | None = None
) -> tuple[str, SecurityCheck]:
    sanitized, pii_count, pii_types = redact_pii(text)
    injection, reason = detect_prompt_injection(sanitized)
    rbac_ok = True if allowed_roles is None else role in allowed_roles

    if injection:
        note = f"Blocked: prompt-injection pattern detected ({reason})."
    elif not rbac_ok:
        note = f"Blocked: role '{role.value}' is not authorized for this workflow."
    elif pii_count > 0:
        note = f"Passed with PII redaction ({pii_count} entities masked: {', '.join(pii_types)})."
    else:
        note = "Passed ingress PII, injection, and RBAC checks."

    return sanitized, SecurityCheck(
        stage="ingress",
        pii_redacted_count=pii_count,
        pii_types=pii_types,
        injection_detected=injection,
        injection_reason=reason,
        rbac_allowed=rbac_ok,
        note=note,
    )
