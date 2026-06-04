// frontend/src/store/tourStore.js
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { countDays, addDaysISO, dayLabel } from "../core/brief-parser";
import { computeStays } from "../core/accommodation-engine";
import { ApiService } from "../api/index";

const initialStore = {
  step1: {
    title: "",
    dateFrom: "",
    dateTo: "",
    adults: 2,
    children: 0,
    childrenAge: "",
    mealPlan: "MAP",
    isIndian: false,
  },
  step2: { briefRows: [] },
  step3: { groupType: "fit", stayStarChoice: {}, stays: [], selections: {} },
  hotels: {},
  locations: [],
  tours: {}, // Thay thế templates thành tours
};

const recalculateDates = (rows, startDateISO) => {
  return rows.map((r, i) => ({
    ...r,
    dayNum: i + 1,
    date: addDaysISO(startDateISO, i),
    dateLabel: dayLabel(startDateISO, i),
  }));
};

const syncStaysAndSelections = (briefRows, state) => {
  const newStays = computeStays(briefRows);
  const oldStays = state.step3?.stays || [];
  const oldSelections = state.step3?.selections || {};
  const oldStarChoice = state.step3?.stayStarChoice || {};

  const newSelections = {};
  const newStarChoice = {};

  // Bước 1: Sao chép các chặng trùng khớp chính xác ID (Thành phố + Ngày bắt đầu)
  newStays.forEach((ns) => {
    if (oldSelections[ns.id]) {
      newSelections[ns.id] = oldSelections[ns.id];
    }
    if (oldStarChoice[ns.id]) {
      newStarChoice[ns.id] = oldStarChoice[ns.id];
    }
  });

  // Theo dõi các chặng cũ đã được ánh xạ thành công
  const usedOldStayIds = new Set(
    newStays.filter((ns) => oldSelections[ns.id]).map((ns) => ns.id)
  );

  // Bước 2: Ánh xạ thông minh các chặng bị dịch chuyển ngày nhưng cùng Thành phố
  newStays.forEach((ns) => {
    if (!newSelections[ns.id]) {
      const matchedOldStay = oldStays.find(
        (os) => os.city === ns.city && !usedOldStayIds.has(os.id)
      );
      if (matchedOldStay) {
        if (oldSelections[matchedOldStay.id]) {
          newSelections[ns.id] = oldSelections[matchedOldStay.id];
        }
        if (oldStarChoice[matchedOldStay.id]) {
          newStarChoice[ns.id] = oldStarChoice[matchedOldStay.id];
        }
        usedOldStayIds.add(matchedOldStay.id);
      }
    }
  });

  return {
    stays: newStays,
    selections: newSelections,
    stayStarChoice: newStarChoice,
  };
};

