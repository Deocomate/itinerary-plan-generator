from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.database.db import get_db
from app.models.domain import Location
from app.models.schemas import LocationSchema, LocationCreate

router = APIRouter()

@router.get("", response_model=List[LocationSchema])
def get_locations(db: Session = Depends(get_db)):
    return db.query(Location).all()

@router.post("", response_model=LocationSchema)
def save_location(location_in: LocationCreate, db: Session = Depends(get_db)):
    try:
        location = db.query(Location).filter(Location.code == location_in.code).first()
        if location:
            location.name = location_in.name
        else:
            location = Location(code=location_in.code, name=location_in.name)
            db.add(location)
        db.commit()
        db.refresh(location)
        return location
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))

@router.delete("/{code}")
def delete_location(code: str, db: Session = Depends(get_db)):
    location = db.query(Location).filter(Location.code == code).first()
    if not location:
        raise HTTPException(status_code=404, detail="Location not found")
    
    try:
        db.delete(location)
        db.commit()
        return {"status": "success"}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))
