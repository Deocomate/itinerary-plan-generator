import { buildAccommodationIncludeLabel } from "./accommodation-engine";
import {
  hasChildAgeGte,
  parseChildrenAges,
} from "./children-age";
import { MEAL_PLAN_INCLUDES } from "./static/tour-includes-static";

const CHILDREN_AGE_NOTE =
  "Children from 11 years old are considered adults, share bed is only available for below 9 years old child";

const GUIDE_LIKE_VEHICLE_VALUES = new Set(["no", "n", "e"]);

function getActiveCities(briefRows) {
  return new Set((briefRows || []).map((r) => r.templateCity).filter(Boolean));
}

function collectConditions(conditions, type, cities) {
  return (conditions || [])
    .filter((c) => c.type === type)
    .filter(
      (c) => c.location_code === "GLOBAL" || cities.has(c.location_code),
    )
    .sort(
      (a, b) =>
        (a.display_order ?? 0) - (b.display_order ?? 0) || a.id - b.id,
    )
    .map((c) => (c.content || "").trim())
    .filter(Boolean);
}

function getTippingExcludeLine(totalPax) {
  if (totalPax < 10) {
    return "Compulsory Tipping - USD 5/pax/day for FIT booking (group below 10 pax)";
  }
  return "Compulsory Tipping - USD 3/pax/day for GIT booking (group from 10 pax)";
}

function collectExtraList(briefRows, field) {
  const seen = new Set();
  const items = [];
  for (const row of briefRows || []) {
    const list = row[field];
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      const trimmed = (item || "").trim();
      if (trimmed && !seen.has(trimmed)) {
        seen.add(trimmed);
        items.push(trimmed);
      }
    }
  }
  return items;
}

function appendUnique(items, additions) {
  const seen = new Set(items);
  for (const line of additions) {
    if (!seen.has(line)) {
      seen.add(line);
      items.push(line);
    }
  }
  return items;
}

/** GHI CHÚ QUAN TRỌNG (NOTES) */
export function generateNotes(state, briefRows) {
  const notes = [];
  const adults = state.step1?.adults || 0;
  const children = state.step1?.children || 0;
  const totalPax = adults + children;

  notes.push("The rooms have not been blocked yet.");

  if (totalPax < 10) {
    notes.push("Surcharge for Tipping fee (FIT Group below 10 pax) = 5 USD/pax/day");
  } else {
    notes.push("Surcharge for Tipping fee (GIT Group above 10 pax) = 3 USD/pax/day");
  }

  const childAges = parseChildrenAges(state.step1?.childrenAge || "");
  if (hasChildAgeGte(childAges, 9)) {
    notes.push(CHILDREN_AGE_NOTE);
  }

  const allSelections = flattenSelections(state);
  const hasExtraBed = allSelections.some((sel) => {
    const configs = sel?.roomConfigs || [];
    return configs.some((cfg) => (cfg.extraBeds || 0) > 0);
  });

  if (hasExtraBed) {
    notes.push("Maximum 1 Extra Bed/Room");
  }

  return notes;
}

function flattenSelections(state) {
  const out = [];
  const byStay = state?.step3?.selections || {};
  for (const perTier of Object.values(byStay)) {
    if (!perTier) continue;
    for (const sel of Object.values(perTier)) {
      if (sel) out.push(sel);
    }
  }
  return out;
}

function normalizeVehicleKey(value) {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

function isInvalidVehicleType(value) {
  const trimmed = value.trim();
  if (!trimmed) return true;
  const lower = trimmed.toLowerCase();
  if (GUIDE_LIKE_VEHICLE_VALUES.has(lower)) return true;
  if (/^\d+$/.test(trimmed)) return true;
  return false;
}

export function collectUniqueVehicleTypes(briefRows) {
  const seen = new Map();

  for (const row of briefRows || []) {
    const raw = (row.carType || "").trim();
    if (isInvalidVehicleType(raw)) continue;

    const key = normalizeVehicleKey(raw);
    if (!seen.has(key)) {
      seen.set(key, raw);
    }
  }

  return [...seen.values()];
}

/** DỊCH VỤ BAO GỒM (TOUR INCLUDES) */
export function generateIncludes(state, briefRows) {
  const items = [];
  const cities = getActiveCities(briefRows);
  const mealPlan = state.step1?.mealPlan || "MAP";
  const carTypes = collectUniqueVehicleTypes(briefRows);

  if (carTypes.length) {
    items.push(
      `Private air-conditioned vehicles (${carTypes.join(", ")}) for all transfers and tours`,
    );
  } else {
    items.push("Private air-conditioned vehicles for all transfers and tours");
  }

  const guideTypes = [
    ...new Set(
      (briefRows || [])
        .map((r) => (r.guideType || "").trim())
        .filter(Boolean)
        .filter((guide) => guide.toLowerCase() !== "no guide"),
    ),
  ];
  if (guideTypes.length) {
    items.push(
      `Professional guides (${guideTypes.join(", ")}) as indicated per itinerary day`,
    );
  }

  const accommodationLabel = buildAccommodationIncludeLabel(state);
  if (accommodationLabel) {
    items.push(accommodationLabel);
  }

  const mealLine = MEAL_PLAN_INCLUDES[mealPlan];
  if (mealLine) items.push(mealLine);

  appendUnique(items, collectConditions(state.conditions, "INCLUDE", cities));
  appendUnique(items, collectExtraList(briefRows, "extraIncludes"));

  return items;
}

/** DỊCH VỤ LOẠI TRỪ (TOUR EXCLUDES) */
export function generateExcludes(state, briefRows) {
  const cities = getActiveCities(briefRows);
  const adults = state.step1?.adults || 0;
  const children = state.step1?.children || 0;
  const totalPax = adults + children;
  const items = [];

  appendUnique(items, collectConditions(state.conditions, "EXCLUDE", cities));
  appendUnique(items, collectExtraList(briefRows, "extraExcludes"));
  items.push(getTippingExcludeLine(totalPax));

  return items;
}
