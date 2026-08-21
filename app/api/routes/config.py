from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database.db import create_db_backup, get_db
from app.database.seed import reset_db_to_defaults
from app.models.domain import Hotel, Location, RoomType, Tour, TourCondition

router = APIRouter()


class ImportConfigRequest(BaseModel):
    mode: str = Field(default="replace", description="'replace' or 'merge'")
    locations: Optional[List[Dict[str, Any]]] = None
    hotels: Optional[List[Dict[str, Any]]] = None
    tours: Optional[List[Dict[str, Any]]] = None
    templates: Optional[List[Dict[str, Any]]] = None  # alias for backward compatibility
    conditions: Optional[List[Dict[str, Any]]] = None


@router.get("/export")
def export_config(db: Session = Depends(get_db)):
    """Export the entire system configuration as a single JSON object."""
    locations = db.query(Location).order_by(Location.code).all()
    hotels = db.query(Hotel).order_by(Hotel.city, Hotel.starRating, Hotel.name).all()
    tours = db.query(Tour).order_by(Tour.city, Tour.key).all()
    conditions = (
        db.query(TourCondition)
        .order_by(TourCondition.type, TourCondition.display_order, TourCondition.id)
        .all()
    )

    return {
        "version": "1.0",
        "exportedAt": datetime.now(timezone.utc).isoformat(),
        "locations": [
            {"code": loc.code, "name": loc.name}
            for loc in locations
        ],
        "hotels": [
            {
                "id": h.id,
                "name": h.name,
                "city": h.city,
                "starRating": h.starRating,
                "currency": h.currency,
                "vatIncluded": h.vatIncluded,
                "url": h.url or "",
                "earlyCheckinRate": h.earlyCheckinRate,
                "focRule": h.focRule,
                "highSeason": h.highSeason or [],
                "flags": h.flags or [],
                "promotions": h.promotions or [],
                "roomTypes": [
                    {
                        "id": rt.id,
                        "name": rt.name,
                        "capacity": rt.capacity,
                        "basePrice": rt.basePrice,
                        "rates": rt.rates or {},
                        "extraBedAllowed": rt.extraBedAllowed,
                        "extraBedRate": rt.extraBedRate,
                        "shareBed": rt.shareBed,
                        "flexiblePrice": rt.flexiblePrice,
                        "flags": rt.flags or [],
                        "notes": rt.notes or "",
                    }
                    for rt in h.roomTypes
                ],
            }
            for h in hotels
        ],
        "tours": [
            {
                "id": t.id,
                "city": t.city,
                "key": t.key,
                "text": t.text,
                "extraIncludes": t.extraIncludes or [],
                "extraExcludes": t.extraExcludes or [],
            }
            for t in tours
        ],
        "conditions": [
            {
                "id": c.id,
                "type": c.type,
                "location_code": c.location_code,
                "content": c.content,
                "display_order": c.display_order,
            }
            for c in conditions
        ],
    }


