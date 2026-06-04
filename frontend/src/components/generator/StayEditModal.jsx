import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Trash2, Plus } from "lucide-react";
import { useTourStore } from "../../store/tourStore";
import {
    findRoomType,
    suggestFocCount,
    getCityLabel,
    normalizeStaySelection,
    buildStayBreakdown,
} from "../../core/accommodation-engine";

// ── Helpers ──────────────────────────────────────────────────────────────────

function makeLineId() {
    return `line_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function makeDefaultConfig(hotel) {
    return {
        id: makeLineId(),
        roomTypeId: hotel?.roomTypes?.[0]?.id || "",
        count: 1,
        extraBeds: 0,
        shareBeds: 0,
        priceOverride: null,
    };
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function StayEditModal({ isOpen, stayId, onClose }) {
    const { step1, step3, hotels, updateAccommodationSelection } = useTourStore();

    const [draft, setDraft] = useState(null);
    const [tier, setTier] = useState("4");
    const [activeStayId, setActiveStayId] = useState(null);

    // Stay object
    const stay = useMemo(() => {
        if (!activeStayId) return null;
        return step3.stays?.find((s) => s.id === activeStayId) || null;
    }, [activeStayId, step3.stays]);

    // Hotels matching tier + city
    const availableHotels = useMemo(() => {
        if (!stay) return [];
        return (hotels[tier] || []).filter(
            (h) => h.city === stay.city && !(h.flags || []).includes("skip")
        );
    }, [stay, tier, hotels]);

    // Selected hotel object
    const selectedHotel = useMemo(() => {
        if (!draft?.hotelId) return null;
        return availableHotels.find((h) => h.id === draft.hotelId) || null;
    }, [draft?.hotelId, availableHotels]);

    // Pax tracker: how many pax the current roomConfigs can accommodate
    const paxAccommodated = useMemo(() => {
        if (!draft?.roomConfigs || !selectedHotel) return 0;
        return draft.roomConfigs.reduce((sum, cfg) => {
            const rt = findRoomType(selectedHotel, cfg.roomTypeId);
            const cap = rt?.capacity || 2;
            const count = Math.max(1, Number(cfg.count || 1));
            const extra = Math.max(0, Number(cfg.extraBeds || 0));
            const share = Math.max(0, Number(cfg.shareBeds || 0));
            return sum + cap * count + extra + share;
        }, 0);
    }, [draft?.roomConfigs, selectedHotel]);

    const totalRooms = useMemo(() => {
        if (!draft?.roomConfigs) return 0;
        return draft.roomConfigs.reduce(
            (sum, cfg) => sum + Math.max(1, Number(cfg.count || 1)),
            0
        );
    }, [draft?.roomConfigs]);

    const totalPax = Math.max(1, Number(step1.adults || 0) + Number(step1.children || 0));

    // Breakdown for FOC suggest
    const breakdown = useMemo(() => {
        if (!stay || !draft || !selectedHotel) return null;
        return buildStayBreakdown({
            stay,
            sel: draft,
            hotel: selectedHotel,
            state: { step1 },
            groupType: step3.groupType,
            dateFrom: step1.dateFrom,
        });
    }, [stay, draft, selectedHotel, step1, step3.groupType]);

    // ── Initialize / reset draft when modal opens ──────────────────────────
    useEffect(() => {
        if (!isOpen || !stayId) return;

        const stayObj = step3.stays?.find((s) => s.id === stayId);
        if (!stayObj) return;

        const currentTier = step3.stayStarChoice[stayId] || "4";
        const savedSel = step3.selections?.[stayId]?.[currentTier];

        const hotelsForTier = (hotels[currentTier] || []).filter(
            (h) => h.city === stayObj.city && !(h.flags || []).includes("skip")
        );
        const firstHotel = hotelsForTier[0] || null;

        let newDraft;
        if (savedSel) {
            const normalized = normalizeStaySelection(savedSel);
            // If roomConfigs is empty (shouldn't happen after normalize, but guard anyway)
            if (!normalized.roomConfigs || normalized.roomConfigs.length === 0) {
                const hotel = hotelsForTier.find((h) => h.id === normalized.hotelId) || firstHotel;
                normalized.roomConfigs = [makeDefaultConfig(hotel)];
            }
            newDraft = normalized;
        } else {
            newDraft = {
                hotelId: firstHotel?.id || "",
                roomConfigs: [makeDefaultConfig(firstHotel)],
                focRooms: 0,
                hasEarlyCheckin: false,
            };
        }

        setActiveStayId(stayId);
        setTier(currentTier);
        setDraft(newDraft);
    }, [isOpen, stayId]);

    // ── Draft field updater ───────────────────────────────────────────────
    const updateDraft = useCallback((field, value) => {
        setDraft((prev) => (prev ? { ...prev, [field]: value } : prev));
    }, []);

    // ── Room config line updater ──────────────────────────────────────────
    const updateConfig = useCallback((lineId, field, value) => {
        setDraft((prev) => {
            if (!prev) return prev;
            return {
                ...prev,
                roomConfigs: prev.roomConfigs.map((cfg) =>
                    cfg.id === lineId ? { ...cfg, [field]: value } : cfg
                ),
            };
        });
    }, []);

    const addConfigLine = useCallback(() => {
        setDraft((prev) => {
            if (!prev) return prev;
            return {
                ...prev,
                roomConfigs: [...prev.roomConfigs, makeDefaultConfig(selectedHotel)],
            };
        });
    }, [selectedHotel]);

    const removeConfigLine = useCallback((lineId) => {
        setDraft((prev) => {
            if (!prev || prev.roomConfigs.length <= 1) return prev;
            return {
                ...prev,
                roomConfigs: prev.roomConfigs.filter((cfg) => cfg.id !== lineId),
            };
        });
    }, []);

    // ── Hotel change ──────────────────────────────────────────────────────
    const handleHotelChange = (e) => {
        const hotelId = e.target.value;
        const hotel = availableHotels.find((h) => h.id === hotelId);
        setDraft((prev) =>
            prev
                ? {
                    ...prev,
                    hotelId,
                    // Reset configs with a single default line for the new hotel
                    roomConfigs: [makeDefaultConfig(hotel)],
                }
                : prev
        );
    };

    // ── Tier change ───────────────────────────────────────────────────────
    const handleTierChange = (newTier) => {
        if (newTier === tier) return;
        setTier(newTier);

        const savedSel = step3.selections?.[activeStayId]?.[newTier];
        if (savedSel) {
            const normalized = normalizeStaySelection(savedSel);
            if (!normalized.roomConfigs || normalized.roomConfigs.length === 0) {
                const stayObj = step3.stays?.find((s) => s.id === activeStayId);
                const hotelsForTier = (hotels[newTier] || []).filter(
                    (h) => h.city === stayObj?.city && !(h.flags || []).includes("skip")
                );
                const hotel = hotelsForTier.find((h) => h.id === normalized.hotelId) || hotelsForTier[0];
                normalized.roomConfigs = [makeDefaultConfig(hotel)];
            }
            setDraft(normalized);
        } else {
            const stayObj = step3.stays?.find((s) => s.id === activeStayId);
            if (!stayObj) return;
            const hotelsForTier = (hotels[newTier] || []).filter(
                (h) => h.city === stayObj.city && !(h.flags || []).includes("skip")
            );
            const firstHotel = hotelsForTier[0] || null;
            setDraft({
                hotelId: firstHotel?.id || "",
                roomConfigs: [makeDefaultConfig(firstHotel)],
                focRooms: 0,
                hasEarlyCheckin: false,
            });
        }
    };

    // ── Save ──────────────────────────────────────────────────────────────
    const handleSave = () => {
        if (!activeStayId || !draft) return;
        updateAccommodationSelection(activeStayId, tier, {
            hotelId: draft.hotelId,
            roomConfigs: (draft.roomConfigs || []).map((cfg) => ({
                ...cfg,
                count: Math.max(1, Number(cfg.count || 1)),
                extraBeds: Math.max(0, Number(cfg.extraBeds || 0)),
                shareBeds: Math.max(0, Number(cfg.shareBeds || 0)),
                priceOverride:
                    cfg.priceOverride == null || cfg.priceOverride === ""
                        ? null
                        : Number(cfg.priceOverride),
            })),
            focRooms: Math.max(0, Number(draft.focRooms || 0)),
            hasEarlyCheckin: Boolean(draft.hasEarlyCheckin),
        });
        onClose();
    };

    // ── Suggest FOC ───────────────────────────────────────────────────────
    const handleSuggestFoc = () => {
        if (!selectedHotel || !draft) return;
        const suggestion = suggestFocCount(selectedHotel, totalRooms);
        updateDraft("focRooms", suggestion);
    };

    // ── Render guard ──────────────────────────────────────────────────────
    if (!isOpen || !stay || !draft) return null;

    const nightsLabel =
        stay.nights > 0
            ? `${stay.nights} night${stay.nights !== 1 ? "s" : ""}`
            : "no overnight";
    const dayLbl =
        stay.endDay !== stay.startDay
            ? `Day ${stay.startDay}–${stay.endDay}`
            : `Day ${stay.startDay}`;

    const paxOk = paxAccommodated >= totalPax;

    return (
        <div className="fixed inset-0 bg-black/50 z-[1000] flex items-center justify-center p-5">
            <div className="bg-surface rounded-xl shadow-xl w-full max-w-[860px] max-h-[90vh] flex flex-col">
                {/* Modal Header */}
                <div className="flex items-center justify-between p-4 px-5 border-b border-border font-bold text-[15px] shrink-0">
                    <span>
                        Edit stay: {getCityLabel(stay.city)} — {dayLbl} ({nightsLabel})
                    </span>
                    <button
                        onClick={onClose}
                        className="text-text-muted hover:bg-bg px-2 py-1 rounded text-lg"
                    >
                        ✕
                    </button>
                </div>

                {/* Modal Body */}
                <div className="p-5 overflow-y-auto flex-1 flex flex-col gap-0">

                    {/* ── Section 1: Hotel ── */}
                    <section className="py-3.5 border-b border-dashed border-border first:pt-0">
                        <h3 className="m-0 mb-2.5 text-[12.5px] font-extrabold text-primary uppercase tracking-wide">
                            1. Hotel
                        </h3>
                        <div className="grid grid-cols-3 gap-2.5">
                            {/* Hotel dropdown */}
                            <div className="flex flex-col gap-1.5 col-span-2">
                                <label className="text-xs font-bold text-text-muted uppercase tracking-wide">
                                    Hotel
                                </label>
                                <select
                                    value={draft.hotelId || ""}
                                    onChange={handleHotelChange}
                                    className="w-full border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary"
                                >
                                    {availableHotels.map((h) => (
                                        <option key={h.id} value={h.id}>
                                            {h.name}
                                            {(h.flags || []).includes("redFlag") ? " 🚩" : ""}
                                        </option>
                                    ))}
                                </select>
                                {/* Hotel flags */}
                                {selectedHotel && (
                                    <div className="flex flex-wrap gap-1 mt-1">
                                        {(selectedHotel.flags || []).includes("redFlag") && (
                                            <span className="px-2 py-0.5 bg-red-50 text-red-700 rounded-full text-[11px] font-semibold">
                                                🚩 Red flag
                                            </span>
                                        )}
                                        {(selectedHotel.flags || []).includes("gitOnly") && (
                                            <span className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded-full text-[11px] font-semibold">
                                                GIT only
                                            </span>
                                        )}
                                        {(selectedHotel.flags || []).includes("dayCruiseOnly") && (
                                            <span className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded-full text-[11px] font-semibold">
                                                Day cruise only
                                            </span>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Star tier */}
                            <div className="flex flex-col gap-1.5 col-span-1">
                                <label className="text-xs font-bold text-text-muted uppercase tracking-wide">
                                    Star tier
                                </label>
                                <div className="inline-flex border border-border rounded-full overflow-hidden bg-surface">
                                    {["3", "4", "5"].map((s) => (
                                        <button
                                            key={s}
                                            type="button"
                                            onClick={() => handleTierChange(s)}
                                            className={`px-3.5 py-1.5 text-xs font-semibold transition-colors ${s === tier
                                                ? "bg-primary text-white"
                                                : "text-text-muted hover:bg-gray-100"
                                                }`}
                                        >
                                            {s}★
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* ── Section 2: Room Configuration ── */}
                    <section className="py-3.5 border-b border-dashed border-border">
                        <h3 className="m-0 mb-2.5 text-[12.5px] font-extrabold text-primary uppercase tracking-wide">
                            2. Rooms &amp; beds
                        </h3>

                        {/* Pax tracker */}
                        <div className={`mb-3 rounded-lg border px-3 py-2 text-[12.5px] font-semibold flex items-center justify-between ${paxOk
                            ? "border-success bg-green-50 text-success"
                            : "border-yellow-400 bg-yellow-50 text-yellow-700"
                            }`}>
                            <span>Pax Tracker</span>
                            <span>
                                Required: <strong>{totalPax}</strong> &nbsp;|&nbsp;
                                Accommodated: <strong>{paxAccommodated}</strong>
                                {paxOk ? " ✓" : " ⚠️"}
                            </span>
                        </div>

                        {/* Room config lines */}
                        <div className="flex flex-col gap-2 mb-3">
                            {(draft.roomConfigs || []).map((cfg, idx) => {
                                const roomType = findRoomType(selectedHotel, cfg.roomTypeId);
                                const extraBedDisabled = roomType?.extraBedAllowed === false;
                                const isFlexible = roomType?.flexiblePrice === true;

                                return (
                                    <div
                                        key={cfg.id}
                                        className="bg-bg border border-border rounded-lg p-3 flex flex-col gap-2"
                                    >
                                        {/* Line header */}
                                        <div className="flex items-center gap-2">
                                            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wide shrink-0 w-12">
                                                Line {idx + 1}
                                            </span>

                                            {/* Room type dropdown */}
                                            <select
                                                value={cfg.roomTypeId || ""}
                                                onChange={(e) => updateConfig(cfg.id, "roomTypeId", e.target.value)}
                                                className="flex-1 border border-border rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:border-primary"
                                            >
                                                {(selectedHotel?.roomTypes || []).map((rt) => (
                                                    <option key={rt.id} value={rt.id}>
                                                        {rt.name}
                                                        {(rt.flags || []).includes("redFlag") ? " 🚩" : ""}
                                                        {rt.flexiblePrice ? " 💲" : ""}
                                                    </option>
                                                ))}
                                            </select>

                                            {/* Remove line button */}
                                            <button
                                                type="button"
                                                onClick={() => removeConfigLine(cfg.id)}
                                                disabled={(draft.roomConfigs || []).length <= 1}
                                                className="border border-border text-danger hover:bg-red-50 p-1.5 rounded shrink-0 disabled:opacity-30 disabled:cursor-not-allowed"
                                                title="Remove this room line"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>

                                        {/* Room type flags */}
                                        {roomType && (
                                            <div className="flex flex-wrap gap-1 -mt-1 ml-14">
                                                {(roomType.flags || []).includes("redFlag") && (
                                                    <span className="px-2 py-0.5 bg-red-50 text-red-700 rounded-full text-[10px] font-semibold">🚩 Red flag</span>
                                                )}
                                                {roomType.flexiblePrice && (
                                                    <span className="px-2 py-0.5 bg-blue-50 text-primary rounded-full text-[10px] font-semibold">Flexible price</span>
                                                )}
                                                {extraBedDisabled && (
                                                    <span className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded-full text-[10px] font-semibold">No extra bed</span>
                                                )}
                                            </div>
                                        )}

                                        {/* Numeric inputs row */}
                                        <div className="grid grid-cols-4 gap-2 ml-14">
                                            {/* Count */}
                                            <div className="flex flex-col gap-1">
                                                <label className="text-[10px] font-bold text-text-muted uppercase tracking-wide">
                                                    Rooms
                                                </label>
                                                <input
                                                    type="number"
                                                    min="1"
                                                    value={cfg.count ?? 1}
                                                    onChange={(e) =>
                                                        updateConfig(cfg.id, "count", Math.max(1, parseInt(e.target.value) || 1))
                                                    }
                                                    className="w-full border border-border rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:border-primary"
                                                />
                                            </div>

                                            {/* Extra beds */}
                                            <div className="flex flex-col gap-1">
                                                <label className="text-[10px] font-bold text-text-muted uppercase tracking-wide">
                                                    Extra beds
                                                </label>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    value={cfg.extraBeds ?? 0}
                                                    disabled={extraBedDisabled}
                                                    onChange={(e) =>
                                                        updateConfig(cfg.id, "extraBeds", Math.max(0, parseInt(e.target.value) || 0))
                                                    }
                                                    className="w-full border border-border rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:border-primary disabled:bg-gray-100"
                                                />
                                            </div>

                                            {/* Share beds */}
                                            <div className="flex flex-col gap-1">
                                                <label className="text-[10px] font-bold text-text-muted uppercase tracking-wide">
                                                    Share beds
                                                </label>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    value={cfg.shareBeds ?? 0}
                                                    onChange={(e) =>
                                                        updateConfig(cfg.id, "shareBeds", Math.max(0, parseInt(e.target.value) || 0))
                                                    }
                                                    className="w-full border border-border rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:border-primary"
                                                />
                                            </div>

                                            {/* Flex price (only if flexiblePrice) */}
                                            {isFlexible ? (
                                                <div className="flex flex-col gap-1">
                                                    <label className="text-[10px] font-bold text-text-muted uppercase tracking-wide">
                                                        Flex price
                                                    </label>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        step="0.01"
                                                        value={cfg.priceOverride ?? ""}
                                                        onChange={(e) => {
                                                            const v = e.target.value.trim();
                                                            updateConfig(cfg.id, "priceOverride", v === "" ? null : Number(v));
                                                        }}
                                                        className="w-full border border-yellow-500 bg-yellow-50 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-yellow-300"
                                                        placeholder="Override $"
                                                    />
                                                </div>
                                            ) : (
                                                <div /> /* empty cell */
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Add Room Type button */}
                        <button
                            type="button"
                            onClick={addConfigLine}
                            disabled={!selectedHotel}
                            className="flex items-center gap-1.5 border border-dashed border-primary text-primary hover:bg-primary hover:text-white px-3 py-2 rounded-lg text-xs font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                            <Plus size={13} /> Add room type
                        </button>
                    </section>

                    {/* ── Section 3: Surcharges ── */}
                    <section className="py-3.5 last:border-0">
                        <h3 className="m-0 mb-2.5 text-[12.5px] font-extrabold text-primary uppercase tracking-wide">
                            3. Surcharges
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {/* Early check-in */}
                            <label className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-semibold text-text cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    checked={draft.hasEarlyCheckin || false}
                                    onChange={(e) => updateDraft("hasEarlyCheckin", e.target.checked)}
                                    className="w-4 h-4 text-primary rounded focus:ring-primary"
                                />
                                Early check-in required
                            </label>

                            {/* FOC rooms */}
                            <div className="flex flex-col gap-1.5">
                                <label className="text-xs font-bold text-text-muted uppercase tracking-wide">
                                    FOC rooms
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    value={draft.focRooms || 0}
                                    onChange={(e) =>
                                        updateDraft("focRooms", Math.max(0, parseInt(e.target.value) || 0))
                                    }
                                    className="w-full border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary"
                                />
                                <button
                                    type="button"
                                    onClick={handleSuggestFoc}
                                    className="border border-dashed border-primary text-primary hover:bg-primary hover:text-white px-3 py-2 rounded-lg text-xs font-semibold transition-colors mt-1"
                                >
                                    ✨ Suggest FOC (contract)
                                </button>
                                <div className="text-[11px] text-text-muted italic mt-1">
                                    {selectedHotel?.focRule?.everyRooms
                                        ? `Rule: every ${selectedHotel.focRule.everyRooms} rooms → ${selectedHotel.focRule.freeRooms} FOC.`
                                        : "No FOC rule configured on this hotel."}
                                    {totalRooms > 0 && ` (Total rooms: ${totalRooms})`}
                                </div>
                            </div>
                        </div>
                    </section>
                </div>

                {/* Modal Footer */}
                <div className="p-3.5 px-5 border-t border-border flex gap-2 justify-end shrink-0">
                    <button
                        onClick={onClose}
                        className="border border-border text-text-muted hover:bg-bg px-4 py-2 rounded-lg text-[13px] font-semibold"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleSave}
                        className="bg-primary hover:bg-primary-dark text-white px-4 py-2 rounded-lg text-sm font-semibold"
                    >
                        💾 Save &amp; close
                    </button>
                </div>
            </div>
        </div>
    );
}
