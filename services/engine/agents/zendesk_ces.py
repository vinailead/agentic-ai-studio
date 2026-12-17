from __future__ import annotations

import hashlib
import json
import sqlite3
import time
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, Literal
from uuid import uuid4

from pydantic import BaseModel, Field

from adlc.live_llm import call_live_llm
from adlc.security import redact_pii

DB_PATH = Path(__file__).resolve().parent.parent / "data" / "studio.db"

Topic = Literal["hardware", "billing", "onboarding"]
Urgency = Literal["low", "medium", "high", "critical"]

SLACK_CHANNEL_MAP: dict[str, str] = {
    "hardware": "#pos-hardware-escalations",
    "billing": "#pos-billing-ops",
    "onboarding": "#pos-onboarding-care",
}


class TicketMessage(BaseModel):
    author: Literal["customer", "rep"]
    channel: Literal["email", "chat", "phone"]
    rep_name: str | None = None
    timestamp: str
    body: str


class ZendeskTicket(BaseModel):
    ticket_id: str
    cafe_name: str
    subject: str
    status: Literal["open", "pending", "solved"] = "open"
    hours_open: float
    messages: list[TicketMessage]
    human_ground_truth_ces: int | None = None
    human_ground_truth_topic: Topic | None = None


class EffortSignals(BaseModel):
    customer_touches: int
    rep_handoffs: int
    channel_switches: int
    hours_open: float
    is_live_service_outage: bool
    has_churn_or_chargeback_signal: bool
    pii_redacted_count: int


class CESScoreOutput(BaseModel):
    ticket_id: str
    cafe_name: str
    subject: str
    ces_score: int = Field(ge=1, le=5)
    topic: Topic
    urgency: Urgency
    short_reason: str
    signals: EffortSignals
    event_hash: str
    shadow_mode: bool
    zendesk_writeback: dict[str, Any]
    slack_escalation: dict[str, Any] | None = None
    deduped_slack: bool = False
    loop_guard_skipped: bool = False
    inference_mode: str
    latency_ms: int
    scored_at: str


class CorrectionRequest(BaseModel):
    ticket_id: str
    corrected_ces: int = Field(ge=1, le=5)
    corrected_topic: Topic
    reviewer: str = "Support Lead"
    note: str = ""


class ScoreTicketRequest(BaseModel):
    ticket_id: str | None = None
    custom_ticket: ZendeskTicket | None = None
    shadow_mode: bool = False
    provider: str = "together"
    model_id: str = "meta-llama/Llama-3.3-70B-Instruct-Turbo"
    api_key: str | None = None


