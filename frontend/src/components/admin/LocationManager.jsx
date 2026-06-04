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
    if (!editingData.code || !editingData.name) {
      alert("Please enter both code and name.");
      return;
    }
    try {
      await ApiService.saveLocation(editingData);
      await fetchLocations();
      setIsModalOpen(false);
    } catch (error) {
      alert("Error saving location");
    }
  };

  const handleDelete = async (code) => {
    if (window.confirm("Are you sure you want to delete this location?")) {
      try {
        await ApiService.deleteLocation(code);
        await fetchLocations();
      } catch (error) {
        alert("Error deleting location");
      }
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">Location Manager</h2>
        <button
          onClick={() => {
            setEditingData({ code: "", name: "" });
            setIsModalOpen(true);
          }}
          className="bg-primary hover:bg-primary-dark text-white px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2"
        >
          <Plus size={16} /> Thêm Địa Điểm
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {locations.map((loc) => (
          <div key={loc.code} className="bg-surface border border-border rounded-lg p-4 flex items-center justify-between">
            <div>
              <div className="font-bold text-lg">{loc.code}</div>
              <div className="text-sm text-text-muted">{loc.name}</div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setEditingData(loc);
                  setIsModalOpen(true);
                }}
                className="border border-border text-primary hover:bg-primary-light p-2 rounded transition-colors"
              >
                <Edit size={16} />
              </button>
              <button
                onClick={() => handleDelete(loc.code)}
                className="border border-border text-danger hover:bg-red-50 p-2 rounded transition-colors"
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))}
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Thêm/Sửa Địa Điểm">
        <div className="flex flex-col gap-2">
          <label className="text-xs font-bold text-text-muted uppercase">Mã (Code)</label>
          <input
            value={editingData.code}
            onChange={(e) => setEditingData({ ...editingData, code: e.target.value.toUpperCase() })}
            placeholder="VD: HN"
            className="border border-border rounded-lg px-3 py-2 text-sm focus:border-primary focus:outline-none uppercase"
          />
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
