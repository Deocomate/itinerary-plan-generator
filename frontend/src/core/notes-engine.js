import { buildAccommodationIncludeLabel } from "./accommodation-engine";
import { detectCityFromTitle } from "./brief-parser";
import {
  hasChildAgeGte,
  parseChildrenAges,
} from "./children-age";

const CHILDREN_AGE_NOTE =
  "Children from 11 years old are considered adults, share bed is only available for below 9 years old child";

const GUIDE_LIKE_VEHICLE_VALUES = new Set(["no", "n", "e"]);

export const DEFAULT_CONDITIONS = [
  { type: "INCLUDE", location_code: "GLOBAL", content: "Meals as mentioned (B = Breakfast, L = Lunch, D = Dinner, BR = Brunch)", display_order: 10 },
  { type: "INCLUDE", location_code: "GLOBAL", content: "English speaking guide as mentioned (for other languages supplements apply)", display_order: 20 },
  { type: "INCLUDE", location_code: "GLOBAL", content: "Water during the itinerary (1-2 bottles/pax/day)", display_order: 30 },
  { type: "INCLUDE", location_code: "HN", content: "Hanoi tour with entrance tickets for mentioned visits", display_order: 100 },
  { type: "INCLUDE", location_code: "NB", content: "Ninh Binh tour with entrance tickets for mentioned visits", display_order: 110 },
  { type: "INCLUDE", location_code: "SP", content: "Sapa tour with entrance tickets for mentioned visits", display_order: 120 },
  { type: "INCLUDE", location_code: "SP", content: "Fansipan Cable Car Ticket with Buffet Ticket", display_order: 130 },
  { type: "INCLUDE", location_code: "HL", content: "Halong Bay Day Cruise Package with Lunch / 2D1N Halong Bay Overnight Cruise Package (all meals, kayaking, activities on board)", display_order: 140 },
  { type: "INCLUDE", location_code: "DN", content: "Danang and Hoi An tour with entrance tickets for mentioned visits", display_order: 150 },
  { type: "INCLUDE", location_code: "DN", content: "Bana Hills Cable Car Ticket with Buffet Ticket", display_order: 160 },
  { type: "INCLUDE", location_code: "HC", content: "Ho Chi Minh City tour with entrance tickets for mentioned visits", display_order: 170 },
  { type: "INCLUDE", location_code: "HC", content: "Mekong Land Tour Private", display_order: 180 },
  { type: "INCLUDE", location_code: "PQ", content: "Phu Quoc tour with entrance tickets for mentioned visits", display_order: 190 },
  { type: "EXCLUDE", location_code: "GLOBAL", content: "Drinks or meals not at above mentioned", display_order: 10 },
  { type: "EXCLUDE", location_code: "GLOBAL", content: "Personal expenses and other services than mentioned", display_order: 20 },
  { type: "EXCLUDE", location_code: "GLOBAL", content: "Flight ticket, visa & stamping fee", display_order: 30 },
  { type: "EXCLUDE", location_code: "GLOBAL", content: "Laundry, telephone calls and expenditure of a personal nature", display_order: 40 },
  { type: "EXCLUDE", location_code: "GLOBAL", content: "Travel insurance", display_order: 50 },
  { type: "EXCLUDE", location_code: "GLOBAL", content: "Supplement of room rate", display_order: 60 },
  { type: "EXCLUDE", location_code: "GLOBAL", content: "Surcharge for Early check-in and Late check-out (Standard check in time is 14:00, Standard check out time is 12:00)", display_order: 70 },
  { type: "EXCLUDE", location_code: "HA", content: "Workshop and Boat Ticket in Hoi An", display_order: 100 },
];

export function normalizeCityCode(code) {
  if (!code) return "";
  const raw = String(code).trim().toUpperCase();
  if (raw === "HN" || raw === "HANOI" || raw === "HA NOI" || raw === "HÀ NỘI") return "HN";
  if (raw === "NB" || raw === "NINH BINH" || raw === "NINH BÌNH") return "NB";
  if (raw === "SP" || raw === "SAPA" || raw === "SA PA") return "SP";
  if (raw === "HL" || raw === "HALONG" || raw === "HA LONG" || raw === "HẠ LONG") return "HL";
  if (raw === "DN" || raw === "DANANG" || raw === "DA NANG" || raw === "ĐÀ NẴNG") return "DN";
  if (raw === "HA" || raw === "HOIAN" || raw === "HOI AN" || raw === "HỘI AN") return "HA";
  if (raw === "HC" || raw === "HOCHIMINH" || raw === "HO CHI MINH" || raw === "HỒ CHÍ MINH" || raw === "HCMC" || raw === "SAIGON" || raw === "SÀI GÒN") return "HC";
  if (raw === "PQ" || raw === "PHUQUOC" || raw === "PHU QUOC" || raw === "PHÚ QUỐC") return "PQ";
  return raw;
}

