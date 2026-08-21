import React, { useState, useRef } from "react";
import {
  FileText,
  Building,
  Download,
  Upload,
  RotateCcw,
  MapPin,
  FileCheck,
  Loader2,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import TourManager from "../components/admin/TourManager";
import HotelManager from "../components/admin/HotelManager";
import LocationManager from "../components/admin/LocationManager";
import ConditionManager from "../components/admin/ConditionManager";
import { ApiService } from "../api";
import { useTourStore } from "../store/tourStore";

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState("tours");
  const [refreshKey, setRefreshKey] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  const fileInputRef = useRef(null);
  const { fetchLocations, fetchConditions, setHotels } = useTourStore();

  const reloadAllData = async () => {
    try {
      await Promise.all([
        fetchLocations(),
        fetchConditions(),
        ApiService.getHotels().then((data) => setHotels(data)),
      ]);
    } catch (e) {
      console.warn("Error refreshing global store:", e);
    }
    setRefreshKey((k) => k + 1);
  };

  // 1. EXPORT CONFIG
  const handleExport = async () => {
    setIsExporting(true);
    try {
      const data = await ApiService.exportConfig();
      const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(
        JSON.stringify(data, null, 2),
      )}`;
      const now = new Date();
      const pad = (n) => String(n).padStart(2, "0");
      const timestamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(
        now.getDate(),
      )}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
      const fileName = `asia_mystika_config_${timestamp}.json`;

      const downloadAnchor = document.createElement("a");
      downloadAnchor.setAttribute("href", jsonString);
      downloadAnchor.setAttribute("download", fileName);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();

      const hotelsCount = (data.hotels || []).length;
      const toursCount = (data.tours || []).length;
      const locsCount = (data.locations || []).length;
      const condsCount = (data.conditions || []).length;

      alert(
        `Xuất cấu hình thành công!\n` +
          `File: ${fileName}\n` +
          `• ${locsCount} Địa điểm\n` +
          `• ${hotelsCount} Khách sạn\n` +
          `• ${toursCount} Tours\n` +
          `• ${condsCount} Điều khoản`,
      );
    } catch (error) {
      console.error("Export error:", error);
      alert(`Lỗi khi xuất file cấu hình: ${error.message || error}`);
    } finally {
      setIsExporting(false);
    }
  };

  // 2. TRIGGER IMPORT FILE DIALOG
  const handleTriggerImport = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
      fileInputRef.current.click();
    }
  };

  // 3. READ & IMPORT FILE
  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    try {
      const text = await file.text();
      let parsedJson;
      try {
        parsedJson = JSON.parse(text);
      } catch (parseErr) {
        throw new Error(
          "File không đúng định dạng JSON hợp lệ. Vui lòng kiểm tra lại.",
        );
      }

      if (typeof parsedJson !== "object" || parsedJson === null) {
        throw new Error("Dữ liệu JSON không hợp lệ.");
      }

      const locCount = parsedJson.locations?.length ?? 0;
      const hotelCount = parsedJson.hotels?.length ?? 0;
      const tourCount = (parsedJson.tours || parsedJson.templates)?.length ?? 0;
      const condCount = parsedJson.conditions?.length ?? 0;

      const confirmMsg =
        `Xác nhận nạp cấu hình từ file "${file.name}"?\n\n` +
        `• ${locCount} Địa điểm\n` +
        `• ${hotelCount} Khách sạn\n` +
        `• ${tourCount} Tours\n` +
        `• ${condCount} Điều khoản\n\n` +
        `LƯU Ý: Dữ liệu hiện tại trong hệ thống sẽ được thay thế bằng dữ liệu từ file này. Bạn có muốn tiếp tục?`;

      if (!window.confirm(confirmMsg)) {
        setIsImporting(false);
        return;
      }

      const res = await ApiService.importConfig(parsedJson, "replace");
      await reloadAllData();

      const stats = res?.stats || {};
      alert(
        `Nạp cấu hình thành công!\n` +
          `• ${stats.locations ?? locCount} Địa điểm\n` +
          `• ${stats.hotels ?? hotelCount} Khách sạn (${stats.roomTypes ?? 0} Hạng phòng)\n` +
          `• ${stats.tours ?? tourCount} Tours\n` +
          `• ${stats.conditions ?? condCount} Điều khoản`,
      );
    } catch (error) {
      console.error("Import error:", error);
      const detail =
        error.response?.data?.detail || error.message || "Lỗi không xác định";
      alert(`Lỗi khi nạp file cấu hình:\n${detail}`);
    } finally {
      setIsImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // 4. RESET TO DEFAULTS
  const handleReset = async () => {
    const confirmMsg =
      "CẢNH BÁO: Khôi phục cấu hình mặc định sẽ xóa toàn bộ dữ liệu hiện tại và nạp lại dữ liệu gốc từ db_seed.json.\n\n" +
      "Toàn bộ khách sạn, tours, điều khoản tự thêm sẽ bị ghi đè.\n" +
      "Hành động này không thể hoàn tác. Bạn có chắc chắn muốn tiếp tục?";

    if (!window.confirm(confirmMsg)) return;

    setIsResetting(true);
    try {
      const res = await ApiService.resetConfig();
      await reloadAllData();
      alert(res?.message || "Đã khôi phục toàn bộ cấu hình về mặc định ban đầu!");
    } catch (error) {
      console.error("Reset error:", error);
      const detail =
        error.response?.data?.detail || error.message || "Lỗi không xác định";
      alert(`Lỗi khi khôi phục cấu hình:\n${detail}`);
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="grid grid-cols-[220px_1fr] max-w-[1600px] mx-auto items-start min-h-[calc(100vh-56px)]">
      {/* SIDEBAR */}
      <div className="bg-surface border-r border-border p-4 flex flex-col gap-1.5 sticky top-14 h-full">
        <button
          onClick={() => setActiveTab("locations")}
          className={`flex items-center gap-2 w-full text-left px-3.5 py-2.5 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
            activeTab === "locations"
              ? "bg-primary-light text-primary font-bold"
              : "text-text-muted hover:bg-bg"
          }`}
        >
          <MapPin size={16} /> Locations
        </button>
        <button
          onClick={() => setActiveTab("tours")}
          className={`flex items-center gap-2 w-full text-left px-3.5 py-2.5 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
            activeTab === "tours"
              ? "bg-primary-light text-primary font-bold"
              : "text-text-muted hover:bg-bg"
          }`}
        >
          <FileText size={16} /> Tours
        </button>
        <button
          onClick={() => setActiveTab("hotels")}
          className={`flex items-center gap-2 w-full text-left px-3.5 py-2.5 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
            activeTab === "hotels"
              ? "bg-primary-light text-primary font-bold"
              : "text-text-muted hover:bg-bg"
          }`}
        >
          <Building size={16} /> Hotels
        </button>
        <button
          onClick={() => setActiveTab("conditions")}
          className={`flex items-center gap-2 w-full text-left px-3.5 py-2.5 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
            activeTab === "conditions"
              ? "bg-primary-light text-primary font-bold"
              : "text-text-muted hover:bg-bg"
          }`}
        >
          <FileCheck size={16} /> Includes / Excludes
        </button>

        <hr className="border-border my-2" />

        {/* HIDDEN FILE INPUT */}
        <input
          type="file"
          ref={fileInputRef}
          accept=".json,application/json"
          onChange={handleFileChange}
          className="hidden"
        />

        <button
          type="button"
          onClick={handleExport}
          disabled={isExporting}
          className="flex items-center gap-2 border border-border text-text hover:bg-bg px-3 py-2 rounded-lg text-[13px] font-medium transition-colors disabled:opacity-50 cursor-pointer"
        >
          {isExporting ? (
            <Loader2 size={16} className="animate-spin text-primary" />
          ) : (
            <Download size={16} />
          )}
          {isExporting ? "Đang xuất..." : "Export Config"}
        </button>

        <button
          type="button"
          onClick={handleTriggerImport}
          disabled={isImporting}
          className="flex items-center gap-2 border border-border text-text hover:bg-bg px-3 py-2 rounded-lg text-[13px] font-medium transition-colors disabled:opacity-50 cursor-pointer"
        >
          {isImporting ? (
            <Loader2 size={16} className="animate-spin text-primary" />
          ) : (
            <Upload size={16} />
          )}
          {isImporting ? "Đang nạp..." : "Import Config"}
        </button>

        <hr className="border-border my-2" />

        <button
          type="button"
          onClick={handleReset}
          disabled={isResetting}
          className="flex items-center gap-2 border border-danger text-danger hover:bg-red-50 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors w-full disabled:opacity-50 cursor-pointer"
        >
          {isResetting ? (
            <Loader2 size={16} className="animate-spin text-danger" />
          ) : (
            <RotateCcw size={16} />
          )}
          {isResetting ? "Đang khôi phục..." : "Reset to Defaults"}
        </button>
      </div>

      {/* MAIN CONTENT */}
      <div className="p-6">
        {activeTab === "locations" && <LocationManager key={refreshKey} />}
        {activeTab === "tours" && <TourManager key={refreshKey} />}
        {activeTab === "hotels" && <HotelManager key={refreshKey} />}
        {activeTab === "conditions" && <ConditionManager key={refreshKey} />}
      </div>
    </div>
  );
}