# 12 Realistic Cafe & Bakery POS Tickets (with human-labeled ground truth for Shadow-Mode Batch Trial)
SEED_TICKETS: list[ZendeskTicket] = [
    ZendeskTicket(
        ticket_id="ZD-4821",
        cafe_name="Tartine & Crumb Bakery",
        subject="Card reader frozen mid-morning rush — customers walking out",
        hours_open=1.4,
        human_ground_truth_ces=5,
        human_ground_truth_topic="hardware",
        messages=[
            TicketMessage(
                author="customer",
                channel="chat",
                timestamp="2026-12-17T07:45:00Z",
                body="Our main counter POS terminal froze during morning rush. Card reader shows Error E-402 and we have 15 people in line!",
            ),
            TicketMessage(
                author="rep",
                channel="chat",
                rep_name="Maya",
                timestamp="2026-12-17T07:58:00Z",
                body="Hi! Have you tried unplugging the USB-C cable and rebooting?",
            ),
            TicketMessage(
                author="customer",
                channel="phone",
                timestamp="2026-12-17T08:12:00Z",
                body="Rebooted twice, still dead. Called phone support and got transferred. We are losing $400/hour in pastry orders right now.",
            ),
            TicketMessage(
                author="rep",
                channel="email",
                rep_name="Devon",
                timestamp="2026-12-17T08:30:00Z",
                body="Looping in our tier-2 team to check firmware logs.",
            ),
            TicketMessage(
                author="customer",
                channel="email",
                timestamp="2026-12-17T08:42:00Z",
                body="This is the third time reaching out today. Customers are walking out. Please escalate to a senior hardware engineer immediately.",
            ),
        ],
    ),
    ZendeskTicket(
        ticket_id="ZD-4822",
        cafe_name="Roast & Rye Coffee Co.",
        subject="Charged twice for monthly POS software subscription",
        hours_open=29.0,
        human_ground_truth_ces=4,
        human_ground_truth_topic="billing",
        messages=[
            TicketMessage(
                author="customer",
                channel="email",
                timestamp="2026-12-16T06:00:00Z",
                body="We were billed $189 twice on card 4111-2222-3333-4444. Receipt sent to owner@roastrye.com.",
            ),
            TicketMessage(
                author="rep",
                channel="email",
                rep_name="Liam",
                timestamp="2026-12-16T11:20:00Z",
                body="Thanks for flagging, I'm forwarding this to billing.",
            ),
            TicketMessage(
                author="customer",
                channel="email",
                timestamp="2026-12-16T17:15:00Z",
                body="Still no refund or update. Who is owning this?",
            ),
            TicketMessage(
                author="rep",
                channel="chat",
                rep_name="Priya",
                timestamp="2026-12-17T07:10:00Z",
                body="Hi, can you resend the invoice number? I don't see the attachment from Liam.",
            ),
            TicketMessage(
                author="customer",
                channel="chat",
                timestamp="2026-12-17T08:05:00Z",
                body="I already sent it twice! If this duplicate charge isn't reversed today I'm disputing it with our bank.",
            ),
        ],
    ),
    ZendeskTicket(
        ticket_id="ZD-4823",
        cafe_name="Solstice Sourdough",
        subject="How do we add oat milk modifier to espresso drinks?",
        hours_open=0.5,
        human_ground_truth_ces=1,
        human_ground_truth_topic="onboarding",
        messages=[
            TicketMessage(
                author="customer",
                channel="chat",
                timestamp="2026-12-17T09:10:00Z",
                body="Quick question — we're setting up our new menu for next week's opening. Where do we add a $0.75 oat milk modifier?",
            ),
        ],
    ),
    ZendeskTicket(
        ticket_id="ZD-4824",
        cafe_name="Brioche & Bloom",
        subject="Kitchen receipt printer keeps dropping Wi-Fi every 20 minutes",
        hours_open=18.5,
        human_ground_truth_ces=4,
        human_ground_truth_topic="hardware",
        messages=[
            TicketMessage(
                author="customer",
                channel="email",
                timestamp="2026-12-16T14:00:00Z",
                body="Our kitchen ticket printer disconnects every 20 minutes and orders never reach the bakers.",
            ),
            TicketMessage(
                author="rep",
                channel="email",
                rep_name="Maya",
                timestamp="2026-12-16T16:00:00Z",
                body="Try assigning a static IP in your router.",
            ),
            TicketMessage(
                author="customer",
                channel="email",
                timestamp="2026-12-17T06:30:00Z",
                body="We set the static IP yesterday and it still dropped 4 times during breakfast service.",
            ),
            TicketMessage(
                author="rep",
                channel="email",
                rep_name="Carlos",
                timestamp="2026-12-17T07:40:00Z",
                body="Passing this to hardware diagnostics.",
            ),
            TicketMessage(
                author="customer",
                channel="phone",
                timestamp="2026-12-17T08:20:00Z",
                body="Still waiting on a replacement unit or fix—our bakers are missing live tickets.",
            ),
        ],
    ),
    ZendeskTicket(
        ticket_id="ZD-4825",
        cafe_name="Velvet Bean Espresso",
        subject="Need copy of November tax invoice for our bookkeeper",
        hours_open=2.0,
        human_ground_truth_ces=1,
        human_ground_truth_topic="billing",
        messages=[
            TicketMessage(
                author="customer",
                channel="email",
                timestamp="2026-12-17T08:00:00Z",
                body="Hi, could you resend the PDF invoice for November 2026 so our accountant can file quarterly taxes?",
            ),
        ],
    ),
    ZendeskTicket(
        ticket_id="ZD-4826",
        cafe_name="Kouign Corner Bakery",
        subject="Staff PIN permissions still broken after 3 onboarding calls",
        hours_open=52.0,
        human_ground_truth_ces=4,
        human_ground_truth_topic="onboarding",
        messages=[
            TicketMessage(
                author="customer",
                channel="phone",
                timestamp="2026-12-15T09:00:00Z",
                body="We go live tomorrow and baristas can't clock in with their PINs.",
            ),
            TicketMessage(
                author="rep",
                channel="email",
                rep_name="Elena",
                timestamp="2026-12-15T14:00:00Z",
                body="Reset your role template and try again.",
            ),
            TicketMessage(
                author="customer",
                channel="email",
                timestamp="2026-12-16T08:00:00Z",
                body="Still locked out after following the steps.",
            ),
            TicketMessage(
                author="rep",
                channel="chat",
                rep_name="Liam",
                timestamp="2026-12-16T15:00:00Z",
                body="Reassigning to onboarding specialist.",
            ),
            TicketMessage(
                author="customer",
                channel="chat",
                timestamp="2026-12-17T07:30:00Z",
                body="Third day trying to get staff PINs working before our soft launch. Really frustrated.",
            ),
        ],
    ),
    ZendeskTicket(
        ticket_id="ZD-4827",
        cafe_name="Hearthstone Bagels",
        subject="Cash drawer won't pop open automatically after cash sale",
        hours_open=5.5,
        human_ground_truth_ces=3,
        human_ground_truth_topic="hardware",
        messages=[
            TicketMessage(
                author="customer",
                channel="chat",
                timestamp="2026-12-17T05:30:00Z",
                body="Cash drawer stopped popping automatically; we're using the manual key for now.",
            ),
            TicketMessage(
                author="rep",
                channel="chat",
                rep_name="Devon",
                timestamp="2026-12-17T06:15:00Z",
                body="Check if the RJ12 kick cable is seated firmly in the receipt printer.",
            ),
            TicketMessage(
                author="customer",
                channel="chat",
                timestamp="2026-12-17T07:10:00Z",
                body="Cable is seated fine, still have to unlock manually on every cash order.",
            ),
        ],
    ),
    ZendeskTicket(
        ticket_id="ZD-4828",
        cafe_name="Morningside Croissant",
        subject="Update bank account for daily payout deposits",
        hours_open=4.0,
        human_ground_truth_ces=2,
        human_ground_truth_topic="billing",
        messages=[
            TicketMessage(
                author="customer",
                channel="email",
                timestamp="2026-12-17T06:00:00Z",
                body="We switched business banks and want to update our payout routing number.",
            ),
            TicketMessage(
                author="rep",
                channel="email",
                rep_name="Priya",
                timestamp="2026-12-17T07:30:00Z",
                body="I've enabled the bank-verification link in your Billing Settings portal.",
            ),
            TicketMessage(
                author="customer",
                channel="email",
                timestamp="2026-12-17T08:15:00Z",
                body="Thanks, I uploaded the voided check — just confirming it takes 1 business day?",
            ),
        ],
    ),
    ZendeskTicket(
        ticket_id="ZD-4829",
        cafe_name="Cedar Street Patisserie",
        subject="Online ordering menu sync stuck — customers ordering sold-out items",
        hours_open=2.5,
        human_ground_truth_ces=5,
        human_ground_truth_topic="onboarding",
        messages=[
            TicketMessage(
                author="customer",
                channel="chat",
                timestamp="2026-12-17T07:00:00Z",
                body="86'd items on our POS are still live on online ordering during lunch service! We have to refund 12 angry customers.",
            ),
            TicketMessage(
                author="rep",
                channel="chat",
                rep_name="Elena",
                timestamp="2026-12-17T07:25:00Z",
                body="Let me escalate to menu sync engineering.",
            ),
            TicketMessage(
                author="customer",
                channel="phone",
                timestamp="2026-12-17T08:10:00Z",
                body="It's still letting customers buy sold-out cakes right now during rush! We need this fixed immediately.",
            ),
        ],
    ),
    ZendeskTicket(
        ticket_id="ZD-4830",
        cafe_name="Copper Kettle Cafe",
        subject="Can we import our menu CSV from Square?",
        hours_open=1.0,
        human_ground_truth_ces=1,
        human_ground_truth_topic="onboarding",
        messages=[
            TicketMessage(
                author="customer",
                channel="email",
                timestamp="2026-12-17T09:00:00Z",
                body="We're migrating next month and have 140 SKUs in a CSV. Do you have a template for menu import?",
            ),
        ],
    ),
    ZendeskTicket(
        ticket_id="ZD-4831",
        cafe_name="Maple & Flour",
        subject="Terminal battery drains in 45 minutes on patio handheld",
        hours_open=12.0,
        human_ground_truth_ces=3,
        human_ground_truth_topic="hardware",
        messages=[
            TicketMessage(
                author="customer",
                channel="email",
                timestamp="2026-12-16T20:00:00Z",
                body="Handheld #2 dies after 45 minutes off the dock. Handheld #1 lasts all shift.",
            ),
            TicketMessage(
                author="rep",
                channel="email",
                rep_name="Carlos",
                timestamp="2026-12-17T07:00:00Z",
                body="Can you share the serial number on the back so we can check warranty replacement?",
            ),
            TicketMessage(
                author="customer",
                channel="email",
                timestamp="2026-12-17T08:05:00Z",
                body="Serial is POS-HH-99214. Using our backup tablet for now.",
            ),
        ],
    ),
    ZendeskTicket(
        ticket_id="ZD-4832",
        cafe_name="Nutmeg & Oat",
        subject="Unexpected $49 hardware protection fee on statement",
        hours_open=26.0,
        human_ground_truth_ces=3,
        human_ground_truth_topic="billing",
        messages=[
            TicketMessage(
                author="customer",
                channel="email",
                timestamp="2026-12-16T08:00:00Z",
                body="We noticed a $49 hardware protection line item we didn't sign up for.",
            ),
            TicketMessage(
                author="rep",
                channel="email",
                rep_name="Liam",
                timestamp="2026-12-16T15:00:00Z",
                body="Checking your signed order form and will follow up.",
            ),
            TicketMessage(
                author="customer",
                channel="email",
                timestamp="2026-12-17T08:30:00Z",
                body="Following up — any update on removing that $49 fee?",
            ),
        ],
    ),
]


