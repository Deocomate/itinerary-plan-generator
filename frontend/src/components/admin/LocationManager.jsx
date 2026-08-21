import React, { useState, useEffect } from "react";
import { Plus, Edit, Trash2 } from "lucide-react";
import { ApiService } from "../../api";
import { useTourStore } from "../../store/tourStore";
import Modal from "../ui/Modal";

export default function LocationManager() {
  const { locations, fetchLocations } = useTourStore();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingData, setEditingData] = useState({ code: "", name: "" });

  useEffect(() => {
    fetchLocations();
  }, [fetchLocations]);

  const handleSave = async () => {
    const cleanCode = (editingData.code || "").trim().toUpperCase();
    const cleanName = (editingData.name || "").trim();
    if (!cleanCode || !cleanName) {
      alert("Vui lòng nhập đầy đủ Mã (Code) và Tên (Name) địa điểm.");
      return;
    }
    try {
      await ApiService.saveLocation({ code: cleanCode, name: cleanName });
      await fetchLocations();
      setIsModalOpen(false);
    } catch (error) {
      const msg = error.response?.data?.detail || error.message || "Lỗi khi lưu địa điểm";
      alert("Lỗi khi lưu địa điểm: " + msg);
    }
  };

  const handleDelete = async (code) => {
    if (window.confirm(`Bạn có chắc chắn muốn xóa địa điểm "${code}"?`)) {
      try {
        await ApiService.deleteLocation(code);
        await fetchLocations();
      } catch (error) {
        const msg = error.response?.data?.detail || error.message || "Lỗi khi xóa địa điểm";
        alert("Lỗi khi xóa địa điểm: " + msg);
      }
    }
  };

  const [selectedCodes, setSelectedCodes] = useState([]);

  const isAllSelected =
    locations.length > 0 &&
    locations.every((loc) => selectedCodes.includes(loc.code));

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedCodes([]);
    } else {
      setSelectedCodes(locations.map((loc) => loc.code));
    }
  };

  const handleToggleSelect = (code) => {
    if (selectedCodes.includes(code)) {
      setSelectedCodes(selectedCodes.filter((c) => c !== code));
    } else {
      setSelectedCodes([...selectedCodes, code]);
    }
  };

  const handleBatchDelete = async () => {
    if (selectedCodes.length === 0) return;
    const count = selectedCodes.length;
    if (
      !window.confirm(
        `Bạn có chắc chắn muốn xóa ${count} địa điểm đã chọn? Hành động này không thể hoàn tác.`,
      )
    ) {
      return;
    }
    try {
      await ApiService.deleteLocationsBatch(selectedCodes);
      await fetchLocations();
      setSelectedCodes([]);
    } catch (error) {
      alert("Lỗi khi xóa địa điểm: " + (error.message || error));
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-lg font-bold">Location Manager</h2>
        <button
          onClick={() => {
            setEditingData({ code: "", name: "", isEdit: false });
            setIsModalOpen(true);
          }}
          className="bg-primary hover:bg-primary-dark text-white px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 cursor-pointer"
        >
          <Plus size={16} /> Thêm Địa Điểm
        </button>
      </div>

      {/* Batch action / Selection count */}
      {selectedCodes.length > 0 && (
        <div className="flex items-center justify-between bg-red-50 border border-red-200 px-3 py-2 rounded-lg">
          <span className="text-xs font-semibold text-danger">
            Đã chọn: {selectedCodes.length} địa điểm
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={handleBatchDelete}
              className="bg-danger hover:bg-red-700 text-white px-2.5 py-1 rounded text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Trash2 size={12} /> Xóa đã chọn ({selectedCodes.length})
            </button>
            <button
              onClick={() => setSelectedCodes([])}
              className="text-xs text-gray-500 hover:text-gray-800 underline cursor-pointer"
            >
              Bỏ chọn
            </button>
          </div>
        </div>
      )}

      {/* Select All Bar */}
      {locations.length > 0 && (
        <div className="flex items-center justify-between px-3 py-2 bg-gray-50 border border-border rounded-lg text-xs text-text-muted">
          <label className="flex items-center gap-2 cursor-pointer font-medium select-none">
            <input
              type="checkbox"
              checked={isAllSelected}
              onChange={handleToggleSelectAll}
              className="w-4 h-4 text-primary rounded border-border focus:ring-primary cursor-pointer"
            />
            <span>Chọn tất cả ({locations.length} địa điểm)</span>
          </label>
          <span className="text-[11px]">Tổng số: {locations.length}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {locations.map((loc) => {
          const isSelected = selectedCodes.includes(loc.code);
          return (
            <div
              key={loc.code}
              className={`bg-surface border rounded-lg p-4 flex items-center justify-between gap-3 transition-colors ${
                isSelected
                  ? "border-primary/50 bg-primary-light/10 ring-1 ring-primary/30"
                  : "border-border"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => handleToggleSelect(loc.code)}
                  className="w-4 h-4 text-primary rounded border-border focus:ring-primary cursor-pointer shrink-0"
                />
                <div>
                  <div className="font-bold text-lg">{loc.code}</div>
                  <div className="text-sm text-text-muted">{loc.name}</div>
                </div>
              </div>
              <div className="flex gap-2 shrink-0">
                <button
                  onClick={() => {
                    setEditingData({ ...loc, isEdit: true });
                    setIsModalOpen(true);
                  }}
                  className="border border-border text-primary hover:bg-primary-light p-2 rounded transition-colors cursor-pointer"
                >
                  <Edit size={16} />
                </button>
                <button
                  onClick={() => handleDelete(loc.code)}
                  className="border border-border text-danger hover:bg-red-50 p-2 rounded transition-colors cursor-pointer"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingData.isEdit ? "Sửa Địa Điểm" : "Thêm Địa Điểm"}>
        <div className="flex flex-col gap-2">
          <label className="text-xs font-bold text-text-muted uppercase">Mã (Code)</label>
          <input
            value={editingData.code}
            disabled={editingData.isEdit}
            onChange={(e) => setEditingData({ ...editingData, code: e.target.value.toUpperCase() })}
            placeholder="VD: HN"
            className={`border border-border rounded-lg px-3 py-2 text-sm focus:border-primary focus:outline-none uppercase ${
              editingData.isEdit ? "bg-gray-100 text-gray-500 cursor-not-allowed" : ""
            }`}
          />
          {editingData.isEdit && (
            <span className="text-[11px] text-text-muted">Mã địa điểm không thể thay đổi khi sửa.</span>
          )}
        </div>
        <div className="flex flex-col gap-2 mt-3">
          <label className="text-xs font-bold text-text-muted uppercase">Tên (Name)</label>
          <input
            value={editingData.name}
            onChange={(e) => setEditingData({ ...editingData, name: e.target.value })}
            placeholder="VD: Hà Nội"
            className="border border-border rounded-lg px-3 py-2 text-sm focus:border-primary focus:outline-none"
          />
        </div>
        <div className="flex justify-end gap-2 mt-5 pt-4 border-t border-border">
          <button onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-sm font-semibold border rounded-lg hover:bg-bg">
            Hủy
          </button>
          <button onClick={handleSave} className="px-4 py-2 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary-dark">
            Lưu Địa Điểm
          </button>
        </div>
      </Modal>
    </div>
  );
}