@router.post("/import")
def import_config(payload: ImportConfigRequest, db: Session = Depends(get_db)):
    """Import and validate system configuration with transactional safety."""
    mode = payload.mode.lower() if payload.mode else "replace"
    if mode not in ("replace", "merge"):
        raise HTTPException(
            status_code=400,
            detail="Chế độ nhập không hợp lệ. Chỉ chấp nhận 'replace' hoặc 'merge'."
        )

    tours_data = payload.tours if payload.tours is not None else payload.templates

    # Auto backup before destructive replacement
    if mode == "replace":
        create_db_backup("before_import_replace")

    stats = {
        "locations": 0,
        "hotels": 0,
        "roomTypes": 0,
        "tours": 0,
        "conditions": 0,
    }

    try:
        # 1. LOCATIONS
        if payload.locations is not None:
            if mode == "replace":
                db.query(Location).delete()
            for loc in payload.locations:
                code = (loc.get("code") or "").strip().upper()
                name = (loc.get("name") or "").strip()
                if not code or not name:
                    continue
                existing = db.query(Location).filter(Location.code == code).first()
                if existing:
                    existing.name = name
                else:
                    db.add(Location(code=code, name=name))
                stats["locations"] += 1

        # 2. HOTELS & ROOM TYPES
        if payload.hotels is not None:
            if mode == "replace":
                db.query(RoomType).delete()
                db.query(Hotel).delete()

            for h in payload.hotels:
                hid = (h.get("id") or "").strip()
                hname = (h.get("name") or "").strip()
                hcity = (h.get("city") or "").strip().upper()
                if not hid or not hname:
                    continue

                try:
                    star = int(h.get("starRating") or 4)
                except (ValueError, TypeError):
                    star = 4

                hotel = db.query(Hotel).filter(Hotel.id == hid).first()
                if not hotel:
                    hotel = Hotel(id=hid)
                    db.add(hotel)

                hotel.name = hname
                hotel.city = hcity
                hotel.starRating = star
                hotel.currency = h.get("currency", "USD")
                hotel.vatIncluded = bool(h.get("vatIncluded", True))
                hotel.url = (h.get("url") or "").strip()
                hotel.earlyCheckinRate = h.get("earlyCheckinRate")
                hotel.focRule = h.get("focRule")
                hotel.highSeason = h.get("highSeason") or []
                hotel.flags = h.get("flags") or []
                hotel.promotions = h.get("promotions") or []
                stats["hotels"] += 1

                # Clean up existing room types for this hotel before inserting updated ones
                if mode == "merge":
                    db.query(RoomType).filter(RoomType.hotel_id == hid).delete()

                for rt in h.get("roomTypes", []):
                    rt_id = (rt.get("id") or "").strip()
                    rt_name = (rt.get("name") or "").strip()
                    if not rt_id or not rt_name:
                        continue

                    try:
                        capacity = int(rt.get("capacity") or 2)
                    except (ValueError, TypeError):
                        capacity = 2

                    try:
                        base_price = float(rt.get("basePrice") or 0.0)
                    except (ValueError, TypeError):
                        base_price = 0.0

                    room_type = RoomType(
                        id=rt_id,
                        hotel_id=hid,
                        name=rt_name,
                        capacity=capacity,
                        basePrice=base_price,
                        rates=rt.get("rates") or {},
                        extraBedAllowed=bool(rt.get("extraBedAllowed", False)),
                        extraBedRate=rt.get("extraBedRate"),
                        shareBed=rt.get("shareBed"),
                        flexiblePrice=bool(rt.get("flexiblePrice", False)),
                        flags=rt.get("flags") or [],
                        notes=rt.get("notes") or "",
                    )
                    db.add(room_type)
                    stats["roomTypes"] += 1

        # 3. TOURS
        if tours_data is not None:
            if mode == "replace":
                db.query(Tour).delete()

            for t in tours_data:
                tcity = (t.get("city") or "").strip().upper()
                tkey = (t.get("key") or "").strip()
                ttext = t.get("text") or ""
                if not tcity or not tkey:
                    continue

                tour = None
                if mode == "merge" and t.get("id"):
                    tour = db.query(Tour).filter(Tour.id == t.get("id")).first()
                if not tour and mode == "merge":
                    tour = db.query(Tour).filter(Tour.city == tcity, Tour.key == tkey).first()

                if not tour:
                    tour = Tour(
                        city=tcity,
                        key=tkey,
                        text=ttext,
                        extraIncludes=t.get("extraIncludes") or [],
                        extraExcludes=t.get("extraExcludes") or [],
                    )
                    db.add(tour)
                else:
                    tour.city = tcity
                    tour.key = tkey
                    tour.text = ttext
                    tour.extraIncludes = t.get("extraIncludes") or []
                    tour.extraExcludes = t.get("extraExcludes") or []

                stats["tours"] += 1

        # 4. TOUR CONDITIONS
        if payload.conditions is not None:
            if mode == "replace":
                db.query(TourCondition).delete()

            for c in payload.conditions:
                ctype = (c.get("type") or "").strip().upper()
                cloc = (c.get("location_code") or "").strip().upper()
                ccontent = (c.get("content") or "").strip()
                if ctype not in ("INCLUDE", "EXCLUDE") or not cloc or not ccontent:
                    continue

                try:
                    order = int(c.get("display_order") or 0)
                except (ValueError, TypeError):
                    order = 0

                cond = None
                if mode == "merge" and c.get("id"):
                    cond = db.query(TourCondition).filter(TourCondition.id == c.get("id")).first()

                if not cond:
                    cond = TourCondition(
                        type=ctype,
                        location_code=cloc,
                        content=ccontent,
                        display_order=order,
                    )
                    db.add(cond)
                else:
                    cond.type = ctype
                    cond.location_code = cloc
                    cond.content = ccontent
                    cond.display_order = order

                stats["conditions"] += 1

        db.commit()
        return {
            "success": True,
            "message": "Nhập cấu hình thành công!",
            "mode": mode,
            "stats": stats,
        }

    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=400,
            detail=f"Lỗi khi nạp dữ liệu cấu hình: {exc}"
        ) from exc


@router.post("/reset")
def reset_config(db: Session = Depends(get_db)):
    """Reset database to the initial seed defaults."""
    try:
        create_db_backup("before_reset")
        reset_db_to_defaults()
        return {
            "success": True,
            "message": "Đã khôi phục toàn bộ cấu hình về mặc định ban đầu thành công.",
        }
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Lỗi khi khôi phục cấu hình mặc định: {exc}"
        ) from exc