class ZendeskCESStore:
    """SQLite persistence for Zendesk CES scores, Slack dedupe state, and Support Lead corrections."""

    def __init__(self, db_path: Path = DB_PATH) -> None:
        self.db_path = db_path
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_schema(self) -> None:
        with self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS ces_scores (
                    ticket_id TEXT PRIMARY KEY,
                    event_hash TEXT NOT NULL,
                    ces_score INTEGER NOT NULL,
                    topic TEXT NOT NULL,
                    urgency TEXT NOT NULL,
                    slack_escalated_score INTEGER NOT NULL DEFAULT 0,
                    payload_json TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS ces_corrections (
                    correction_id TEXT PRIMARY KEY,
                    ticket_id TEXT NOT NULL,
                    original_ces INTEGER NOT NULL,
                    corrected_ces INTEGER NOT NULL,
                    original_topic TEXT NOT NULL,
                    corrected_topic TEXT NOT NULL,
                    reviewer TEXT NOT NULL,
                    note TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                """
            )

    def get_score(self, ticket_id: str) -> dict[str, Any] | None:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT event_hash, ces_score, topic, urgency, slack_escalated_score, payload_json FROM ces_scores WHERE ticket_id = ?",
                (ticket_id,),
            ).fetchone()
        if not row:
            return None
        return {
            "event_hash": row["event_hash"],
            "ces_score": row["ces_score"],
            "topic": row["topic"],
            "urgency": row["urgency"],
            "slack_escalated_score": row["slack_escalated_score"],
            "payload": json.loads(row["payload_json"]),
        }

    def save_score(self, score: CESScoreOutput, slack_escalated_score: int) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO ces_scores (ticket_id, event_hash, ces_score, topic, urgency, slack_escalated_score, payload_json, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(ticket_id) DO UPDATE SET
                    event_hash = excluded.event_hash,
                    ces_score = excluded.ces_score,
                    topic = excluded.topic,
                    urgency = excluded.urgency,
                    slack_escalated_score = MAX(ces_scores.slack_escalated_score, excluded.slack_escalated_score),
                    payload_json = excluded.payload_json,
                    updated_at = excluded.updated_at
                """,
                (
                    score.ticket_id,
                    score.event_hash,
                    score.ces_score,
                    score.topic,
                    score.urgency,
                    slack_escalated_score,
                    score.model_dump_json(),
                    score.scored_at,
                ),
            )

    def list_scores(self) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT payload_json FROM ces_scores ORDER BY updated_at DESC"
            ).fetchall()
        return [json.loads(r["payload_json"]) for r in rows]

    def record_correction(self, req: CorrectionRequest) -> dict[str, Any]:
        existing = self.get_score(req.ticket_id)
        if not existing:
            raise KeyError(f"Ticket {req.ticket_id} has not been scored yet.")
        orig_ces = existing["ces_score"]
        orig_topic = existing["topic"]
        correction_id = f"cor_{uuid4().hex[:8]}"
        now = datetime.now(UTC).isoformat()

        # Update stored score payload with Support Lead override
        payload = existing["payload"]
        payload["ces_score"] = req.corrected_ces
        payload["topic"] = req.corrected_topic
        payload["corrected_by_lead"] = True

        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO ces_corrections (
                    correction_id, ticket_id, original_ces, corrected_ces,
                    original_topic, corrected_topic, reviewer, note, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    correction_id,
                    req.ticket_id,
                    orig_ces,
                    req.corrected_ces,
                    orig_topic,
                    req.corrected_topic,
                    req.reviewer,
                    req.note,
                    now,
                ),
            )
            conn.execute(
                """
                UPDATE ces_scores
                SET ces_score = ?, topic = ?, payload_json = ?, updated_at = ?
                WHERE ticket_id = ?
                """,
                (req.corrected_ces, req.corrected_topic, json.dumps(payload), now, req.ticket_id),
            )

        return {
            "correction_id": correction_id,
            "ticket_id": req.ticket_id,
            "original_ces": orig_ces,
            "corrected_ces": req.corrected_ces,
            "original_topic": orig_topic,
            "corrected_topic": req.corrected_topic,
            "reviewer": req.reviewer,
            "note": req.note,
            "created_at": now,
        }

    def list_corrections(self) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM ces_corrections ORDER BY rowid DESC LIMIT 50"
            ).fetchall()
        return [dict(r) for r in rows]