export function getActiveCities(state, briefRows) {
  const cities = new Set();
  const rows = Array.isArray(briefRows) && briefRows.length > 0
    ? briefRows
    : (state?.step2?.briefRows || []);

  for (const r of rows) {
    if (r.templateCity) {
      const code = normalizeCityCode(r.templateCity);
      if (code) cities.add(code);
    }
    if (r.city) {
      const code = normalizeCityCode(r.city);
      if (code) cities.add(code);
    }
    if (r.locationCode) {
      const code = normalizeCityCode(r.locationCode);
      if (code) cities.add(code);
    }

    const detectedTitle = detectCityFromTitle(r.title);
    if (detectedTitle) cities.add(normalizeCityCode(detectedTitle));

    const detectedKey = detectCityFromTitle(r.templateKey);
    if (detectedKey) cities.add(normalizeCityCode(detectedKey));

    const text = `${r.title || ""} ${r.templateKey || ""} ${r.templateText || ""}`.toLowerCase();
    if (/hanoi|hà nội|ha noi|noi bai|nội bài/.test(text)) cities.add("HN");
    if (/ninh binh|ninh bình|hoa lu|hoa lư|tam coc|tam cốc|trang an|tràng an|hang mua|hang múa/.test(text)) cities.add("NB");
    if (/sapa|sa pa|fansipan|phan xi păng|cat cat|cát cát|moana|lao chai|tavan|tả van/.test(text)) cities.add("SP");
    if (/halong|hạ long|ha long|cruise|du thuyền|lan ha|lan hạ|bai tu long|bái tử long|tuan chau|tuần châu/.test(text)) cities.add("HL");
    if (/da nang|đà nẵng|danang|bana|ba na|bà nà|son tra|sơn trà|marble mountain|ngũ hành sơn/.test(text)) cities.add("DN");
    if (/hoi an|hội an|hoian|an bang|cẩm thanh|cam thanh|bay mau|bảy mẫu/.test(text)) {
      cities.add("HA");
      cities.add("DN");
    }
    if (/ho chi minh|hcmc|saigon|sài gòn|cu chi|củ chi|mekong|me kong|ben tre|bến tre|my tho|mỹ tho|can tho|cần thơ/.test(text)) cities.add("HC");
    if (/phu quoc|phú quốc|phuquoc|vinwonders|safari|grand world|hon thom|hòn thơm|sunset town|rach vem|rạch vẹm/.test(text)) cities.add("PQ");
  }

  const stays = state?.step3?.stays || [];
  for (const s of stays) {
    if (s.city) {
      const code = normalizeCityCode(s.city);
      if (code) cities.add(code);
    }
  }

  const selections = state?.step3?.selections || {};
  for (const perStay of Object.values(selections)) {
    if (!perStay) continue;
    for (const sel of Object.values(perStay)) {
      if (sel?.hotelId) {
        const prefix = sel.hotelId.split("-")[0]?.toUpperCase();
        if (prefix && prefix.length === 2) {
          cities.add(prefix);
        }
      }
    }
  }

  if (cities.has("HA")) {
    cities.add("DN");
  }
  if (cities.has("DN")) {
    cities.add("HA");
  }

  return cities;
}

function collectConditions(conditions, type, cities) {
  const condList = Array.isArray(conditions) && conditions.length > 0
    ? conditions
    : DEFAULT_CONDITIONS;

  return condList
    .filter((c) => (c.type || "").toUpperCase() === type)
    .filter((c) => {
      const loc = normalizeCityCode(c.location_code);
      return loc === "GLOBAL" || cities.has(loc);
    })
    .sort(
      (a, b) =>
        (a.display_order ?? 0) - (b.display_order ?? 0) || (a.id ?? 0) - (b.id ?? 0),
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
  const rows = briefRows || state?.step2?.briefRows || [];
  const cities = getActiveCities(state, rows);
  const carTypes = collectUniqueVehicleTypes(rows);

  if (carTypes.length) {
    items.push(
      `Private air-conditioned vehicles (${carTypes.join(", ")}) for all transfers and tours`,
    );
  } else {
    items.push("Private air-conditioned vehicles for all transfers and tours");
  }

  const accommodationLabel = buildAccommodationIncludeLabel(state);
  if (accommodationLabel) {
    items.push(accommodationLabel);
  }

  appendUnique(items, collectConditions(state?.conditions, "INCLUDE", cities));
  appendUnique(items, collectExtraList(rows, "extraIncludes"));

  return items;
}

/** DỊCH VỤ LOẠI TRỪ (TOUR EXCLUDES) */
export function generateExcludes(state, briefRows) {
  const rows = briefRows || state?.step2?.briefRows || [];
  const cities = getActiveCities(state, rows);
  const adults = state?.step1?.adults || 0;
  const children = state?.step1?.children || 0;
  const totalPax = adults + children;
  const items = [];

  appendUnique(items, collectConditions(state?.conditions, "EXCLUDE", cities));
  appendUnique(items, collectExtraList(rows, "extraExcludes"));
  items.push(getTippingExcludeLine(totalPax));

  return items;
}

