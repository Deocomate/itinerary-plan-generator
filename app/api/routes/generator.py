from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import Any, Dict
from app.services.docx_builder import build_docx

router = APIRouter()


class GeneratePayload(BaseModel):
    state: Dict[str, Any]


@router.post("/docx")
async def generate_document(payload: GeneratePayload):
    # Nhận dữ liệu từ Zustand store
    raw_state = payload.state
    step1 = raw_state.get("step1", {})
    step2 = raw_state.get("step2", {})
    step3 = raw_state.get("step3", {})

    # Biến đổi (Adapter) dữ liệu cho khớp với docx_builder.py cũ của bạn
    doc_data = {
        "title": step1.get("title", "Tour Itinerary"),
        "subtitle": f"{step1.get('dateFrom', '')} -> {step1.get('dateTo', '')}",
        "isIndian": step1.get("isIndian", False),
        "groupType": step3.get("groupType", "fit"),
        "briefRows": step2.get("briefRows", []),
        "stays": step3.get("stays", []),
        "selections": step3.get("selections", {}),
    }

    # Gọi hàm build DOCX cũ
    doc_io = build_docx(doc_data)

    headers = {
        "Content-Disposition": 'attachment; filename="asia_mystika_itinerary.docx"',
        "Access-Control-Expose-Headers": "Content-Disposition",  # Cần thiết để React lấy được tên file
    }

    return StreamingResponse(
        doc_io,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers=headers,
    )