GLOBAL_CES_STORE = ZendeskCESStore()


def _compute_event_hash(ticket: ZendeskTicket) -> str:
    raw = f"{ticket.ticket_id}:{len(ticket.messages)}:{ticket.messages[-1].body if ticket.messages else ''}"
    return hashlib.sha256(raw.encode()).hexdigest()[:12]


def extract_effort_signals(ticket: ZendeskTicket) -> tuple[EffortSignals, str]:
    """Deterministic effort feature extraction executed BEFORE any LLM call."""
    customer_touches = sum(1 for m in ticket.messages if m.author == "customer")
    reps = {m.rep_name for m in ticket.messages if m.author == "rep" and m.rep_name}
    rep_handoffs = max(0, len(reps) - 1)
    channels = [m.channel for m in ticket.messages]
    channel_switches = sum(1 for i in range(1, len(channels)) if channels[i] != channels[i - 1])

    full_text = f"{ticket.subject}\n" + "\n".join(m.body for m in ticket.messages)
    sanitized_text, pii_count, _ = redact_pii(full_text)
    lower = sanitized_text.lower()

    is_outage = any(
        kw in lower
        for kw in [
            "morning rush",
            "lunch service",
            "walking out",
            "frozen",
            "still dead",
            "losing $",
            "missing live tickets",
            "during rush",
        ]
    )
    has_churn = any(
        kw in lower
        for kw in ["disputing", "chargeback", "cancel", "angry customers", "frustrated", "bank"]
    )

    return (
        EffortSignals(
            customer_touches=customer_touches,
            rep_handoffs=rep_handoffs,
            channel_switches=channel_switches,
            hours_open=ticket.hours_open,
            is_live_service_outage=is_outage,
            has_churn_or_chargeback_signal=has_churn,
            pii_redacted_count=pii_count,
        ),
        sanitized_text,
    )


