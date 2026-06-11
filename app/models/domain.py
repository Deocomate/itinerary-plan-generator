from sqlalchemy import Column, Integer, String, Boolean, Float, ForeignKey, JSON
from sqlalchemy.orm import relationship
from app.database.db import Base

class Hotel(Base):
    __tablename__ = "hotels"

    id = Column(String, primary_key=True, index=True)
    name = Column(String, index=True)
    city = Column(String, index=True)
    starRating = Column(Integer)
    currency = Column(String)
    vatIncluded = Column(Boolean, default=True)
    url = Column(String, default="")
    earlyCheckinRate = Column(Float, nullable=True) # null means 50%
    focRule = Column(JSON, nullable=True) # {everyRooms: int, freeRooms: int}
    highSeason = Column(JSON, nullable=True) # list of {from: "MM-DD", to: "MM-DD"}
    flags = Column(JSON, default=list) # list of strings
    promotions = Column(JSON, nullable=True, default=list) # list of promo dicts

    roomTypes = relationship("RoomType", back_populates="hotel", cascade="all, delete-orphan")

class RoomType(Base):
    __tablename__ = "room_types"

    id = Column(String, primary_key=True, index=True)
    hotel_id = Column(String, ForeignKey("hotels.id"))
    name = Column(String)
    capacity = Column(Integer, default=2)
    basePrice = Column(Float, default=50.0)
    rates = Column(JSON) # {fit: {low, high}, git: {low, high}}
    extraBedAllowed = Column(Boolean, default=False)
    extraBedRate = Column(Float, nullable=True)
    shareBed = Column(Float, nullable=True)
    flexiblePrice = Column(Boolean, default=False)
    flags = Column(JSON, default=list)
    notes = Column(String, default="")

    hotel = relationship("Hotel", back_populates="roomTypes")

class Tour(Base):
    __tablename__ = "tours"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    city = Column(String, index=True)
    key = Column(String, index=True)
    text = Column(String)
    extraIncludes = Column(JSON, default=list)  # Danh sách inclusions bổ sung
    extraExcludes = Column(JSON, default=list)  # Danh sách exclusions bổ sung

class Location(Base):
    __tablename__ = "locations"

    code = Column(String, primary_key=True, index=True)
    name = Column(String)


class TourCondition(Base):
    __tablename__ = "tour_conditions"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    type = Column(String, index=True)  # "INCLUDE" or "EXCLUDE"
    location_code = Column(String, index=True)  # "GLOBAL" or location code
    content = Column(String)
    display_order = Column(Integer, default=0)
