import { useState } from "react";
import { useTourStore } from "../../store/tourStore";
import { Download, Copy, Loader2 } from "lucide-react";
import { ApiService } from "../../api";
import { buildDocxPayload } from "../../core/docx-payload";
import {
  buildStayBreakdown,
  findRoomType,
  formatMoney,
  formatPerPax,
  getCityLabel,
  normalizeStaySelection,
} from "../../core/accommodation-engine";
import {
  generateIncludes,
  generateExcludes,
  generateNotes,
  generateImportantNotes,
  generateCancellationTerms,
} from "../../core/notes-engine";

export default function DocumentPreview() {
  const storeState = useTourStore();
  const { step1, step2, step3, hotels } = storeState;
  const [isDownloading, setIsDownloading] = useState(false);
  const [savedDocument, setSavedDocument] = useState(null);

  const handleDownload = async () => {
    try {
      setIsDownloading(true);
      const result = await ApiService.generateDocumentToDownloads(buildDocxPayload(storeState));
      setSavedDocument(result);
      alert(`Document saved to Downloads:\n${result.file_path}`);
    } catch (error) {
      console.error("Error saving document:", error);
      const message = error?.response?.data?.detail || "Có lỗi xảy ra khi tạo hoặc lưu file Document!";
      alert(message);
    } finally {
      setIsDownloading(false);
    }
  };

  const paxLine = `${step1.adults} Adults ${step1.children > 0 ? `, ${step1.children} Children` : ""}`;

  return (
    <div className="flex flex-col h-full bg-white border-l border-border shadow-sm">
      <div className="flex items-center justify-between p-3 px-5 border-b border-border bg-surface shrink-0">
        <div className="min-w-0">
          <span className="font-bold text-sm">📄 Document Preview (Auto-sync)</span>
          {savedDocument && (
            <div className="mt-1 truncate text-[12px] text-success" title={savedDocument.file_path}>
              Saved to Downloads: {savedDocument.file_name}
            </div>
          )}
        </div>
        <div className="flex gap-2">
          <button className="flex items-center gap-2 border border-border text-text hover:bg-bg px-3 py-1.5 rounded-lg text-[13px] font-medium">
            <Copy size={14} /> Copy All
          </button>
          <button
            onClick={handleDownload}
            disabled={isDownloading}
            className="flex items-center gap-2 bg-primary text-white px-3 py-1.5 rounded-lg text-[13px] font-semibold hover:bg-primary-dark disabled:opacity-50"
          >
            {isDownloading ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
            Download .docx
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-8 bg-gray-100">
        <div className="bg-white mx-auto shadow-md rounded p-10 max-w-[800px] min-h-[1000px] font-serif">
          <h1 className="text-3xl font-bold text-center text-primary mb-2">
            {step1.title || "Tour Itinerary"}
          </h1>

          <div className="text-center text-gray-600 mb-8 pb-4 border-b">
            <div>{step1.dateFrom} → {step1.dateTo}</div>
            <div className="font-semibold">{paxLine}</div>
            {step1.isIndian && <div className="text-orange-600 font-bold mt-1">INDIAN GROUP</div>}
          </div>

          <h2 className="text-xl font-bold mb-4 bg-gray-100 p-2">ITINERARY BRIEF</h2>
          <table className="w-full text-sm border-collapse border border-gray-300 mb-8">
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-gray-300 p-2 text-left">Date</th>
                <th className="border border-gray-300 p-2 text-left">Itinerary</th>
                <th className="border border-gray-300 p-2 text-center">Meals</th>
              </tr>
            </thead>
            <tbody>
              {step2.briefRows.length === 0 ? (
                <tr>
                  <td colSpan="3" className="p-4 text-center italic text-gray-400">
                    Waiting for data...
                  </td>
                </tr>
              ) : (
                step2.briefRows.map((row, idx) => (
                  <tr key={idx}>
                    <td className="border border-gray-300 p-2 whitespace-nowrap">Day {row.dayNum}</td>
                    <td className="border border-gray-300 p-2 font-semibold text-primary">{row.title}</td>
                    <td className="border border-gray-300 p-2 text-center">{row.meals}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          <h2 className="text-xl font-bold mb-4 bg-gray-100 p-2">ITINERARY DETAILS</h2>
          <div className="flex flex-col gap-6 text-sm">
            {step2.briefRows.map((row, idx) => (
              <div key={idx}>
                <div className="font-bold text-[15px] mb-1">Day {row.dayNum}: {row.title || "..."}</div>
                <div className="italic text-gray-500 mb-2">
                  Meals: {row.meals || "None"}
                  {row.carType && ` | Transport: ${row.carType}`}
                  {row.guideType && ` | Guide: ${row.guideType}`}
                </div>
                {row.templateText ? (
                  <div
                    className="tiptap whitespace-pre-wrap text-gray-700 leading-relaxed"
                    dangerouslySetInnerHTML={{ __html: row.templateText }}
                  />
                ) : (
                  <div className="whitespace-pre-wrap text-gray-700 leading-relaxed italic text-gray-400">
                    [No template selected for this day]
                  </div>
                )}
              </div>
            ))}
          </div>

          {step3.stays?.length > 0 && (
            <>
              <h2 className="text-xl font-bold mb-4 bg-gray-100 p-2 mt-8">ACCOMMODATION</h2>
              <p className="text-sm text-gray-600 mb-4">Group type: {step3.groupType?.toUpperCase()}</p>

              {step3.stays.map((stay) => {
                const tier = step3.stayStarChoice[stay.id] || "4";
                const sel = step3.selections?.[stay.id]?.[tier];
                const hotelList = (hotels[tier] || []).filter((h) => h.city === stay.city && !(h.flags || []).includes("skip"));
                const hotel = sel?.hotelId ? hotelList.find((h) => h.id === sel.hotelId) : null;

                const nightsLabel = stay.nights > 0 ? `${stay.nights} night${stay.nights !== 1 ? "s" : ""}` : "no overnight";

                if (!hotel || !sel) {
                  return (
                    <div key={stay.id} className="mb-4 p-3 border border-dashed border-yellow-300 bg-yellow-50 rounded text-sm text-yellow-800">
                      <strong>{getCityLabel(stay.city)}</strong> — {nightsLabel}
                      <br />
                      <em>Not configured yet</em>
                    </div>
                  );
                }

                const normalized = normalizeStaySelection(sel);
                const bd = buildStayBreakdown({
                  stay,
                  sel: normalized,
                  hotel,
                  state: { step1 },
                  groupType: step3.groupType,
                  dateFrom: step1.dateFrom,
                });
                const hasEarlyCheckin = Boolean(sel.hasEarlyCheckin ?? sel.earlyCheckinDay);

                return (
                  <div key={stay.id} className="mb-4 pb-4 border-b border-gray-200">
                    <div className="font-bold text-base mb-1">
                      {getCityLabel(stay.city)} — {nightsLabel}
                    </div>
                    <div className="text-sm text-gray-700 ml-4">
                      <div><strong>Hotel:</strong> {hotel.name} ({hotel.starRating}★)</div>

                      {/* Rooms Allocation */}
                      <div className="mt-1">
                        <strong>Rooms Allocation:</strong>
                        <ul className="list-disc ml-5 mt-0.5">
                          {(normalized.roomConfigs || []).map((cfg, cfgIdx) => {
                            const rt = findRoomType(hotel, cfg.roomTypeId);
                            const count = Math.max(1, Number(cfg.count || 1));
                            const extra = Math.max(0, Number(cfg.extraBeds || 0));
                            const share = Math.max(0, Number(cfg.shareBeds || 0));
                            return (
                              <li key={cfgIdx}>
                                {count} × {rt?.name || "Unknown"}
                                {extra > 0 && ` (${extra} extra bed${extra !== 1 ? "s" : ""})`}
                                {share > 0 && ` (${share} share bed${share !== 1 ? "s" : ""})`}
                              </li>
                            );
                          })}
                        </ul>
                        <div className="mt-0.5">
                          <strong>Total Rooms:</strong> {bd.totalRooms}
                          {bd.focRooms > 0 && ` (${bd.focRooms} FOC)`}
                        </div>
                      </div>

                      {hasEarlyCheckin && bd.eciTotal > 0 && (
                        <div className="mt-1">
                          <strong className="text-orange-600">Separate Early Check-in required:</strong>{" "}
                          {formatMoney(bd.eciTotal, bd.currency)} total
                        </div>
                      )}
                      <div className="mt-1 font-semibold text-green-700">
                        {formatPerPax(bd.perPax, bd.currency)} / pax · {formatMoney(bd.grandTotal, bd.currency)} total
                      </div>
                    </div>
                  </div>
                );
              })}

              {(() => {
                let sum = 0;
                let currency = "USD";
                let anyConfigured = false;

                for (const stay of step3.stays) {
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
                    groupType: step3.groupType,
                    dateFrom: step1.dateFrom,
                  });

                  if (bd.grandTotal > 0) anyConfigured = true;
                  sum += bd.grandTotal;
                  currency = bd.currency;
                }

                if (!anyConfigured) return null;

                const totalPax = Math.max(1, Number(step1.adults || 0) + Number(step1.children || 0));
                const perPax = sum / totalPax;

                return (
                  <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded text-sm">
                    <div className="font-bold text-green-800">Grand Total (All Stays)</div>
                    <div className="text-green-700 font-semibold">
                      {formatMoney(sum, currency)} · {formatPerPax(perPax, currency)} · {totalPax} pax
                    </div>
                  </div>
                );
              })()}
            </>
          )}

          {/* --- Includes / Excludes / Notes --- */}
          <h2 className="text-xl font-bold mb-4 bg-gray-100 p-2 mt-8">RATE & CONDITIONS</h2>
          
          <h3 className="font-bold text-sm text-green-700 uppercase mb-2">TOUR INCLUDES</h3>
          <ul className="list-disc ml-5 mb-6 text-sm flex flex-col gap-1">
            {generateIncludes(storeState, step2.briefRows).map((inc, i) => (
              <li key={i}>{inc}</li>
            ))}
          </ul>

          <h3 className="font-bold text-sm text-red-600 uppercase mb-2">TOUR EXCLUDES</h3>
          <ul className="list-disc ml-5 mb-6 text-sm flex flex-col gap-1">
            {generateExcludes(storeState, step2.briefRows).map((exc, i) => (
              <li key={i}>{exc}</li>
            ))}
          </ul>

          <h3 className="font-bold text-sm text-gray-700 uppercase mb-2">IMPORTANT NOTES</h3>
          <ul className="list-disc ml-5 mb-6 text-sm flex flex-col gap-1 col-span-full">
            {generateNotes(storeState, step2.briefRows).map((note, i) => (
              <li key={i}>{note}</li>
            ))}
            {generateImportantNotes().map((note, i) => (
              <li key={i}>{note}</li>
            ))}
          </ul>

          <h3 className="font-bold text-sm text-gray-700 uppercase mb-2">CANCELLATION POLICY</h3>
          <ul className="list-disc ml-5 text-sm flex flex-col gap-1">
            {generateCancellationTerms(storeState).map((term, i) => (
              <li key={i}>{term}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