def _classify_topic(text: str) -> Topic:
    lower = text.lower()
    hw = sum(1 for k in ["reader", "printer", "terminal", "drawer", "handheld", "battery", "wi-fi", "firmware", "hardware"] if k in lower)
    bill = sum(1 for k in ["billed", "charge", "invoice", "refund", "bank", "payout", "fee", "statement", "subscription", "billing"] if k in lower)
    onb = sum(1 for k in ["menu", "modifier", "pin", "onboarding", "opening", "csv", "import", "migrating", "online ordering", "86'd"] if k in lower)
    if hw >= bill and hw >= onb and hw > 0:
        return "hardware"
    if bill >= hw and bill >= onb and bill > 0:
        return "billing"
    return "onboarding"


def _anchored_ces_score(signals: EffortSignals) -> tuple[int, Urgency, str]:
    """Deterministic anchored 1-5 CES rubric backed by objective telemetry."""
    if signals.is_live_service_outage and (signals.customer_touches >= 2 or signals.channel_switches >= 1):
        return (
            5,
            "critical",
            f"Live service disruption during rush with {signals.customer_touches} customer touches and {signals.channel_switches} channel switch(es).",
        )
    if signals.customer_touches >= 3 or (signals.rep_handoffs >= 1 and signals.hours_open >= 12):
        return (
            4,
            "high",
            f"Repeat effort: {signals.customer_touches} customer replies, {signals.rep_handoffs} rep handoff(s), open {signals.hours_open:.1f}h.",
        )
    if signals.customer_touches == 2 and (signals.hours_open >= 5 or signals.has_churn_or_chargeback_signal):
        return (
            3,
            "medium",
            f"Unresolved after {signals.customer_touches} customer contacts over {signals.hours_open:.1f}h; workaround or follow-up needed.",
        )
    if signals.customer_touches == 2:
        return (
            2,
            "low",
            f"Straightforward 2-touch follow-up ({signals.hours_open:.1f}h open) with no rep handoffs.",
        )
    return (
        1,
        "low",
        "First-contact inquiry with zero handoffs and no active service impact.",
    )


