from pydantic import BaseModel
from typing import List, Optional, Dict, Any

class LocationBase(BaseModel):
    code: str
    name: str

class LocationCreate(LocationBase):
    pass

class LocationSchema(LocationBase):
    class Config:
        from_attributes = True

class RoomTypeBase(BaseModel):
    id: str
    name: str
    capacity: int = 2
    basePrice: float = 50.0
    rates: Dict[str, Dict[str, float]]
    extraBedAllowed: bool
    extraBedRate: Optional[float] = None
    shareBed: Optional[float] = None
    flexiblePrice: bool = False
    flags: List[str] = []
    notes: str = ""

class RoomTypeCreate(RoomTypeBase):
    pass

class RoomTypeSchema(RoomTypeBase):
    hotel_id: str
    class Config:
        from_attributes = True

class HotelBase(BaseModel):
    id: str
    name: str
    city: str
    starRating: int
    currency: str
    vatIncluded: bool = True
    url: str = ""
    earlyCheckinRate: Optional[float] = None
    focRule: Optional[Dict[str, int]] = None
    highSeason: Optional[List[Dict[str, str]]] = None
    flags: List[str] = []
    promotions: Optional[List[Dict[str, Any]]] = []

class HotelCreate(HotelBase):
    roomTypes: List[RoomTypeCreate]

class HotelSchema(HotelBase):
    roomTypes: List[RoomTypeSchema]
    class Config:
        from_attributes = True

class TourBase(BaseModel):
    city: str
    key: str
    text: str
    extraIncludes: Optional[List[str]] = []
    extraExcludes: Optional[List[str]] = []

class TourCreate(TourBase):
    id: Optional[int] = None

class TourSchema(TourBase):
    id: int
    class Config:
        from_attributes = True


class TourConditionBase(BaseModel):
    type: str
    location_code: str
    content: str
    display_order: int = 0


class TourConditionCreate(TourConditionBase):
    id: Optional[int] = None


class TourConditionSchema(TourConditionBase):
    id: int

    class Config:
        from_attributes = True