export const useTourStore = create(
  persist(
    (set, get) => ({
      ...initialStore,
      updateStep1: (data) =>
        set((state) => ({ step1: { ...state.step1, ...data } })),

      generateBriefRows: () =>
        set((state) => {
          const { dateFrom, dateTo } = state.step1;
          const n = countDays(dateFrom, dateTo);
          if (n <= 0 || !dateFrom) return state;
          const newRows = [];
          const oldRows = state.step2.briefRows || [];
          for (let i = 0; i < n; i++) {
            const dayNum = i + 1;
            const existing = oldRows.find((r) => r.dayNum === dayNum) || {};
            newRows.push({
              dayNum,
              date: addDaysISO(dateFrom, i),
              dateLabel: dayLabel(dateFrom, i),
              title: existing.title || "",
              meals: existing.meals || "",
              carType: existing.carType || "",
              guideType: existing.guideType || "",
              templateCity: existing.templateCity || "",
              templateKey: existing.templateKey || "",
              templateText: existing.templateText || "",
              extraIncludes: existing.extraIncludes || [], // Đảm bảo đồng bộ
              extraExcludes: existing.extraExcludes || [], // Đảm bảo đồng bộ
            });
          }
          const syncedStep3 = syncStaysAndSelections(newRows, state);
          return {
            step2: { ...state.step2, briefRows: newRows },
            step3: { ...state.step3, ...syncedStep3 },
          };
        }),

      updateBriefRow: (index, fieldOrObj, value) =>
        set((state) => {
          const newRows = [...state.step2.briefRows];
          if (typeof fieldOrObj === "object") {
            newRows[index] = { ...newRows[index], ...fieldOrObj };
          } else {
            newRows[index] = { ...newRows[index], [fieldOrObj]: value };
          }
          const syncedStep3 = syncStaysAndSelections(newRows, state);
          return {
            step2: { ...state.step2, briefRows: newRows },
            step3: { ...state.step3, ...syncedStep3 },
          };
        }),

      addBriefRow: (index) =>
        set((state) => {
          const newRows = [...state.step2.briefRows];
          newRows.splice(index + 1, 0, {
            dayNum: 0,
            date: "",
            dateLabel: "",
            title: "",
            meals: "",
            carType: "",
            guideType: "",
            templateCity: "",
            templateKey: "",
            templateText: "",
            extraIncludes: [],
            extraExcludes: [],
          });
          const dateFrom = state.step1.dateFrom;
          const fixedRows = recalculateDates(newRows, dateFrom);
          const newDateTo =
            fixedRows.length > 0 ? fixedRows[fixedRows.length - 1].date : dateFrom;
          const syncedStep3 = syncStaysAndSelections(fixedRows, state);
          return {
            step1: { ...state.step1, dateTo: newDateTo },
            step2: { ...state.step2, briefRows: fixedRows },
            step3: { ...state.step3, ...syncedStep3 },
          };
        }),

      removeBriefRow: (index) =>
        set((state) => {
          const newRows = [...state.step2.briefRows];
          newRows.splice(index, 1);
          const dateFrom = state.step1.dateFrom;
          const fixedRows = recalculateDates(newRows, dateFrom);
          const newDateTo =
            fixedRows.length > 0 ? fixedRows[fixedRows.length - 1].date : dateFrom;
          const syncedStep3 = syncStaysAndSelections(fixedRows, state);
          return {
            step1: { ...state.step1, dateTo: newDateTo },
            step2: { ...state.step2, briefRows: fixedRows },
            step3: { ...state.step3, ...syncedStep3 },
          };
        }),

      recomputeAccommodationStays: () =>
        set((state) => {
          const syncedStep3 = syncStaysAndSelections(state.step2.briefRows, state);
          return { step3: { ...state.step3, ...syncedStep3 } };
        }),

      updateAccommodationSelection: (stayId, tier, selectionData) =>
        set((state) => {
          const newSelections = { ...state.step3.selections };
          if (!newSelections[stayId]) newSelections[stayId] = {};
          newSelections[stayId][tier] = selectionData;
          const newStarChoice = {
            ...state.step3.stayStarChoice,
            [stayId]: tier,
          };
          return {
            step3: {
              ...state.step3,
              selections: newSelections,
              stayStarChoice: newStarChoice,
            },
          };
        }),

      updateStayStarChoice: (stayId, tier) =>
        set((state) => {
          const newStarChoice = { ...state.step3.stayStarChoice, [stayId]: tier };
          return { step3: { ...state.step3, stayStarChoice: newStarChoice } };
        }),

      updateStep3: (data) =>
        set((state) => ({ step3: { ...state.step3, ...data } })),

      setHotels: (data) => set({ hotels: data }),

      fetchLocations: async () => {
        const data = await ApiService.getLocations();
        set({ locations: Array.isArray(data) ? data : [] });
      },

      fetchTours: async () => {
        const data = await ApiService.getTours();
        set({ tours: typeof data === "object" ? data : {} });
      },

      resetTour: () => set(initialStore),
    }),
    { name: "am_wizard_state_react" }
  )
);