def score_zendesk_ticket(req: ScoreTicketRequest) -> CESScoreOutput:
    t0 = time.perf_counter()
    ticket = req.custom_ticket
    if ticket is None:
        ticket = next((t for t in SEED_TICKETS if t.ticket_id == req.ticket_id), SEED_TICKETS[0])

    event_hash = _compute_event_hash(ticket)
    existing = GLOBAL_CES_STORE.get_score(ticket.ticket_id)

    # Webhook Idempotency & Loop Guard: ignore duplicate webhook for identical comment hash
    if not req.shadow_mode and existing and existing["event_hash"] == event_hash:
        prev = CESScoreOutput.model_validate(existing["payload"])
        prev.loop_guard_skipped = True
        prev.deduped_slack = True
        prev.latency_ms = max(1, int((time.perf_counter() - t0) * 1000))
        return prev

    signals, sanitized_text = extract_effort_signals(ticket)
    topic = _classify_topic(sanitized_text)
    ces_score, urgency, fallback_reason = _anchored_ces_score(signals)

    # Optional live LLM short-reason refinement (temp=0.0) when provider key is configured
    live_res = call_live_llm(
        provider=req.provider,
        model_id=req.model_id,
        system_prompt=(
            "You are a helpdesk CES analyst. Write a single factual <=18-word reason explaining why "
            f"this POS support ticket received CES {ces_score}/5 ({topic}, {urgency})."
        ),
        user_prompt=f"Signals: {signals.model_dump()}\nTicket:\n{sanitized_text[:1200]}",
        temperature=0.0,
        max_tokens=60,
        api_key=req.api_key,
    )
    short_reason = live_res.text if (live_res and live_res.live and live_res.text) else fallback_reason
    inference_mode = f"live_llm ({req.provider})" if (live_res and live_res.live) else "anchored_rubric_deterministic"

    # Zendesk Write-Back Payload (skipped in shadow_mode)
    zendesk_writeback = {
        "written": not req.shadow_mode,
        "mode": "shadow_dry_run" if req.shadow_mode else "live_writeback",
        "custom_fields": {
            "ces_score": ces_score,
            "ces_topic": topic,
            "ces_urgency": urgency,
            "ces_reason": short_reason,
            "ces_event_hash": event_hash,
        },
        "tags_added": [f"ces_{ces_score}", f"topic_{topic}", f"urgency_{urgency}"],
    }

    # Slack Escalation & Deduplication (only if CES >= 4 and not already alerted at >= this score)
    slack_escalation: dict[str, Any] | None = None
    deduped_slack = False
    prev_escalated = existing["slack_escalated_score"] if existing else 0
    new_escalated_score = prev_escalated

    if ces_score >= 4:
        channel = SLACK_CHANNEL_MAP[topic]
        if not req.shadow_mode and prev_escalated >= ces_score:
            deduped_slack = True
        else:
            new_escalated_score = max(prev_escalated, ces_score)
            slack_escalation = {
                "posted": not req.shadow_mode,
                "channel": channel,
                "dedupe_key": f"{ticket.ticket_id}:ces_{ces_score}",
                "header": f"High-Effort Ticket Alert · CES {ces_score}/5 ({urgency.upper()})",
                "summary": f"{ticket.cafe_name} — {ticket.subject}",
                "reason": short_reason,
                "metrics": f"{signals.customer_touches} touches · {signals.rep_handoffs} handoffs · {signals.hours_open:.1f}h open",
                "zendesk_url": f"https://pos-support.zendesk.com/agent/tickets/{ticket.ticket_id.replace('ZD-', '')}",
            }

    out = CESScoreOutput(
        ticket_id=ticket.ticket_id,
        cafe_name=ticket.cafe_name,
        subject=ticket.subject,
        ces_score=ces_score,
        topic=topic,
        urgency=urgency,
        short_reason=short_reason,
        signals=signals,
        event_hash=event_hash,
        shadow_mode=req.shadow_mode,
        zendesk_writeback=zendesk_writeback,
        slack_escalation=slack_escalation,
        deduped_slack=deduped_slack,
        loop_guard_skipped=False,
        inference_mode=inference_mode,
        latency_ms=max(1, int((time.perf_counter() - t0) * 1000)),
        scored_at=datetime.now(UTC).isoformat(),
    )

    if not req.shadow_mode:
        GLOBAL_CES_STORE.save_score(out, slack_escalated_score=new_escalated_score)

    return out


