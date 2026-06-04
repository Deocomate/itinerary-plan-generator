import React from "react";
import { useTourStore } from "../../store/tourStore";
import CustomDateInput from "../ui/CustomDateInput";

export default function Step1General() {
  const { step1, updateStep1, generateBriefRows } = useTourStore();

  const handleConfirm = () => {
    generateBriefRows();
    alert("Đã tạo lịch trình thành công! Cuộn xuống Step 2.");
  };

  return (
    <div className="bg-surface border border-border rounded-xl overflow-hidden mb-4">
      <div className="bg-primary-light px-4 py-3 border-b border-border font-bold text-primary flex items-center gap-2">
        <span className="w-6 h-6 bg-primary text-white rounded-full flex items-center justify-center text-xs">
          1
        </span>
        Thông tin chung (General Info)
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
              value={step1.adults}
              onChange={(e) =>
                updateStep1({ adults: parseInt(e.target.value) || 0 })
              }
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
              onChange={(e) =>
                updateStep1({ children: parseInt(e.target.value) || 0 })
              }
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
              placeholder="VD: 3 - 6 tuổi"
              value={step1.childrenAge || ""}
              onChange={(e) => updateStep1({ childrenAge: e.target.value })}
              className="w-full border border-border rounded-lg px-3 py-2 text-sm focus:border-primary outline-none"
            />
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
