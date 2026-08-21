from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Dict
from app.database.db import get_db
from app.models.domain import Hotel, RoomType
from app.models.schemas import HotelSchema, HotelCreate

router = APIRouter()

@router.get("", response_model=Dict[str, List[HotelSchema]])
def get_hotels(db: Session = Depends(get_db)):
    hotels = db.query(Hotel).all()
    result = {}
    for h in hotels:
        stars = str(h.starRating)
        if stars not in result:
            result[stars] = []
        result[stars].append(h)
    return result

@router.post("", response_model=HotelSchema)
def save_hotel(hotel_in: HotelCreate, db: Session = Depends(get_db)):
    try:
        hotel = db.query(Hotel).filter(Hotel.id == hotel_in.id).first()
        if not hotel:
            hotel = Hotel(id=hotel_in.id)
            db.add(hotel)
        
        hotel.name = hotel_in.name
        hotel.city = hotel_in.city
        hotel.starRating = hotel_in.starRating
        hotel.currency = hotel_in.currency
        hotel.vatIncluded = hotel_in.vatIncluded
        hotel.url = hotel_in.url
        hotel.earlyCheckinRate = hotel_in.earlyCheckinRate
        hotel.focRule = hotel_in.focRule
        hotel.highSeason = hotel_in.highSeason
        hotel.flags = hotel_in.flags
        hotel.promotions = hotel_in.promotions or []

        db.query(RoomType).filter(RoomType.hotel_id == hotel.id).delete()
        
        for rt_in in hotel_in.roomTypes:
            rt = RoomType(
                id=rt_in.id,
                hotel_id=hotel.id,
                name=rt_in.name,
                capacity=rt_in.capacity,
                basePrice=rt_in.basePrice,
                rates=rt_in.rates,
                extraBedAllowed=rt_in.extraBedAllowed,
                extraBedRate=rt_in.extraBedRate,
                shareBed=rt_in.shareBed,
                flexiblePrice=rt_in.flexiblePrice,
                flags=rt_in.flags,
                notes=rt_in.notes
            )
            db.add(rt)
            
        db.commit()
        db.refresh(hotel)
        return hotel
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/batch-delete")
def batch_delete_hotels(payload: dict, db: Session = Depends(get_db)):
    ids = payload.get("ids", [])
    if not ids:
        return {"success": True, "count": 0}
    try:
        db.query(RoomType).filter(RoomType.hotel_id.in_(ids)).delete(synchronize_session=False)
        deleted = db.query(Hotel).filter(Hotel.id.in_(ids)).delete(synchronize_session=False)
        db.commit()
        return {"success": True, "count": deleted}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))


@router.delete("/{hotel_id}")
def delete_hotel(hotel_id: str, db: Session = Depends(get_db)):
    hotel = db.query(Hotel).filter(Hotel.id == hotel_id).first()
    if not hotel:
        raise HTTPException(status_code=404, detail="Hotel not found")
    
    try:
        db.delete(hotel)
        db.commit()
        return {"success": True}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))
