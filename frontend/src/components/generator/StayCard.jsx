import React from "react";
import { ExternalLink } from "lucide-react";
import { useTourStore } from "../../store/tourStore";
import {
  buildStayBreakdown,
  findRoomType,
  formatMoney,
  formatPerPax,
  getCityLabel,
} from "../../core/accommodation-engine";

export default function StayCard({ stay, onEdit }) {
  const { step1, step3, hotels, updateStayStarChoice } = useTourStore();

  const tier = step3.stayStarChoice[stay.id] || "4";
  const nightsLabel =
    stay.nights > 0
      ? `${stay.nights} night${stay.nights !== 1 ? "s" : ""}`
      : "no overnight";
  const dayLbl =
    stay.endDay !== stay.startDay
      ? `Day ${stay.startDay}–${stay.endDay}`
      : `Day ${stay.startDay}`;

  const hotelsByTier = (hotels[tier] || []).filter(
    (h) => h.city === stay.city && !(h.flags || []).includes("skip")
  );

  const savedSel = step3.selections?.[stay.id]?.[tier] || null;
  const sel =
    savedSel && hotelsByTier.find((h) => h.id === savedSel.hotelId)
      ? savedSel
      : null;
  const hasEarlyCheckin = Boolean(sel?.hasEarlyCheckin);
  const hasRoomUpgrade = Boolean(sel?.hasRoomUpgrade);

  // Compute breakdown if hotel is selected
  let bd = null;
  let hotel = null;
  if (sel?.hotelId) {
    hotel = hotelsByTier.find((h) => h.id === sel.hotelId) || hotelsByTier[0];
    if (hotel) {
      bd = buildStayBreakdown({
        stay,
        sel,
        hotel,
        state: { step1 },
        groupType: step3.groupType,
        dateFrom: step1.dateFrom,
      });
    }
  }

  // Build a summary of room configs for display
  const roomSummaryLines = (() => {
    if (!sel?.roomConfigs?.length || !hotel) return null;
    return sel.roomConfigs.map((cfg) => {
      const rt = findRoomType(hotel, cfg.roomTypeId);
      const count = Math.max(1, Number(cfg.count || 1));
      const extra = Math.max(0, Number(cfg.extraBeds || 0));
      const share = Math.max(0, Number(cfg.shareBeds || 0));
      let suffix = "";
      if (extra > 0) suffix += ` +${extra} extra`;
      if (share > 0) suffix += ` +${share} share`;
      return `${count} × ${rt?.name || "Unknown"}${suffix}`;
    });
  })();

  const totalRoomsDisplay = bd?.totalRooms ?? 0;

  return (
    <div className="stay-block bg-surface border border-border border-l-4 border-l-primary rounded-lg p-4 mb-3.5">
      {/* Header */}
      <div className="flex items-center gap-3 pb-2.5 mb-2.5 border-b border-border flex-wrap">
        <div className="flex-1 min-w-0 text-[16px] font-extrabold text-text leading-tight">
          {getCityLabel(stay.city)} — {dayLbl}
          <span className="font-medium text-text-muted text-[13px] ml-1.5 bg-primary-light text-primary px-2.5 py-0.5 rounded-full inline-block align-middle">
            {nightsLabel}
          </span>
        </div>

        {/* Star Toggle */}
        <div className="flex shrink-0 gap-1 border border-border rounded-full overflow-hidden bg-surface">
          {["3", "4", "5"].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => updateStayStarChoice(stay.id, s)}
              className={`px-2.5 py-1 text-xs font-semibold text-center transition-colors ${
                s === tier
                  ? "bg-primary text-white"
                  : "text-text-muted hover:bg-gray-100"
              }`}
            >
              {s}★
            </button>
          ))}
        </div>

        {/* Edit Button */}
        <button
          type="button"
          onClick={onEdit}
          className="bg-primary hover:bg-primary-dark text-white px-3 py-1.5 rounded-lg text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors"
        >
          ✏️ Edit
        </button>
      </div>

      {/* Body */}
      <div className="grid grid-cols-1 md:grid-cols-[1.3fr_1fr] gap-3.5 min-w-0">
        {!hotelsByTier.length ? (
          <div className="text-[13px] italic text-text-muted p-3 bg-yellow-50 border border-dashed border-yellow-300 rounded-lg">
            ⚠️ No {tier}★ hotels for {getCityLabel(stay.city)}. Add via Admin
            → Hotels.
          </div>
        ) : !sel?.hotelId ? (
          <div className="text-[13px] italic text-text-muted p-3 bg-yellow-50 border border-dashed border-yellow-300 rounded-lg">
            No hotel selected yet — click <strong>Edit</strong> to pick one.
          </div>
        ) : hotel ? (
          <>
            {/* Hotel Info */}
            <div className="flex flex-col gap-1 min-w-0">
              <div className="text-[15px] font-bold text-text truncate flex items-center gap-2 flex-wrap">
                <span>{hotel.name}</span>
                {hotel.url && (
                  <a
                    href={hotel.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-primary hover:underline font-normal inline-flex items-center gap-1 shrink-0 bg-primary-light/50 px-2 py-0.5 rounded-full"
                    title={hotel.url}
                  >
                    <ExternalLink size={12} /> Link page
                  </a>
                )}
              </div>

              {/* Room configs summary */}
              {roomSummaryLines && roomSummaryLines.length > 0 ? (
                <div className="flex flex-col gap-0.5 mt-0.5">
                  {roomSummaryLines.map((line, idx) => (
                    <div key={idx} className="text-xs text-text-muted flex items-center gap-1">
                      <span className="text-primary font-semibold">▸</span>
                      {line}
                    </div>
                  ))}
                  <div className="text-xs text-text-muted font-semibold mt-0.5">
                    Total: {totalRoomsDisplay} room{totalRoomsDisplay !== 1 ? "s" : ""}
                  </div>
                </div>
              ) : (
                <div className="text-xs text-text-muted italic">No rooms configured</div>
              )}

              {/* Season badge */}
              <div className="flex flex-wrap gap-1 mt-1 items-center">
                {bd?.season === "high" ? (
                  <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide bg-yellow-100 text-yellow-800">
                    High Season
                  </span>
                ) : (
                  <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide bg-green-100 text-green-700">
                    Low Season
                  </span>
                )}
                {hotel.vatIncluded ? (
                  <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-green-100 text-green-700">
                    VAT incl.
                  </span>
                ) : (
                  <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-orange-700">
                    + VAT
                  </span>
                )}
              </div>

              {/* Promo Badge */}
              {bd?.promoName && (
                <div className="text-[11px] mt-1">
                  <span className="inline-block px-2 py-0.5 rounded-full font-bold bg-purple-100 text-purple-700 border border-purple-200">
                    🎁 Promo: {bd.promoName}
                  </span>
                </div>
              )}

              {/* Red Flags */}
              {(hotel.flags || []).includes("redFlag") && (
                <div className="text-[11.5px] text-danger font-semibold mt-1">
                  🚩 Red flag: Hotel
                </div>
              )}

              {hasEarlyCheckin && (
                <div className="text-[11.5px] text-yellow-700 font-semibold mt-1">
                  🌅 Early check-in (static text in Word)
                </div>
              )}
              {hasRoomUpgrade && (
                <div className="text-[11.5px] text-yellow-700 font-semibold mt-1">
                  ⬆ Room upgrade (static text in Word)
                </div>
              )}
            </div>

            {/* Pricing Summary */}
            {bd && (
              <div className="bg-bg border border-border rounded-lg p-2.5 flex flex-col gap-1">
                {/* Per Pax Price */}
                <div className="flex items-baseline justify-between pt-1">
                  <span className="text-[11px] font-bold text-text-muted uppercase tracking-wide">
                    Per pax
                  </span>
                  <span className="text-[16px] font-extrabold text-success">
                    {formatPerPax(bd.perPax, bd.currency)}
                  </span>
                </div>
                <div className="text-[11px] text-text-muted">
                  Total {formatMoney(bd.grandTotal, bd.currency)} ·{" "}
                  {bd.totalPax} pax · {bd.nights} night
                  {bd.nights !== 1 ? "s" : ""}
                </div>
              </div>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}
