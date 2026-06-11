import React, { useState, useEffect } from "react";
import { Plus, Edit, Trash2, Globe, MapPin } from "lucide-react";
import { ApiService } from "../../api";
import { useTourStore } from "../../store/tourStore";
import Modal, { inputClass } from "../ui/Modal";

const TYPE_TABS = [
  { id: "INCLUDE", label: "Tour Includes" },
  { id: "EXCLUDE", label: "Tour Excludes" },
];

const emptyForm = {
  id: null,
  type: "INCLUDE",
  location_code: "GLOBAL",
  content: "",
  display_order: 0,
};

const labelClass =
  "text-[11px] font-bold text-text-muted uppercase tracking-wide";

export default function ConditionManager() {
  const { locations, fetchLocations, conditions, fetchConditions } = useTourStore();
  const [activeType, setActiveType] = useState("INCLUDE");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    fetchLocations();
    fetchConditions();
  }, [fetchLocations, fetchConditions]);

  const filtered = conditions
    .filter((c) => c.type === activeType)
    .sort(
      (a, b) =>
        (a.display_order ?? 0) - (b.display_order ?? 0) || a.id - b.id,
    );

  const locationLabel = (code) => {
    if (code === "GLOBAL") return "Global (all tours)";
    const loc = locations.find((l) => l.code === code);
    return loc ? `${loc.name} (${code})` : code;
  };

  const openCreate = () => {
    setForm({ ...emptyForm, type: activeType });
    setIsModalOpen(true);
  };

  const openEdit = (item) => {
    setForm({
      id: item.id,
      type: item.type,
      location_code: item.location_code,
      content: item.content,
      display_order: item.display_order ?? 0,
    });
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.content.trim()) {
      alert("Please enter content.");
      return;
    }
    try {
      await ApiService.saveCondition({
        id: form.id || undefined,
        type: form.type,
        location_code: form.location_code,
        content: form.content.trim(),
        display_order: Number(form.display_order) || 0,
      });
      await fetchConditions();
      setIsModalOpen(false);
    } catch {
      alert("Error saving condition");
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this condition?")) return;
    try {
      await ApiService.deleteCondition(id);
      await fetchConditions();
    } catch {
      alert("Error deleting condition");
    }
  };

  const isGlobal = form.location_code === "GLOBAL";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">Includes / Excludes Manager</h2>
        <button
          onClick={openCreate}
          className="bg-primary hover:bg-primary-dark text-white px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2"
        >
          <Plus size={16} /> Add condition
        </button>
      </div>

      <div className="inline-flex border border-border rounded-full overflow-hidden bg-surface w-fit">
        {TYPE_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveType(tab.id)}
            className={`px-4 py-2 text-xs font-semibold transition-colors ${
              activeType === tab.id
                ? "bg-primary text-white"
                : "text-text-muted hover:bg-gray-100"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        {filtered.length === 0 ? (
          <div className="text-sm text-text-muted italic p-4 border border-dashed border-border rounded-lg">
            No {activeType === "INCLUDE" ? "includes" : "excludes"} configured yet.
          </div>
        ) : (
          filtered.map((item) => (
            <div
              key={item.id}
              className="bg-surface border border-border rounded-lg p-4 flex items-start justify-between gap-4"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-gray-100 text-gray-700">
                    {locationLabel(item.location_code)}
                  </span>
                  <span className="text-[10px] text-text-muted">
                    order: {item.display_order ?? 0}
                  </span>
                </div>
                <p className="text-sm text-text whitespace-pre-wrap">{item.content}</p>
              </div>
              <div className="flex gap-2 shrink-0">
                <button
                  onClick={() => openEdit(item)}
                  className="border border-border text-primary hover:bg-primary-light p-2 rounded transition-colors"
                >
                  <Edit size={16} />
                </button>
                <button
                  onClick={() => handleDelete(item.id)}
                  className="border border-border text-danger hover:bg-red-50 p-2 rounded transition-colors"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={form.id ? "Edit condition" : "Add condition"}
        subtitle="Configure text that appears in Tour Includes or Excludes when generating the Word document."
        maxWidth="max-w-[560px]"
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="border border-border text-text-muted hover:bg-bg px-4 py-2 rounded-lg text-[13px] font-semibold transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="bg-primary hover:bg-primary-dark text-white px-4 py-2 rounded-lg text-sm font-semibold transition-colors"
            >
              Save condition
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className={labelClass}>Type</label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className={inputClass}
              >
                <option value="INCLUDE">Tour Includes</option>
                <option value="EXCLUDE">Tour Excludes</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className={labelClass}>Location</label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted">
                  {isGlobal ? <Globe size={14} /> : <MapPin size={14} />}
                </span>
                <select
                  value={form.location_code}
                  onChange={(e) =>
                    setForm({ ...form, location_code: e.target.value })
                  }
                  className={`${inputClass} pl-9`}
                >
                  <option value="GLOBAL">Global (all tours)</option>
                  {locations.map((loc) => (
                    <option key={loc.code} value={loc.code}>
                      {loc.name} ({loc.code})
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-[11px] text-text-muted leading-snug">
                {isGlobal
                  ? "Shown on every generated itinerary."
                  : "Shown only when the brief visits this city."}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 max-w-[140px]">
            <label className={labelClass}>Display order</label>
            <input
              type="number"
              min="0"
              value={form.display_order}
              onChange={(e) =>
                setForm({
                  ...form,
                  display_order: parseInt(e.target.value, 10) || 0,
                })
              }
              className={inputClass}
            />
            <p className="text-[11px] text-text-muted">Lower numbers appear first.</p>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className={labelClass}>Content</label>
            <textarea
              rows={5}
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              className={`${inputClass} resize-y min-h-[120px] leading-relaxed`}
              placeholder="e.g. Water during the itinerary (1-2 bottles/pax/day)"
            />
            <p className="text-[11px] text-text-muted">
              This exact text will be inserted into the Word document.
            </p>
          </div>
        </div>
      </Modal>
    </div>
  );
}
