from __future__ import annotations

import json
import sqlite3
from pathlib import Path
from typing import Any

from adlc.models import RunState

DB_PATH = Path(__file__).resolve().parent.parent / "data" / "studio.db"


class SQLiteStudioStore:
    """Persistent SQLite storage for runs, RBAC knowledge documents, and live eval history."""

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
                CREATE TABLE IF NOT EXISTS runs (
                    run_id TEXT PRIMARY KEY,
                    use_case TEXT NOT NULL,
                    status TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    state_json TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS kb_documents (
                    doc_id TEXT PRIMARY KEY,
                    title TEXT NOT NULL,
                    content TEXT NOT NULL,
                    roles_json TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    source TEXT NOT NULL DEFAULT 'enterprise_seed'
                );

                CREATE TABLE IF NOT EXISTS eval_runs (
                    eval_id TEXT PRIMARY KEY,
                    use_case TEXT NOT NULL,
                    provider TEXT NOT NULL,
                    model_id TEXT NOT NULL,
                    pass_rate_pct REAL NOT NULL,
                    created_at TEXT NOT NULL,
                    payload_json TEXT NOT NULL
                );
                """
            )

    # --- Runs ---
    def save_run(self, run: RunState) -> RunState:
        created_at = run.spans[0].timestamp if run.spans else ""
        # Strip runtime secret keys before writing to SQLite
        safe_dump = run.model_dump()
        if "_runtime" in safe_dump.get("checkpoint_data", {}):
            rt = dict(safe_dump["checkpoint_data"]["_runtime"])
            rt.pop("api_key", None)
            rt.pop("tavily_api_key", None)
            safe_dump["checkpoint_data"]["_runtime"] = rt

        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO runs (run_id, use_case, status, created_at, state_json)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(run_id) DO UPDATE SET
                    status = excluded.status,
                    state_json = excluded.state_json
                """,
                (run.run_id, run.use_case, run.status.value, created_at, json.dumps(safe_dump)),
            )
        return run

    def get_run(self, run_id: str) -> RunState | None:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT state_json FROM runs WHERE run_id = ?", (run_id,)
            ).fetchone()
        if not row:
            return None
        return RunState.model_validate_json(row["state_json"])

    def list_runs(self, use_case: str | None = None, limit: int = 25) -> list[RunState]:
        with self._connect() as conn:
            if use_case:
                rows = conn.execute(
                    "SELECT state_json FROM runs WHERE use_case = ? ORDER BY rowid DESC LIMIT ?",
                    (use_case, limit),
                ).fetchall()
            else:
                rows = conn.execute(
                    "SELECT state_json FROM runs ORDER BY rowid DESC LIMIT ?",
                    (limit,),
                ).fetchall()
        return [RunState.model_validate_json(r["state_json"]) for r in rows]

    # --- Knowledge Base Documents ---
    def upsert_document(
        self,
        doc_id: str,
        title: str,
        content: str,
        roles: list[str],
        updated_at: str,
        source: str = "user_ingested",
    ) -> dict[str, Any]:
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO kb_documents (doc_id, title, content, roles_json, updated_at, source)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(doc_id) DO UPDATE SET
                    title = excluded.title,
                    content = excluded.content,
                    roles_json = excluded.roles_json,
                    updated_at = excluded.updated_at,
                    source = excluded.source
                """,
                (doc_id, title, content, json.dumps(roles), updated_at, source),
            )
        return {
            "doc_id": doc_id,
            "title": title,
            "content": content,
            "roles": roles,
            "updated_at": updated_at,
            "source": source,
        }

    def list_documents(self) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT doc_id, title, content, roles_json, updated_at, source FROM kb_documents ORDER BY rowid DESC"
            ).fetchall()
        return [
            {
                "doc_id": r["doc_id"],
                "title": r["title"],
                "content": r["content"],
                "roles": json.loads(r["roles_json"]),
                "updated_at": r["updated_at"],
                "source": r["source"],
            }
            for r in rows
        ]

    # --- Eval Runs ---
    def save_eval_run(self, eval_id: str, created_at: str, payload: dict[str, Any]) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO eval_runs (eval_id, use_case, provider, model_id, pass_rate_pct, created_at, payload_json)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    eval_id,
                    payload["use_case"],
                    payload["provider"],
                    payload["model_id"],
                    payload["pass_rate_pct"],
                    created_at,
                    json.dumps(payload),
                ),
            )

    def list_eval_runs(self, use_case: str | None = None, limit: int = 15) -> list[dict[str, Any]]:
        with self._connect() as conn:
            if use_case:
                rows = conn.execute(
                    "SELECT payload_json FROM eval_runs WHERE use_case = ? ORDER BY rowid DESC LIMIT ?",
                    (use_case, limit),
                ).fetchall()
            else:
                rows = conn.execute(
                    "SELECT payload_json FROM eval_runs ORDER BY rowid DESC LIMIT ?",
                    (limit,),
                ).fetchall()
        return [json.loads(r["payload_json"]) for r in rows]


GLOBAL_SQLITE_STORE = SQLiteStudioStore()
