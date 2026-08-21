import React, { useState, useEffect } from "react";
import { Plus, Edit, Trash2 } from "lucide-react";
import { ApiService } from "../../api";
import { useTourStore } from "../../store/tourStore";
import Modal from "../ui/Modal";
import RichTextEditor from "../ui/RichTextEditor";

export default function TourManager() {
  const { locations, fetchLocations } = useTourStore();
  const [tours, setTours] = useState({});
  const [filterCity, setFilterCity] = useState("all");

  // State cho Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingData, setEditingData] = useState({
    city: "HN",
    key: "",
    text: "",
    extraIncludes: [],
    extraExcludes: [],
  });

  // Gọi API lấy dữ liệu khi component được mount
  useEffect(() => {
    fetchLocations();
    ApiService.getTours().then((data) => setTours(data || {}));
  }, [fetchLocations]);

  const handleSave = async () => {
    try {
      await ApiService.saveTour(editingData);
      const data = await ApiService.getTours();
      setTours(data || {});
      setIsModalOpen(false);
    } catch (error) {
      alert("Error saving tour");
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm("Are you sure you want to delete this tour?")) {
      try {
        await ApiService.deleteTour(id);
        const data = await ApiService.getTours();
        setTours(data || {});
      } catch (error) {
        alert("Error deleting tour");
      }
    }
  };

  const handleAddStringItem = (field) => {
    setEditingData({
      ...editingData,
      [field]: [...(editingData[field] || []), ""],
    });
  };

  const handleStringItemChange = (field, index, value) => {
    const list = [...(editingData[field] || [])];
    list[index] = value;
    setEditingData({
      ...editingData,
      [field]: list,
    });
  };

  const handleRemoveStringItem = (field, index) => {
    const list = [...(editingData[field] || [])];
    list.splice(index, 1);
    setEditingData({
      ...editingData,
      [field]: list,
    });
  };

  const [selectedIds, setSelectedIds] = useState([]);

  // Filtered tours for select all
  const visibleTours = Object.entries(tours).flatMap(([city, items]) => {
    if (filterCity !== "all" && city !== filterCity) return [];
    return Array.isArray(items) ? items : [];
  });
  const visibleTourIds = visibleTours.map((t) => t.id).filter(Boolean);
  const isAllSelected =
    visibleTourIds.length > 0 &&
    visibleTourIds.every((id) => selectedIds.includes(id));

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds(selectedIds.filter((id) => !visibleTourIds.includes(id)));
    } else {
      const merged = Array.from(new Set([...selectedIds, ...visibleTourIds]));
      setSelectedIds(merged);
    }
  };

  const handleToggleSelect = (id) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter((item) => item !== id));
    } else {
      setSelectedIds([...selectedIds, id]);
    }
  };

  const handleBatchDelete = async () => {
    if (selectedIds.length === 0) return;
    const count = selectedIds.length;
    if (
      !window.confirm(
        `Bạn có chắc chắn muốn xóa ${count} tour đã chọn? Hành động này không thể hoàn tác.`,
      )
    ) {
      return;
    }
    try {
      await ApiService.deleteToursBatch(selectedIds);
      const data = await ApiService.getTours();
      setTours(data || {});
      setSelectedIds([]);
    } catch (error) {
      alert("Lỗi khi xóa tour: " + (error.message || error));
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-lg font-bold">Tour Manager</h2>
        <button
          onClick={() => {
            setEditingData({
              city: "HN",
              key: "",
              text: "",
              extraIncludes: [],
              extraExcludes: [],
            });
            setIsModalOpen(true);
          }}
          className="bg-primary hover:bg-primary-dark text-white px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 cursor-pointer"
        >
          <Plus size={16} /> Thêm Tour
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex gap-2 flex-wrap items-center">
          <button
            onClick={() => setFilterCity("all")}
            className={`px-3.5 py-1 border rounded-full text-[12px] font-medium cursor-pointer ${
              filterCity === "all"
                ? "bg-primary text-white border-primary"
                : "border-border text-text-muted hover:text-primary"
            }`}
          >
            All
          </button>
          {locations.map((loc) => (
            <button
              key={loc.code}
              onClick={() => setFilterCity(loc.code)}
              className={`px-3.5 py-1 border rounded-full text-[12px] font-medium cursor-pointer ${
                filterCity === loc.code
                  ? "bg-primary text-white border-primary"
                  : "border-border text-text-muted hover:text-primary"
              }`}
            >
              {loc.name}
            </button>
          ))}
        </div>

        {/* Batch action / Selection count */}
        {selectedIds.length > 0 && (
          <div className="flex items-center gap-2 bg-red-50 border border-red-200 px-3 py-1.5 rounded-lg">
            <span className="text-xs font-semibold text-danger">
              Đã chọn: {selectedIds.length} tour
            </span>
            <button
              onClick={handleBatchDelete}
              className="bg-danger hover:bg-red-700 text-white px-2.5 py-1 rounded text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Trash2 size={12} /> Xóa đã chọn ({selectedIds.length})
            </button>
            <button
              onClick={() => setSelectedIds([])}
              className="text-xs text-gray-500 hover:text-gray-800 underline cursor-pointer"
            >
              Bỏ chọn
            </button>
          </div>
        )}
      </div>

      {/* Select All Bar */}
      {visibleTours.length > 0 && (
        <div className="flex items-center justify-between px-3 py-2 bg-gray-50 border border-border rounded-lg text-xs text-text-muted">
          <label className="flex items-center gap-2 cursor-pointer font-medium select-none">
            <input
              type="checkbox"
              checked={isAllSelected}
              onChange={handleToggleSelectAll}
              className="w-4 h-4 text-primary rounded border-border focus:ring-primary cursor-pointer"
            />
            <span>
              Chọn tất cả (
              {filterCity === "all" ? "Toàn bộ" : filterCity}:{" "}
              {visibleTours.length} tours)
            </span>
          </label>
          <span className="text-[11px]">Tổng số: {visibleTours.length}</span>
        </div>
      )}

      {/* Danh sách */}
      <div className="flex flex-col gap-2">
        {Object.entries(tours).map(([city, items]) => {
          if (filterCity !== "all" && city !== filterCity) return null;

          if (!Array.isArray(items)) return null;

          return items.map((tour, idx) => {
            const isSelected = selectedIds.includes(tour.id);
            return (
              <div
                key={`${city}-${tour.id || idx}`}
                className={`bg-surface border rounded-lg p-3.5 flex items-start gap-3 transition-colors ${
                  isSelected
                    ? "border-primary/50 bg-primary-light/10 ring-1 ring-primary/30"
                    : "border-border"
                }`}
              >
                {/* Checkbox */}
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => handleToggleSelect(tour.id)}
                  className="mt-1 w-4 h-4 text-primary rounded border-border focus:ring-primary cursor-pointer shrink-0"
                />

                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm mb-1">
                    <span className="inline-block px-2.5 py-0.5 bg-primary-light text-primary rounded-full text-xs font-bold mr-1.5">
                      {city}
                    </span>
                    {tour.key}
                  </div>
                  <div
                    className="tiptap text-xs text-text-light mt-1 whitespace-pre-wrap break-words line-clamp-2"
                    dangerouslySetInnerHTML={{ __html: tour.text }}
                  />

                  {/* Tóm tắt Includes / Excludes */}
                  <div className="mt-2 flex flex-col gap-1 text-[11px] text-text-muted">
                    {tour.extraIncludes?.length > 0 && (
                      <div>
                        <span className="font-semibold text-green-700">
                          ✓ Includes:{" "}
                        </span>
                        {tour.extraIncludes.join(", ")}
                      </div>
                    )}
                    {tour.extraExcludes?.length > 0 && (
                      <div>
                        <span className="font-semibold text-red-600">
                          ✗ Excludes:{" "}
                        </span>
                        {tour.extraExcludes.join(", ")}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex gap-1.5 shrink-0">
                  <button
                    onClick={() => {
                      setEditingData({
                        ...tour,
                        extraIncludes: tour.extraIncludes || [],
                        extraExcludes: tour.extraExcludes || [],
                      });
                      setIsModalOpen(true);
                    }}
                    className="border border-border text-primary hover:bg-primary-light p-1.5 rounded transition-colors cursor-pointer"
                  >
                    <Edit size={16} />
                  </button>
                  <button
                    onClick={() => handleDelete(tour.id)}
                    className="border border-border text-danger hover:bg-red-50 p-1.5 rounded transition-colors cursor-pointer"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            );
          });
        })}
      </div>

      {/* Modal Thêm/Sửa */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Thêm/Sửa Tour"
      >
        <div className="flex-1 overflow-y-auto p-5">
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                Thành phố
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
                Tên Tour (Key)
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
                Nội dung chi tiết hành trình
              </label>
              <RichTextEditor
                value={editingData.text}
                onChange={(newHtml) =>
                  setEditingData({ ...editingData, text: newHtml })
                }
              />
            </div>

            {/* Dịch vụ bao gồm thêm */}
            <div className="flex flex-col gap-2 border-t border-border pt-4">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                  Dịch vụ bao gồm thêm (Extra Includes)
                </label>
                <button
                  type="button"
                  onClick={() => handleAddStringItem("extraIncludes")}
                  className="text-xs text-primary hover:underline flex items-center gap-1 font-semibold"
                >
                  <Plus size={14} /> Thêm dòng
                </button>
              </div>
              <div className="flex flex-col gap-2">
                {(editingData.extraIncludes || []).map((item, index) => (
                  <div key={index} className="flex gap-2 items-center">
                    <input
                      value={item}
                      onChange={(e) =>
                        handleStringItemChange(
                          "extraIncludes",
                          index,
                          e.target.value
                        )
                      }
                      placeholder="VD: Entrance ticket to Fansipan Peak"
                      className="flex-1 border border-border rounded-lg px-3 py-1.5 text-sm focus:border-primary focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        handleRemoveStringItem("extraIncludes", index)
                      }
                      className="text-danger hover:bg-red-50 p-1.5 rounded transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
                {(editingData.extraIncludes || []).length === 0 && (
                  <div className="text-xs text-text-muted italic">
                    Chưa có cấu hình bao gồm thêm cho tour này
                  </div>
                )}
              </div>
            </div>

            {/* Dịch vụ loại trừ thêm */}
            <div className="flex flex-col gap-2 border-t border-border pt-4">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                  Dịch vụ loại trừ thêm (Extra Excludes)
                </label>
                <button
                  type="button"
                  onClick={() => handleAddStringItem("extraExcludes")}
                  className="text-xs text-primary hover:underline flex items-center gap-1 font-semibold"
                >
                  <Plus size={14} /> Thêm dòng
                </button>
              </div>
              <div className="flex flex-col gap-2">
                {(editingData.extraExcludes || []).map((item, index) => (
                  <div key={index} className="flex gap-2 items-center">
                    <input
                      value={item}
                      onChange={(e) =>
                        handleStringItemChange(
                          "extraExcludes",
                          index,
                          e.target.value
                        )
                      }
                      placeholder="VD: Sapa trekking permit"
                      className="flex-1 border border-border rounded-lg px-3 py-1.5 text-sm focus:border-primary focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        handleRemoveStringItem("extraExcludes", index)
                      }
                      className="text-danger hover:bg-red-50 p-1.5 rounded transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
                {(editingData.extraExcludes || []).length === 0 && (
                  <div className="text-xs text-text-muted italic">
                    Chưa có cấu hình loại trừ thêm cho tour này
                  </div>
                )}
              </div>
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
            Lưu Tour
          </button>
        </div>
      </Modal>
    </div>
  );
}
