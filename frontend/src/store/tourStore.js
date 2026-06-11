// frontend/src/store/tourStore.js
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { countDays, addDaysISO, dayLabel } from "../core/brief-parser";
import { computeStays } from "../core/accommodation-engine";
import { normalizeStep1 } from "../core/step1-pax";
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
  tours: {},
  conditions: [],
  draftSavedAt: null,
};

const cloneInitialStore = () => structuredClone(initialStore);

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

  newStays.forEach((ns) => {
    if (oldSelections[ns.id]) {
      newSelections[ns.id] = oldSelections[ns.id];
    }
    if (oldStarChoice[ns.id]) {
      newStarChoice[ns.id] = oldStarChoice[ns.id];
    }
  });

  const usedOldStayIds = new Set(
    newStays.filter((ns) => oldSelections[ns.id]).map((ns) => ns.id),
  );

  newStays.forEach((ns) => {
    if (!newSelections[ns.id]) {
      const matchedOldStay = oldStays.find(
        (os) => os.city === ns.city && !usedOldStayIds.has(os.id),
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

function applyTourUpdatesToRows(briefRows, tours) {
  let tourRowsUpdated = 0;

  const updatedRows = (briefRows || []).map((row) => {
    if (!row.templateKey || !row.templateCity) return row;

    const cityTours = tours[row.templateCity];
    if (!Array.isArray(cityTours)) return row;

    const tour = cityTours.find((item) => item.key === row.templateKey);
    if (!tour) return row;

    tourRowsUpdated += 1;
    return {
      ...row,
      title: tour.key,
      templateText: tour.text,
      extraIncludes: tour.extraIncludes || [],
      extraExcludes: tour.extraExcludes || [],
    };
  });

  return { updatedRows, tourRowsUpdated };
}

export const useTourStore = create(
  persist(
    (set, get) => ({
      ...cloneInitialStore(),
      updateStep1: (data) =>
        set((state) => ({
          step1: normalizeStep1({ ...state.step1, ...data }),
        })),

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
              extraIncludes: existing.extraIncludes || [],
              extraExcludes: existing.extraExcludes || [],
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

      fetchConditions: async () => {
        const data = await ApiService.getConditions();
        set({ conditions: Array.isArray(data) ? data : [] });
      },

      refreshPreviewData: async () => {
        const [tours, hotels, conditions] = await Promise.all([
          ApiService.getTours(),
          ApiService.getHotels(),
          ApiService.getConditions(),
        ]);
        const state = get();
        const { updatedRows, tourRowsUpdated } = applyTourUpdatesToRows(
          state.step2.briefRows,
          tours || {},
        );
        const syncedStep3 = syncStaysAndSelections(updatedRows, state);

        set({
          tours: tours || {},
          hotels: hotels || {},
          conditions: Array.isArray(conditions) ? conditions : [],
          step2: { ...state.step2, briefRows: updatedRows },
          step3: { ...state.step3, ...syncedStep3 },
        });

        return { tourRowsUpdated };
      },

      resetTour: () => {
        set(cloneInitialStore());
        ApiService.deleteDraft().catch(() => {});
      },
    }),
    {
      name: "am_wizard_state_react",
      partialize: (state) => ({
        step1: state.step1,
        step2: state.step2,
        step3: state.step3,
        draftSavedAt: state.draftSavedAt,
      }),
      merge: (persistedState, currentState) => ({
        ...currentState,
        ...persistedState,
        step1: normalizeStep1({
          ...currentState.step1,
          ...persistedState?.step1,
        }),
        step2: { ...currentState.step2, ...persistedState?.step2 },
        step3: { ...currentState.step3, ...persistedState?.step3 },
      }),
      onRehydrateStorage: () => async (state) => {
        if (!state) return;

        useTourStore.setState({
          step1: normalizeStep1(state.step1),
        });

        try {
          const serverDraft = await ApiService.getDraft();
          const serverTime = serverDraft?.savedAt
            ? new Date(serverDraft.savedAt).getTime()
            : 0;
          const localTime = state.draftSavedAt || 0;
          const hasLocalData =
            Boolean(state.step1?.title) || (state.step2?.briefRows?.length || 0) > 0;

          if (serverDraft?.step1 && serverTime >= localTime) {
            useTourStore.setState({
              step1: normalizeStep1(serverDraft.step1),
              step2: serverDraft.step2,
              step3: serverDraft.step3,
              draftSavedAt: serverTime || Date.now(),
            });
            return;
          }

          if (hasLocalData && localTime >= serverTime) {
            const savedAt = new Date().toISOString();
            const normalizedStep1 = normalizeStep1(state.step1);
            await ApiService.saveDraft({
              step1: normalizedStep1,
              step2: state.step2,
              step3: state.step3,
              savedAt,
            });
            useTourStore.setState({
              step1: normalizedStep1,
              draftSavedAt: new Date(savedAt).getTime(),
            });
          }
        } catch (error) {
          console.warn("Could not sync draft with server:", error);
        }
      },
    },
  ),
);

let draftSaveTimer = null;

useTourStore.subscribe((state, prevState) => {
  if (!useTourStore.persist.hasHydrated()) return;

  const wizardChanged =
    state.step1 !== prevState.step1 ||
    state.step2 !== prevState.step2 ||
    state.step3 !== prevState.step3;

  if (!wizardChanged) return;

  clearTimeout(draftSaveTimer);
  draftSaveTimer = setTimeout(() => {
    const savedAt = new Date().toISOString();
    ApiService.saveDraft({
      step1: state.step1,
      step2: state.step2,
      step3: state.step3,
      savedAt,
    })
      .then(() => {
        useTourStore.setState({ draftSavedAt: new Date(savedAt).getTime() });
      })
      .catch(() => {});
  }, 800);
});
