import React, { useState } from "react";
import { useTourStore } from "../../store/tourStore";
import {
  buildStayBreakdown,
  formatMoney,
  formatPerPax,
  getAccommodationStays,
} from "../../core/accommodation-engine";
import StayCard from "./StayCard";
import StayEditModal from "./StayEditModal";

export default function Step3Accommodation() {
  const { step1, step3, hotels, updateStep3 } = useTourStore();
  const [editingStayId, setEditingStayId] = useState(null);

  const stays = getAccommodationStays(step3.stays);
  const groupType = step3.groupType;

  const handleConfirm = () => {
    alert("Accommodation confirmed! Click Generate Document when ready.");
  };

  // Compute grand total
  let sum = 0;
  let currency = "USD";
  let anyConfigured = false;
  const currencies = new Set();

  for (const stay of stays) {
    const tier = step3.stayStarChoice[stay.id] || "4";
    const sel = step3.selections?.[stay.id]?.[tier];
    if (!sel?.hotelId) continue;
    const hotelList = hotels[tier] || [];
    const hotel = hotelList.find((h) => h.id === sel.hotelId);
    if (!hotel) continue;
    const bd = buildStayBreakdown({
      stay,
      sel,
      hotel,
      state: { step1 },
      groupType,
      dateFrom: step1.dateFrom,
    });
    if (bd.grandTotal > 0) anyConfigured = true;
    currencies.add(bd.currency);
    sum += bd.grandTotal;
    if (currency === "USD") currency = bd.currency;
  }

  const adults = Number(step1.adults || 0);
  const children = Number(step1.children || 0);
  const totalPax = Math.max(1, adults + children);
  const perPax = sum / totalPax;

  return (
    <div className="bg-surface border border-border rounded-xl overflow-hidden mb-4 shadow-sm">
      {/* Header */}
      <div className="bg-primary-light px-4 py-3 border-b border-border font-bold text-primary flex items-center gap-2">
        <span className="w-6 h-6 bg-primary text-white rounded-full flex items-center justify-center text-xs">
          3
        </span>
        Accommodation (per stay)
      </div>

      <div className="p-4">
        {/* Group Type Toggle */}
        <div className="flex gap-5 flex-wrap p-3 bg-bg border border-border rounded-lg mb-4">
          <div>
            <label className="text-xs font-bold text-text-muted uppercase tracking-wide block mb-1.5">
              Group type
            </label>
            <div className="inline-flex border border-border rounded-full overflow-hidden bg-surface">
              <button
                type="button"
                onClick={() => updateStep3({ groupType: "fit" })}
                className={`px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  groupType === "fit"
                    ? "bg-primary text-white"
                    : "text-text-muted hover:bg-gray-100"
                }`}
              >
                FIT
              </button>
              <button
                type="button"
                onClick={() => updateStep3({ groupType: "git" })}
                className={`px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  groupType === "git"
                    ? "bg-primary text-white"
                    : "text-text-muted hover:bg-gray-100"
                }`}
              >
                GIT
              </button>
            </div>
          </div>
        </div>

        {/* Stays List */}
        <div id="staysContainer">
          {stays.length === 0 ? (
            <p className="text-text-muted text-[13px] italic py-2">
              Finish Step 2 to see stays here.
            </p>
          ) : (
            stays.map((stay) => (
              <StayCard
                key={stay.id}
                stay={stay}
                onEdit={() => setEditingStayId(stay.id)}
              />
            ))
          )}
        </div>

        {/* Grand Total */}
        {anyConfigured && (
          <div className="mt-3.5 p-3.5 bg-gradient-to-r from-green-50 to-blue-50 border border-green-200 rounded-lg flex justify-between items-center gap-3 flex-wrap">
            <div className="text-[11.5px] font-extrabold uppercase tracking-wide text-gray-600">
              Accommodation grand total (all stays)
            </div>
            <div className="text-[15px] font-extrabold text-success">
              {formatMoney(sum, currency)} &nbsp;·&nbsp;{" "}
              {formatPerPax(perPax, currency)} &nbsp;·&nbsp; {totalPax} pax
            </div>
          </div>
        )}

        {currencies.size > 1 && (
          <div className="mt-4 p-4 bg-yellow-50 border border-yellow-300 rounded-lg flex justify-between items-center flex-wrap gap-3 text-sm text-yellow-800">
            <div className="text-[11.5px] font-extrabold uppercase tracking-wide">
              Accommodation total
            </div>
            <div>Multiple currencies — see per-stay totals above.</div>
          </div>
        )}

        {/* Confirm Button */}
        {stays.length > 0 && (
          <div className="flex justify-end pt-3 mt-3 border-t border-dashed border-border">
            <button
              onClick={handleConfirm}
              className="bg-success text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-green-600 transition-colors"
            >
              Confirm & Continue ➔
            </button>
          </div>
        )}
      </div>

      {/* Stay Edit Modal */}
      <StayEditModal
        isOpen={editingStayId !== null}
        stayId={editingStayId}
        onClose={() => setEditingStayId(null)}
      />
    </div>
  );
}