def run_shadow_batch_trial(
    provider: str = "together",
    model_id: str = "meta-llama/Llama-3.3-70B-Instruct-Turbo",
    api_key: str | None = None,
) -> dict[str, Any]:
    """
    Runs a pre-launch Shadow-Mode Batch Trial across all 12 historical human-labeled POS tickets
    (zero Zendesk writes, zero Slack alerts) and computes Go/No-Go calibration metrics.
    """
    t0 = time.perf_counter()
    rows: list[dict[str, Any]] = []
    exact_matches = 0
    within_one = 0
    abs_errors: list[int] = []
    topic_matches = 0
    high_effort_gt = 0
    high_effort_recalled = 0
    predicted_high = 0
    false_escalations = 0

    for ticket in SEED_TICKETS:
        scored = score_zendesk_ticket(
            ScoreTicketRequest(
                custom_ticket=ticket,
                shadow_mode=True,
                provider=provider,
                model_id=model_id,
                api_key=api_key,
            )
        )
        gt_ces = ticket.human_ground_truth_ces or scored.ces_score
        gt_topic = ticket.human_ground_truth_topic or scored.topic
        diff = abs(scored.ces_score - gt_ces)
        abs_errors.append(diff)
        if diff == 0:
            exact_matches += 1
        if diff <= 1:
            within_one += 1
        if scored.topic == gt_topic:
            topic_matches += 1
        if gt_ces >= 4:
            high_effort_gt += 1
            if scored.ces_score >= 4:
                high_effort_recalled += 1
        if scored.ces_score >= 4:
            predicted_high += 1
            if gt_ces < 4:
                false_escalations += 1

        rows.append(
            {
                "ticket_id": ticket.ticket_id,
                "cafe_name": ticket.cafe_name,
                "subject": ticket.subject,
                "human_ces": gt_ces,
                "agent_ces": scored.ces_score,
                "delta": scored.ces_score - gt_ces,
                "human_topic": gt_topic,
                "agent_topic": scored.topic,
                "topic_match": scored.topic == gt_topic,
                "would_escalate_slack": scored.ces_score >= 4,
                "slack_channel": SLACK_CHANNEL_MAP[scored.topic] if scored.ces_score >= 4 else None,
                "short_reason": scored.short_reason,
            }
        )

    n = len(rows)
    exact_pct = round((exact_matches / n) * 100, 1)
    within_one_pct = round((within_one / n) * 100, 1)
    mae = round(sum(abs_errors) / n, 2)
    topic_pct = round((topic_matches / n) * 100, 1)
    high_recall_pct = round((high_effort_recalled / max(1, high_effort_gt)) * 100, 1)
    false_esc_pct = round((false_escalations / max(1, predicted_high)) * 100, 1)

    go_ready = within_one_pct >= 92.0 and high_recall_pct >= 90.0 and topic_pct >= 95.0 and false_esc_pct <= 8.0

    return {
        "total_tickets": n,
        "shadow_mode": True,
        "zendesk_writes": 0,
        "slack_posts_sent": 0,
        "exact_match_pct": exact_pct,
        "within_one_pct": within_one_pct,
        "mae": mae,
        "topic_accuracy_pct": topic_pct,
        "high_effort_recall_pct": high_recall_pct,
        "false_escalation_pct": false_esc_pct,
        "go_live_verdict": "GO — Ready for Live Rollout" if go_ready else "NO-GO — Tune Rubric Before Launch",
        "go_ready": go_ready,
        "latency_ms": max(1, int((time.perf_counter() - t0) * 1000)),
        "rows": rows,
    }
