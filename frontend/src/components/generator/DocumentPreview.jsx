import { useState } from "react";
import { useTourStore } from "../../store/tourStore";
import { Download, Copy, Loader2, RefreshCw } from "lucide-react";
import { ApiService } from "../../api";
import { buildAccommodationGroups, buildDocxPayload, buildChildrenStatus } from "../../core/docx-payload";
import {
  buildStayBreakdown,
  formatMoney,
  formatPerPax,
  getAccommodationStays,
  getCityLabel,
} from "../../core/accommodation-engine";
import {
  generateIncludes,
  generateExcludes,
  generateNotes,
} from "../../core/notes-engine";
import { getAdultsCount, getChildrenCount, getTotalPax } from "../../core/step1-pax";
import { formatMealsDisplay } from "../../core/brief-parser";

export default function DocumentPreview() {
  const storeState = useTourStore();
  const { step1, step2, step3, hotels } = storeState;
  const refreshPreviewData = useTourStore((state) => state.refreshPreviewData);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [savedDocument, setSavedDocument] = useState(null);

  const handleRefresh = async () => {
    try {
      setIsRefreshing(true);
      const { tourRowsUpdated } = await refreshPreviewData();
      if (tourRowsUpdated > 0) {
        alert(`Đã làm mới preview. ${tourRowsUpdated} ngày được cập nhật theo tour mới nhất.`);
      } else {
        alert("Đã làm mới dữ liệu tour & khách sạn. Không có ngày nào đang gắn tour template.");
      }
    } catch (error) {
      console.error("Error refreshing preview:", error);
      alert("Không thể làm mới preview. Kiểm tra kết nối API.");
    } finally {
      setIsRefreshing(false);
    }
  };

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

  const adults = getAdultsCount(step1);
  const children = getChildrenCount(step1);
  const childrenStatus = buildChildrenStatus(children, step1.childrenAge);
  const paxLine = `${adults} Adult${adults !== 1 ? "s" : ""}${childrenStatus ? ` ${childrenStatus}` : ""}`;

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
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            title="Tải lại tour/khách sạn từ Admin và cập nhật preview"
            className="flex items-center gap-2 border border-border text-text hover:bg-bg px-3 py-1.5 rounded-lg text-[13px] font-medium disabled:opacity-50"
          >
            {isRefreshing ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <RefreshCw size={14} />
            )}
            Refresh
          </button>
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
        <div className="bg-white mx-auto shadow-md rounded p-10 max-w-[800px] min-h-[1000px] font-sans">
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
                    <td className="border border-gray-300 p-2 text-center">
                      {row.meals || "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          <h2 className="text-xl font-bold mb-4 bg-gray-100 p-2">ITINERARY DETAILS</h2>
          <div className="flex flex-col gap-6 text-sm">
            {step2.briefRows.map((row, idx) => (
              <div key={idx}>
                <div className="font-bold text-[15px] mb-1">
                  Day {row.dayNum}: {row.title || "..."}
                  {row.meals ? ` (${row.meals})` : ""}
                </div>
                <div className="italic text-gray-500 mb-2">
                  Meals: {formatMealsDisplay(row.meals) || "None"}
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

          {getAccommodationStays(step3.stays).length > 0 && (
            <>
              <h2 className="text-xl font-bold mb-4 bg-gray-100 p-2 mt-8">ACCOMMODATION</h2>
              <p className="text-sm text-gray-600 mb-4">Group type: {step3.groupType?.toUpperCase()}</p>

              {getAccommodationStays(step3.stays)
                .filter((stay) => {
                  const tier = step3.stayStarChoice[stay.id] || "4";
                  const sel = step3.selections?.[stay.id]?.[tier];
                  return !sel?.hotelId;
                })
                .map((stay) => {
                  const nightsLabel =
                    stay.nights > 0
                      ? `${stay.nights} night${stay.nights !== 1 ? "s" : ""}`
                      : "no overnight";
                  return (
                    <div
                      key={stay.id}
                      className="mb-4 p-3 border border-dashed border-yellow-300 bg-yellow-50 rounded text-sm text-yellow-800"
                    >
                      <strong>{getCityLabel(stay.city)}</strong> — {nightsLabel}
                      <br />
                      <em>Not configured yet</em>
                    </div>
                  );
                })}

              {buildAccommodationGroups(storeState).map((group) => (
                <div key={group.tier_label} className="mb-6">
                  <div className="bg-yellow-100 border border-yellow-300 font-bold text-sm p-2 text-center mb-0">
                    {group.tier_label}
                  </div>
                  <table className="w-full text-sm border-collapse border border-gray-300">
                    <thead>
                      <tr className="bg-gray-50">
                        <th className="border border-gray-300 p-2 text-left">City</th>
                        <th className="border border-gray-300 p-2 text-left">Hotel &amp; Cruise Name</th>
                        <th className="border border-gray-300 p-2 text-left">Type of room</th>
                        <th className="border border-gray-300 p-2 text-left">Surcharge (Adults Only)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.stays.map((row, idx) => (
                        <tr key={idx}>
                          <td className="border border-gray-300 p-2 align-top">
                            {row.city_label}
                            <br />
                            <span className="text-gray-500">({row.nights} nights)</span>
                          </td>
                          <td className="border border-gray-300 p-2 align-top">{row.hotel_name}</td>
                          <td className="border border-gray-300 p-2 align-top">{row.room_type}</td>
                          <td className="border border-gray-300 p-2 align-top whitespace-pre-line text-orange-700">
                            {row.surcharge || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}

              {(() => {
                let sum = 0;
                let currency = "USD";
                let anyConfigured = false;

                for (const stay of getAccommodationStays(step3.stays)) {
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

                const totalPax = getTotalPax(step1);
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

          <h3 className="font-bold text-sm text-gray-700 uppercase mb-2">NOTES</h3>
          <ul className="list-disc ml-5 mb-6 text-sm flex flex-col gap-1">
            {generateNotes(storeState, step2.briefRows).map((note, i) => (
              <li key={i}>{note}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
