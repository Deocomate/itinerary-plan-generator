from __future__ import annotations

import re
from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app.services.docx_builder import DocxRenderError, build_docx


router = APIRouter()


class BriefRow(BaseModel):
    day: int
    date: str = ""
    title: str = ""
    meals: str = ""


class DetailRow(BaseModel):
    day_title: str = ""
    accommodation: str = ""
    meals: str = ""
    transport: str = ""
    guide: str = ""
    overnight: str = ""
    content_html: str = ""


class AccommodationRow(BaseModel):
    city: str = ""
    city_label: str = ""
    hotel_name: str = ""
    room_type: str = ""
    nights: int = 0
    surcharge: str = ""


class PriceSummaryRow(BaseModel):
    option: str = ""
    pax_label: str = ""
    adult_price: str = ""
    child_sharebed_price: str = ""
    child_extrabed_price: str = ""
    surcharge: str = ""


class GeneratePayload(BaseModel):
    title: str = "Tour Itinerary"
    days_nights: str = ""
    date_from: str = ""
    date_to: str = ""
    pax_adults: int = 0
    pax_children: int = 0
    pax_children_age: str | None = ""
    total_pax: int = 0
    is_indian: bool = False
    brief_rows: list[BriefRow] = Field(default_factory=list)
    detail_rows: list[DetailRow] = Field(default_factory=list)
    accommodations: list[AccommodationRow] = Field(default_factory=list)
    price_summary_rows: list[PriceSummaryRow] = Field(default_factory=list)
    includes: list[str] = Field(default_factory=list)
    excludes: list[str] = Field(default_factory=list)
    notes: list[str] = Field(default_factory=list)
    important_notes: list[str] = Field(default_factory=list)
    cancellation_terms: list[str] = Field(default_factory=list)


class SavedDocumentResponse(BaseModel):
    file_name: str
    file_path: str


@router.post("/docx")
def generate_document(payload: GeneratePayload):
    try:
        doc_io = build_docx(payload.model_dump())
    except FileNotFoundError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    except DocxRenderError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    headers = {
        "Content-Disposition": 'attachment; filename="asia_mystika_itinerary.docx"',
        "Access-Control-Expose-Headers": "Content-Disposition",
    }

    return StreamingResponse(
        doc_io,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers=headers,
    )


@router.post("/docx/downloads")
def generate_document_to_downloads(payload: GeneratePayload) -> SavedDocumentResponse:
    try:
        doc_io = build_docx(payload.model_dump())
        file_path = _next_download_path(payload.title)
        file_path.write_bytes(doc_io.getvalue())
    except FileNotFoundError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    except DocxRenderError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    except OSError as exc:
        raise HTTPException(status_code=500, detail=f"Failed to save document: {exc}") from exc

    return SavedDocumentResponse(file_name=file_path.name, file_path=str(file_path))


def _next_download_path(title: str) -> Path:
    downloads_dir = Path.home() / "Downloads"
    downloads_dir.mkdir(parents=True, exist_ok=True)

    base_name = _safe_docx_stem(title or "asia_mystika_itinerary")
    candidate = downloads_dir / f"{base_name}.docx"
    if not candidate.exists():
        return candidate

    for index in range(1, 1000):
        candidate = downloads_dir / f"{base_name} ({index}).docx"
        if not candidate.exists():
            return candidate

    raise OSError(f"Could not create a unique filename in {downloads_dir}")


def _safe_docx_stem(value: str) -> str:
    stem = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "_", value).strip(" ._")
    stem = re.sub(r"\s+", " ", stem)
    return stem[:120] or "asia_mystika_itinerary"
