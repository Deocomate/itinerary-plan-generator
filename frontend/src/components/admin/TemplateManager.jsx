import React, { useState, useEffect } from "react";
import { Plus, Edit, Trash2 } from "lucide-react";
import { ApiService } from "../../api";
import { useTourStore } from "../../store/tourStore";
import Modal from "../ui/Modal";
import RichTextEditor from "../ui/RichTextEditor";

export default function TemplateManager() {
  const { locations, fetchLocations } = useTourStore();
  const [templates, setTemplates] = useState({});
  const [filterCity, setFilterCity] = useState("all");

  // State cho Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingData, setEditingData] = useState({
    city: "HN",
    key: "",
    text: "",
  });

  // Gọi API lấy dữ liệu khi component được mount
  useEffect(() => {
    fetchLocations();
    ApiService.getTemplates().then((data) => setTemplates(data));
  }, [fetchLocations]);

  const handleSave = async () => {
    try {
      await ApiService.saveTemplate(editingData);
      const data = await ApiService.getTemplates();
      setTemplates(data);
      setIsModalOpen(false);
    } catch (error) {
      alert("Error saving template");
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm("Are you sure you want to delete this template?")) {
      try {
        await ApiService.deleteTemplate(id);
        const data = await ApiService.getTemplates();
        setTemplates(data);
      } catch (error) {
        alert("Error deleting template");
      }
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">Template Manager</h2>
        <button
          onClick={() => {
            setEditingData({ city: "HN", key: "", text: "" });
            setIsModalOpen(true);
          }}
          className="bg-primary hover:bg-primary-dark text-white px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2"
        >
          <Plus size={16} /> Thêm Template
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 flex-wrap">
        <button
          onClick={() => setFilterCity("all")}
          className={`px-3.5 py-1 border rounded-full text-[12px] font-medium ${filterCity === "all" ? "bg-primary text-white border-primary" : "border-border text-text-muted hover:text-primary"}`}
        >
          All
        </button>
        {locations.map((loc) => (
          <button
            key={loc.code}
            onClick={() => setFilterCity(loc.code)}
            className={`px-3.5 py-1 border rounded-full text-[12px] font-medium ${filterCity === loc.code ? "bg-primary text-white border-primary" : "border-border text-text-muted hover:text-primary"}`}
          >
            {loc.name}
          </button>
        ))}
      </div>

      {/* Danh sách */}
      <div className="flex flex-col gap-2">
        {Object.entries(templates).map(([city, items]) => {
          if (filterCity !== "all" && city !== filterCity) return null;
          
          // Safeguard: prevent crash if API returns non-array
          if (!Array.isArray(items)) return null;
          
          return items.map((tmpl, idx) => (
            <div
              key={`${city}-${idx}`}
              className="bg-surface border border-border rounded-lg p-3.5 flex items-start gap-3"
            >
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-sm mb-1">
                  <span className="inline-block px-2.5 py-0.5 bg-primary-light text-primary rounded-full text-xs font-bold mr-1.5">
                    {city}
                  </span>
                  {tmpl.key}
                </div>
                <div 
                  className="tiptap text-xs text-text-light mt-1 whitespace-pre-wrap break-words line-clamp-2"
                  dangerouslySetInnerHTML={{ __html: tmpl.text }}
                />
              </div>
              <div className="flex gap-1.5 shrink-0">
                <button 
                  onClick={() => {
                    setEditingData({ ...tmpl }); // Nạp dữ liệu của template này vào form
                    setIsModalOpen(true);        // Mở modal
                  }}
                  className="border border-border text-primary hover:bg-primary-light p-1.5 rounded transition-colors"
                >
                  <Edit size={16} />
                </button>
                <button 
                  onClick={() => handleDelete(tmpl.id)}
                  className="border border-border text-danger hover:bg-red-50 p-1.5 rounded transition-colors"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ));
        })}
      </div>

      {/* Modal Thêm/Sửa */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Thêm/Sửa Template"
      >
        <div className="flex-1 overflow-y-auto p-5">
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                City
              </label>
              <select
                value={editingData.city}
                onChange={(e) =>
                  setEditingData({ ...editingData, city: e.target.value })
                }
                className="border border-border rounded-lg px-3 py-2 text-sm focus:border-primary focus:outline-none"
              >
                {locations.map((loc) => (
                  <option key={loc.code} value={loc.code}>
                    {loc.name} ({loc.code})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                Tên (Key)
              </label>
              <input
                value={editingData.key}
                onChange={(e) =>
                  setEditingData({ ...editingData, key: e.target.value })
                }
                className="border border-border rounded-lg px-3 py-2 text-sm focus:border-primary focus:outline-none"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                Nội dung chi tiết
              </label>
              <RichTextEditor
                value={editingData.text}
                onChange={(newHtml) =>
                  setEditingData({ ...editingData, text: newHtml })
                }
              />
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2 p-5 border-t border-border shrink-0 bg-gray-50/50">
          <button
            onClick={() => setIsModalOpen(false)}
            className="px-4 py-2 text-sm font-semibold border rounded-lg hover:bg-bg transition-colors"
          >
            Hủy
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-2 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary-dark transition-colors"
          >
            Lưu Template
          </button>
        </div>
      </Modal>
    </div>
  );
}
