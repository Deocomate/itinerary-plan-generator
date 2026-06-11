import React, { useState } from "react";
import { FileText, Building, Download, Upload, RotateCcw, MapPin, FileCheck } from "lucide-react";
import TourManager from "../components/admin/TourManager";
import HotelManager from "../components/admin/HotelManager";
import LocationManager from "../components/admin/LocationManager";
import ConditionManager from "../components/admin/ConditionManager";

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState("tours");

  return (
    <div className="grid grid-cols-[220px_1fr] max-w-[1600px] mx-auto items-start min-h-[calc(100vh-56px)]">
      {/* SIDEBAR */}
      <div className="bg-surface border-r border-border p-4 flex flex-col gap-1.5 sticky top-14 h-full">
        <button
          onClick={() => setActiveTab("locations")}
          className={`flex items-center gap-2 w-full text-left px-3.5 py-2.5 rounded-lg text-[13px] font-medium transition-colors ${
            activeTab === "locations"
              ? "bg-primary-light text-primary"
              : "text-text-muted hover:bg-bg"
          }`}
        >
          <MapPin size={16} /> Locations
        </button>
        <button
          onClick={() => setActiveTab("tours")}
          className={`flex items-center gap-2 w-full text-left px-3.5 py-2.5 rounded-lg text-[13px] font-medium transition-colors ${
            activeTab === "tours"
              ? "bg-primary-light text-primary"
              : "text-text-muted hover:bg-bg"
          }`}
        >
          <FileText size={16} /> Tours
        </button>
        <button
          onClick={() => setActiveTab("hotels")}
          className={`flex items-center gap-2 w-full text-left px-3.5 py-2.5 rounded-lg text-[13px] font-medium transition-colors ${
            activeTab === "hotels"
              ? "bg-primary-light text-primary"
              : "text-text-muted hover:bg-bg"
          }`}
        >
          <Building size={16} /> Hotels
        </button>
        <button
          onClick={() => setActiveTab("conditions")}
          className={`flex items-center gap-2 w-full text-left px-3.5 py-2.5 rounded-lg text-[13px] font-medium transition-colors ${
            activeTab === "conditions"
              ? "bg-primary-light text-primary"
              : "text-text-muted hover:bg-bg"
          }`}
        >
          <FileCheck size={16} /> Includes / Excludes
        </button>

        <hr className="border-border my-2" />

        <button className="flex items-center gap-2 border border-border text-text hover:bg-bg px-3 py-2 rounded-lg text-[13px] font-medium transition-colors">
          <Download size={16} /> Export Config
        </button>
        <button className="flex items-center gap-2 border border-border text-text hover:bg-bg px-3 py-2 rounded-lg text-[13px] font-medium transition-colors">
          <Upload size={16} /> Import Config
        </button>

        <hr className="border-border my-2" />

        <button className="flex items-center gap-2 border border-danger text-danger hover:bg-red-50 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors w-full">
          <RotateCcw size={16} /> Reset to Defaults
        </button>
      </div>

      {/* MAIN CONTENT */}
      <div className="p-6">
        {activeTab === "locations" && <LocationManager />}
        {activeTab === "tours" && <TourManager />}
        {activeTab === "hotels" && <HotelManager />}
        {activeTab === "conditions" && <ConditionManager />}
      </div>
    </div>
  );
}
