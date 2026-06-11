import { RotateCcw, Save } from "lucide-react";
import { useTourStore } from "../../store/tourStore";

function formatSavedAt(timestamp) {
  if (!timestamp) return null;
  return new Date(timestamp).toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function WizardDraftBar() {
  const draftSavedAt = useTourStore((state) => state.draftSavedAt);
  const resetTour = useTourStore((state) => state.resetTour);

  const handleReset = () => {
    const confirmed = window.confirm(
      "Xóa toàn bộ dữ liệu đang nhập (tên tour, lịch trình, khách sạn)? Hành động này không thể hoàn tác.",
    );
    if (!confirmed) return;
    resetTour();
  };

  const savedLabel = formatSavedAt(draftSavedAt);

  return (
    <div className="flex items-center justify-between gap-3 px-6 py-2.5 bg-surface border-b border-border shrink-0">
      <div className="flex items-center gap-2 text-[12px] text-text-muted min-w-0">
        <Save size={14} className="shrink-0 text-success" />
        <span className="truncate">
          {savedLabel
            ? `Nháp đã lưu tự động lúc ${savedLabel}`
            : "Nháp sẽ được lưu tự động khi bạn nhập liệu"}
        </span>
      </div>
      <button
        type="button"
        onClick={handleReset}
        className="flex items-center gap-1.5 border border-danger text-danger hover:bg-red-50 px-3 py-1.5 rounded-lg text-[12px] font-medium shrink-0"
      >
        <RotateCcw size={13} />
        Reset form
      </button>
    </div>
  );
}
