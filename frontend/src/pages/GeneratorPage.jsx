// frontend/src/pages/GeneratorPage.jsx
import React, { useEffect } from "react";
import { useTourStore } from "../store/tourStore";
import { ApiService } from "../api";
import Step1General from "../components/generator/Step1General";
import Step2BriefGrid from "../components/generator/Step2BriefGrid";
import Step3Accommodation from "../components/generator/Step3Accommodation";
import DocumentPreview from "../components/generator/DocumentPreview";
import WizardDraftBar from "../components/generator/WizardDraftBar";

export default function GeneratorPage() {
  const { setHotels, fetchConditions } = useTourStore();

  useEffect(() => {
    ApiService.getHotels().then((data) => setHotels(data));
    fetchConditions();
  }, [setHotels, fetchConditions]);
  return (
    // Dùng flex thay vì grid để kiểm soát chiều cao tuyệt đối chính xác hơn
    <div className="flex h-full w-full overflow-hidden">

      {/* CỘT TRÁI: WIZARD */}
      <div className="w-1/2 flex flex-col bg-bg border-r border-border h-full relative">
        <WizardDraftBar />
        <div className="flex-1 overflow-y-auto">
          {/* Tách riêng thẻ này để chứa padding, không đặt padding chung với overflow */}
          <div className="p-6 flex flex-col gap-4 pb-20">
            <Step1General />
            <Step2BriefGrid />

            {/* Step 3 (Accommodation) */}
            <Step3Accommodation />
          </div>
        </div>
      </div>

      {/* CỘT PHẢI: PREVIEW */}
      <div className="w-1/2 h-full">
        <DocumentPreview />
      </div>

    </div>
  );
}