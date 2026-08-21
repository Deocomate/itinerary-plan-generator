// frontend/src/components/generator/Step2BriefGrid.jsx
import React, { useEffect, useState } from "react";
import { useTourStore } from "../../store/tourStore";
import { ApiService } from "../../api";
import { Plus, Trash2 } from "lucide-react";
import { detectCityFromTitle, validateMeals } from "../../core/brief-parser";

export default function Step2BriefGrid() {
  const { step2, updateBriefRow, addBriefRow, removeBriefRow, recomputeAccommodationStays } = useTourStore();
  const [tours, setTours] = useState({});

  useEffect(() => {
    ApiService.getTours()
      .then((data) => setTours(data || {}))
      .catch((err) => console.error("Lỗi tải tours:", err));
  }, []);

  const handleConfirm = () => {
    const invalidRows = (step2.briefRows || [])
      .map((row, idx) => ({ idx, meals: row.meals }))
      .filter(({ meals }) => meals?.trim() && !validateMeals(meals).valid);

    if (invalidRows.length > 0) {
      const dayNums = invalidRows
        .map(({ idx }) => step2.briefRows[idx]?.dayNum || idx + 1)
        .join(", ");
      alert(
        `Cảnh báo: Định dạng bữa ăn không hợp lệ ở ngày ${dayNums}.\n` +
          "Dùng B/L/D, B/BR/D, B/L, BR/D, L/D, B/D hoặc B/L/- (dấu - = không có bữa).\n" +
          "Bạn vẫn có thể tiếp tục, nhưng file Word sẽ hiển thị mã gốc.",
      );
    }

    recomputeAccommodationStays();
    alert("Đã chốt lịch trình! Cuộn xuống Step 3 để chọn Khách sạn.");
  };

  const handleGuideChange = (idx, value) => {
    let finalValue = value;
    if (value === "e" || value === "E") finalValue = "English Speaking Guide";
    if (value === "n" || value === "N") finalValue = "No Guide";
    updateBriefRow(idx, "guideType", finalValue);
  };

  const removeAccents = (str) => {
    if (!str) return "";
    return str
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase();
  };

  const handleTitleChange = (idx, value) => {
    const detectedCity = detectCityFromTitle(value);
    const row = step2.briefRows?.[idx] || {};
    if (detectedCity && (!row.templateCity || row.templateCity === detectedCity)) {
      updateBriefRow(idx, { title: value, templateCity: detectedCity });
    } else {
      updateBriefRow(idx, "title", value);
    }
  };

  const handleApplyTour = (idx, city, tour) => {
    updateBriefRow(idx, {
      title: tour.key,
      templateKey: tour.key,
      templateText: tour.text,
      templateCity: city,
      extraIncludes: tour.extraIncludes || [],
      extraExcludes: tour.extraExcludes || [],
    });
  };

  const getSuggestions = (inputText) => {
    if (!inputText) return [];
    const searchStr = removeAccents(inputText.trim());
    if (searchStr.length < 2) return [];
    
    if (!tours || Object.keys(tours).length === 0) return [];
    
    const words = searchStr.split(/\s+/).filter((w) => w.length >= 2);
    let results = [];
    
    Object.entries(tours).forEach(([city, items]) => {
      if (!Array.isArray(items)) return;
      items.forEach((tour) => {
        const rawKey = tour.key || "";
        const normKey = removeAccents(rawKey);
        let score = 0;
        
        if (normKey.includes(searchStr)) score += 50;
        if (normKey === searchStr) score += 100;
        
        const matchWords = words.filter((w) => normKey.includes(w)).length;
        score += matchWords * 2;
        
        if (score > 0) results.push({ city, tmpl: tour, score });
      });
    });
    
    return results.sort((a, b) => b.score - a.score).slice(0, 8);
  };

  if (!step2.briefRows || step2.briefRows.length === 0) {
    return (
      <div className="bg-surface border border-border rounded-xl p-6 text-center text-text-muted italic">
        Vui lòng nhập Ngày đi / Ngày về ở Step 1 và bấm Xác nhận.
      </div>
    );
  }

  return (
    <div className="bg-surface border border-border rounded-xl overflow-hidden mb-4 shadow-sm">
      <div className="bg-primary-light px-4 py-3 border-b border-border font-bold text-primary flex items-center gap-2">
        <span className="w-6 h-6 bg-primary text-white rounded-full flex items-center justify-center text-xs">
          2
        </span>
        Itinerary Brief (Lịch trình tóm tắt)
      </div>
      <div className="p-4">
        <div className="border border-border rounded-lg">
          {/* ĐÃ BỎ min-w-[768px] VÀ overflow-x-auto ĐỂ BẢNG KHÔNG BỊ CUỘN NGANG VÀ TỰ ÉP THEO MÀN HÌNH */}
          {/* THÊM class 'table-fixed' VÀO ĐÂY */}
          <table className="w-full text-[12.5px] border-collapse table-fixed">
            <thead>
              <tr>
                {/* Cập nhật lại width cứng cho các cột */}
                <th className="bg-primary text-white text-center px-2 py-2 w-[50px] border-r border-primary-dark">
                  #
                </th>
                <th className="bg-primary text-white text-left px-2.5 py-2 w-[90px]">
                  Ngày
                </th>
                <th className="bg-primary text-white text-left px-2.5 py-2"> {/* Bỏ min-w, để nó tự chiếm phần còn lại */}
                  Hành trình & Dịch vụ
                </th>
                <th className="bg-primary text-white text-left px-2.5 py-2 w-[120px]"> {/* Ép cứng 120px */}
                  Bữa ăn
                </th>
              </tr>
            </thead>
            <tbody>
              {step2.briefRows.map((row, idx) => {
                const suggestions = getSuggestions(row.title);
                return (
                  <tr
                    key={idx}
                    className="border-t border-border hover:bg-primary-light/20"
                  >
                    {/* Cột Action Thêm/Xóa */}
                    <td className="p-2 align-middle text-center border-r border-border bg-gray-50/50">
                      <div className="flex flex-col gap-1.5 items-center justify-center">
                        <button
                          onClick={() => addBriefRow(idx)}
                          title="Thêm ngày sau ngày này"
                          className="text-gray-500 hover:text-success hover:bg-green-100 p-1.5 rounded-md transition-colors"
                        >
                          <Plus size={15} />
                        </button>
                        <button
                          onClick={() => removeBriefRow(idx)}
                          title="Xóa ngày này"
                          className="text-gray-500 hover:text-danger hover:bg-red-100 p-1.5 rounded-md transition-colors"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>

                    <td className="p-2 align-top text-center w-[80px]">
                      <div className="font-extrabold text-primary text-[13px] mt-1">
                        Day {row.dayNum}
                      </div>
                      <div className="text-text-muted text-[11px] font-mono mt-0.5">
                        {row.date}
                      </div>
                    </td>
                    <td className="p-2 align-top overflow-hidden">
                      {/* Tiêu đề Tour & ĐÃ XÓA NÚT GHÉP TOUR */}
                      <div className="flex gap-1.5 items-start mb-2">
                        <div className="flex-1 relative min-w-0">
                          <textarea
                            value={row.title || ""}
                            onChange={(e) => handleTitleChange(idx, e.target.value)}
                            placeholder="Nhập tên tour để tìm kiếm..."
                            rows={2}
                            className="w-full px-2.5 py-1.5 border border-border rounded outline-none text-[13px] font-medium bg-white focus:border-primary focus:ring-1 focus:ring-primary/20 transition-all resize-none"
                          />
                        </div>
                        {/* ĐÃ XÓA BUTTON + GHÉP TOUR Ở ĐÂY */}
                      </div>

                      {/* Gợi ý Templates */}
                      {suggestions.length > 0 && (
                        <div className="mb-2 p-2 bg-blue-50/50 border border-dashed border-blue-200 rounded-md flex flex-wrap gap-1.5 max-h-[150px] overflow-y-auto">
                          <span className="text-[10px] font-bold text-text-muted uppercase w-full">
                            Suggestions (Nhấn để ghép vào):
                          </span>
                          {suggestions.map((s, i) => {
                            const isSelected = row.templateKey === s.tmpl.key;
                            return (
                              <button
                                key={i}
                                onClick={() => handleApplyTour(idx, s.city, s.tmpl)}
                                className={`rounded-md px-2.5 py-1.5 text-[11px] font-semibold text-left transition-colors w-full sm:w-auto max-w-full whitespace-normal break-words leading-snug ${
                                  isSelected
                                    ? "bg-primary text-white border-2 border-primary shadow-md ring-2 ring-primary/30"
                                    : "bg-white border border-primary text-primary hover:bg-primary hover:text-white"
                                }`}
                                title={`[${s.city}] ${s.tmpl.key}`}
                              >
                                [{s.city}] {s.tmpl.key}
                              </button>
                            );
                          })}
                        </div>
                      )}



                      {/* Loại xe và HDV */}
                      <div className="flex gap-2">
                        <div className="flex-1">
                          <label className="text-[10px] font-bold text-text-muted uppercase mb-1 block">
                            Loại Xe
                          </label>
                          <input
                            value={row.carType || ""}
                            onChange={(e) =>
                              updateBriefRow(idx, "carType", e.target.value)
                            }
                            placeholder="VD: 16-seater"
                            className="w-full px-2 py-1 text-xs border border-border rounded bg-white focus:border-primary outline-none"
                          />
                        </div>
                        <div className="flex-1">
                          <label className="text-[10px] font-bold text-text-muted uppercase mb-1 block">
                            Hướng dẫn viên
                          </label>
                          <input
                            value={row.guideType || ""}
                            onChange={(e) =>
                              handleGuideChange(idx, e.target.value)
                            }
                            placeholder="Gõ 'E' hoặc 'N'"
                            className="w-full px-2 py-1 text-xs border border-border rounded bg-white focus:border-primary outline-none"
                          />
                        </div>
                      </div>
                    </td>
                    <td className="p-2 align-top">
                      {(() => {
                        const mealsValue = row.meals || "";
                        const mealsInvalid =
                          mealsValue.trim() && !validateMeals(mealsValue).valid;
                        return (
                          <>
                            <input
                              value={mealsValue}
                              onChange={(e) =>
                                updateBriefRow(idx, "meals", e.target.value)
                              }
                              placeholder="VD: B/L/D hoặc B/BR/D"
                              className={`w-full px-2 py-1.5 border rounded focus:border-primary outline-none text-center font-mono mt-1 ${
                                mealsInvalid
                                  ? "border-red-400 bg-red-50"
                                  : "border-border bg-white"
                              }`}
                            />
                            {mealsInvalid && (
                              <p className="text-[10px] text-red-600 mt-1 leading-tight">
                                Định dạng không hợp lệ. Dùng B/L/D, B/BR/D, B/L,
                                BR/D hoặc B/L/- (dấu - = không có bữa).
                              </p>
                            )}
                          </>
                        );
                      })()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex justify-end pt-3 mt-3 border-t border-dashed border-border">
          <button
            onClick={handleConfirm}
            className="bg-success text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-green-600 transition-colors"
          >
            Xác nhận & Chuyển Step 3 ➔
          </button>
        </div>
      </div>
    </div>
  );
}