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

      loadSampleData: async () => {
        let hotels = get().hotels;
        if (!hotels || !hotels["4"] || !hotels["4"].length) {
          hotels = await ApiService.getHotels();
          set({ hotels: hotels || {} });
        }
        let locations = get().locations;
        if (!locations || !locations.length) {
          locations = await ApiService.getLocations();
          set({ locations: Array.isArray(locations) ? locations : [] });
        }
        let conditions = get().conditions;
        if (!conditions || !conditions.length) {
          conditions = await ApiService.getConditions();
          set({ conditions: Array.isArray(conditions) ? conditions : [] });
        }

        const dateFrom = "2026-10-12";
        const date2 = "2026-10-13";
        const dateTo = "2026-10-14";

        const step1 = {
          title: "Hà Nội - Hạ Long 3N2Đ (Tour Test)",
          dateFrom,
          dateTo,
          adults: 2,
          children: 1,
          childrenAge: "5",
          isIndian: false,
        };

        const briefRows = [
          {
            dayNum: 1,
            date: dateFrom,
            dateLabel: dayLabel(dateFrom, 0),
            title: "Hà Nội Arrival & City Tour",
            meals: "-/L/D",
            carType: "16 Seater",
            guideType: "English Speaking Guide",
            templateCity: "HN",
            templateKey: "Hanoi City Tour",
            templateText:
              "<p><strong>08:00:</strong> Pick up from Noi Bai Airport and transfer to hotel.</p><p>Visit the Temple of Literature, Hoan Kiem Lake, Ngoc Son Temple, and take a walking tour through the 36 ancient streets of Hanoi Old Quarter.</p><p><strong>12:30:</strong> Lunch at local restaurant.</p><p><strong>14:00:</strong> Visit Tran Quoc Pagoda on West Lake and Vietnam Museum of Ethnology.</p><p><strong>18:30:</strong> Dinner at traditional Vietnamese restaurant. Overnight in Hanoi.</p>",
            extraIncludes: [],
            extraExcludes: [],
          },
          {
            dayNum: 2,
            date: date2,
            dateLabel: dayLabel(dateFrom, 1),
            title: "Hà Nội - Hạ Long Bay Overnight Cruise",
            meals: "B/L/D",
            carType: "16 Seater",
            guideType: "English Speaking Guide",
            templateCity: "HL",
            templateKey: "Halong Bay Overnight Cruise",
            templateText:
              "<p><strong>08:00:</strong> Scenic transfer from Hanoi to Halong Bay via highway.</p><p><strong>11:30:</strong> Arrive at Tuan Chau Marina, board cruise and enjoy a welcome drink with safety briefing.</p><p><strong>12:30:</strong> Seafood lunch while cruising past limestone islands and karst formations.</p><p><strong>14:30:</strong> Explore Sung Sot Cave and kayak through Luon Cave.</p><p><strong>17:30:</strong> Sunset party on sundeck and cooking class.</p><p><strong>19:00:</strong> Dinner and evening squid fishing. Overnight on cruise in Halong Bay.</p>",
            extraIncludes: [],
            extraExcludes: [],
          },
          {
            dayNum: 3,
            date: dateTo,
            dateLabel: dayLabel(dateFrom, 2),
            title: "Hạ Long - Hà Nội Departure",
            meals: "B/BR/-",
            carType: "16 Seater",
            guideType: "English Speaking Guide",
            templateCity: "HN",
            templateKey: "Hanoi Departure",
            templateText:
              "<p><strong>06:30:</strong> Tai Chi session on sundeck at sunrise.</p><p><strong>08:00:</strong> Visit Titop Island for swimming and panoramic viewpoint.</p><p><strong>09:30:</strong> Brunch buffet on board while cruising back to harbor.</p><p><strong>11:30:</strong> Disembark and transfer to Noi Bai Airport for departure flight.</p>",
            extraIncludes: [],
            extraExcludes: [],
          },
        ];

        const computedStays = computeStays(briefRows);

        // Find hotels for Stay 1 (Night 1: HN - 3* and 4*)
        const hn3Hotels = (hotels["3"] || []).filter((h) => h.city === "HN");
        const hn4Hotels = (hotels["4"] || []).filter((h) => h.city === "HN");
        const hotelHn3 = hn3Hotels[0] || (hotels["3"] || [])[0];
        const hotelHn4 = hn4Hotels[0] || (hotels["4"] || [])[0];

        // Find hotels for Stay 2 (Night 2: HL - 4* and 5*)
        const hl4Hotels = (hotels["4"] || []).filter((h) => h.city === "HL");
        const hl5Hotels = (hotels["5"] || []).filter((h) => h.city === "HL");
        const hotelHl4 = hl4Hotels[0] || (hotels["4"] || [])[0];
        const hotelHl5 = hl5Hotels[0] || (hotels["5"] || [])[0];

        const makeCfg = (h) => {
          if (!h) return null;
          return {
            hotelId: h.id,
            roomConfigs: [
              {
                id: `line_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
                roomTypeId: h.roomTypes?.[0]?.id || "",
                count: 1,
                extraBeds: 0,
                shareBeds: 0,
                priceOverride: null,
              },
            ],
            hasEarlyCheckin: false,
            hasRoomUpgrade: false,
          };
        };

        const stay1Id = computedStays[0]?.id || "HN_1";
        const stay2Id = computedStays[1]?.id || "HL_2";

        const selections = {
          [stay1Id]: {
            ...(hotelHn3 ? { "3": makeCfg(hotelHn3) } : {}),
            ...(hotelHn4 ? { "4": makeCfg(hotelHn4) } : {}),
          },
          [stay2Id]: {
            ...(hotelHl4 ? { "4": makeCfg(hotelHl4) } : {}),
            ...(hotelHl5 ? { "5": makeCfg(hotelHl5) } : {}),
          },
        };

        const stayStarChoice = {
          [stay1Id]: "4",
          [stay2Id]: "4",
        };

        set({
          step1,
          step2: { briefRows },
          step3: {
            groupType: "fit",
            stays: computedStays,
            stayStarChoice,
            selections,
          },
          draftSavedAt: Date.now(),
        });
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

        // Automatically fetch tour conditions on startup/rehydration
        ApiService.getConditions()
          .then((data) => {
            if (Array.isArray(data) && data.length) {
              useTourStore.setState({ conditions: data });
            }
          })
          .catch(() => {});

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
