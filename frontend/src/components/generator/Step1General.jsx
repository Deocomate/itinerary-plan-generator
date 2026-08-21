import React, { useState } from "react";
import { Sparkles } from "lucide-react";
import { useTourStore } from "../../store/tourStore";
import CustomDateInput from "../ui/CustomDateInput";
import { parseChildrenAges } from "../../core/children-age";
import { getAdultsCount } from "../../core/step1-pax";

export default function Step1General() {
  const { step1, updateStep1, generateBriefRows, loadSampleData } = useTourStore();
  const [ageHint, setAgeHint] = useState("");

  const handleConfirm = () => {
    generateBriefRows();
    alert("Đã tạo lịch trình thành công! Cuộn xuống Step 2.");
  };

  return (
    <div className="bg-surface border border-border rounded-xl overflow-hidden mb-4">
      <div className="bg-primary-light px-4 py-3 border-b border-border font-bold text-primary flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 bg-primary text-white rounded-full flex items-center justify-center text-xs">
            1
          </span>
          Thông tin chung (General Info)
        </div>
        <button
          type="button"
          onClick={loadSampleData}
          title="Tự động điền dữ liệu tour mẫu 3N2Đ và khách sạn để test nhanh"
          className="flex items-center gap-1.5 bg-white hover:bg-primary hover:text-white border border-primary/30 text-primary px-3 py-1 rounded-lg text-xs font-bold shadow-2xs transition-all cursor-pointer"
        >
          <Sparkles size={13} />
          Điền thông tin test (3N2Đ)
        </button>
      </div>

      <div className="p-4 flex flex-col gap-4">
        <div>
          <label className="text-xs font-bold text-text-muted uppercase">
            Tên tour
          </label>
          <input
            value={step1.title}
            onChange={(e) => updateStep1({ title: e.target.value })}
            className="w-full border border-border rounded-lg px-3 py-2 text-sm focus:border-primary outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-bold text-text-muted uppercase mb-1 block">
              Ngày đi (DD/MM/YYYY)
            </label>
            <CustomDateInput
              value={step1.dateFrom}
              onChange={(newDate) => updateStep1({ dateFrom: newDate })}
            />
          </div>
          <div>
            <label className="text-xs font-bold text-text-muted uppercase mb-1 block">
              Ngày về (DD/MM/YYYY)
            </label>
            <CustomDateInput
              value={step1.dateTo}
              onChange={(newDate) => updateStep1({ dateTo: newDate })}
            />
          </div>
        </div>

        {/* Sửa grid-cols-2 thành grid-cols-3 */}
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-bold text-text-muted uppercase">
              Người lớn
            </label>
            <input
              type="number"
              min="1"
              value={getAdultsCount(step1)}
              onChange={(e) => {
                const next = parseInt(e.target.value, 10);
                updateStep1({
                  adults: Number.isFinite(next) && next >= 1 ? next : 1,
                });
              }}
              className="w-full border border-border rounded-lg px-3 py-2 text-sm focus:border-primary outline-none"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-text-muted uppercase">
              Trẻ em
            </label>
            <input
              type="number"
              min="0"
              value={step1.children}
              onChange={(e) => {
                const children = parseInt(e.target.value) || 0;
                updateStep1({
                  children,
                  childrenAge: children === 0 ? "" : step1.childrenAge,
                });
              }}
              className="w-full border border-border rounded-lg px-3 py-2 text-sm focus:border-primary outline-none"
            />
          </div>
          {/* THÊM MỚI KHỐI NÀY */}
          <div>
            <label className="text-xs font-bold text-text-muted uppercase">
              Tuổi trẻ em
            </label>
            <input
              type="text"
              placeholder="VD: 8, 11, 5"
              value={step1.childrenAge || ""}
              onChange={(e) => {
                updateStep1({ childrenAge: e.target.value });
                setAgeHint("");
              }}
              onBlur={() => {
                if (!step1.children) {
                  setAgeHint("");
                  return;
                }
                const ages = parseChildrenAges(step1.childrenAge || "");
                if (ages.length !== step1.children) {
                  setAgeHint(
                    `Nhập ${step1.children} tuổi, phân tách bằng dấu phẩy (VD: 8, 11, 5)`,
                  );
                } else {
                  setAgeHint("");
                }
              }}
              disabled={!step1.children}
              className="w-full border border-border rounded-lg px-3 py-2 text-sm focus:border-primary outline-none disabled:bg-gray-50"
            />
            {ageHint && (
              <p className="text-xs text-amber-600 mt-1">{ageHint}</p>
            )}
            {step1.children > 0 && !ageHint && (
              <p className="text-xs text-text-muted mt-1">
                Mỗi tuổi một số, phân tách bằng dấu phẩy
              </p>
            )}
          </div>
        </div>

        <div className="flex justify-end pt-3 border-t border-dashed border-border mt-2">
          <button
            onClick={handleConfirm}
            className="bg-success text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-green-600"
          >
            Xác nhận & Chuyển Step 2 ➔
          </button>
        </div>
      </div>
    </div>
  );
}
