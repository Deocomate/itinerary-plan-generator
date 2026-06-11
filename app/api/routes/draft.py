from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.paths import user_data_dir

router = APIRouter()

DRAFT_DIR = user_data_dir()
DRAFT_FILE = DRAFT_DIR / "wizard_draft.json"


class WizardDraft(BaseModel):
    step1: dict = Field(default_factory=dict)
    step2: dict = Field(default_factory=dict)
    step3: dict = Field(default_factory=dict)
    savedAt: str | None = None


@router.get("")
def get_draft() -> WizardDraft | None:
    if not DRAFT_FILE.exists():
        return None
    try:
        data = json.loads(DRAFT_FILE.read_text(encoding="utf-8"))
        return WizardDraft.model_validate(data)
    except (json.JSONDecodeError, ValueError) as exc:
        raise HTTPException(status_code=500, detail=f"Invalid draft file: {exc}") from exc


@router.put("")
def save_draft(draft: WizardDraft) -> dict[str, str]:
    DRAFT_DIR.mkdir(parents=True, exist_ok=True)
    payload = draft.model_dump()
    if not payload.get("savedAt"):
        payload["savedAt"] = datetime.now(timezone.utc).isoformat()
    DRAFT_FILE.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    return {"ok": "true", "savedAt": payload["savedAt"]}


@router.delete("")
def delete_draft() -> dict[str, str]:
    if DRAFT_FILE.exists():
        DRAFT_FILE.unlink()
    return {"ok": "true"}
