import { countDays, detectCityFromTitle, formatDateLong, formatMealsDisplay } from "./brief-parser";
import {
  buildStayBreakdown,
  findRoomType,
  getAccommodationStays,
  getCityLabel,
  isDepartureCity,
  normalizeStaySelection,
} from "./accommodation-engine";
import {
  formatChildrenAgesForDisplay,
  parseChildrenAges,
} from "./children-age";
import {
  generateExcludes,
  generateIncludes,
  generateNotes,
} from "./notes-engine";
import { getAdultsCount, getChildrenCount, getTotalPax } from "./step1-pax";

export function isDepartureRow(row) {
  if (!row) return false;
  if (isDepartureCity(row.templateCity)) {
    return true;
  }
  const key = String(row.templateKey || "").toLowerCase();
  const title = String(row.title || "").toLowerCase();
  if (
    (key.includes("depart") || title.includes("depart")) &&
    !key.includes("arrival") &&
    !title.includes("arrival")
  ) {
    return true;
  }
  return false;
}

export function buildDocxPayload(state) {
  const step1 = state.step1 || {};
  const step2 = state.step2 || {};
  const briefRows = step2.briefRows || [];
  const adults = getAdultsCount(step1);
  const children = getChildrenCount(step1);
  const totalPax = getTotalPax(step1);
  const childrenAgeDisplay = formatChildrenAgesForDisplay(
    parseChildrenAges(step1.childrenAge || ""),
  );

  return {
    title: step1.title || "Tour Itinerary",
    days_nights: buildDaysNights(step1.dateFrom, step1.dateTo),
    date_from: formatDocxDate(step1.dateFrom),
    date_to: formatDocxDate(step1.dateTo),
    pax_adults: adults,
    pax_children: children,
    pax_children_age: childrenAgeDisplay,
    pax_children_status: buildChildrenStatus(children, step1.childrenAge),
    total_pax: totalPax,
    is_indian: Boolean(step1.isIndian),
    brief_rows: buildBriefRows(briefRows),
    detail_rows: buildDetailRows(briefRows),
    accommodation_groups: buildAccommodationGroups(state),
    price_summary_rows: buildPriceSummaryRows(state),
    includes: generateIncludes(state, briefRows),
    excludes: generateExcludes(state, briefRows),
    notes: generateNotes(state, briefRows),
  };
}

export function buildChildrenStatus(children, childrenAgeStr) {
  const count = Number(children || 0);
  if (count <= 0) return "";
  const ages = parseChildrenAges(childrenAgeStr || "");
  const ageDisplay = formatChildrenAgesForDisplay(ages);
  const ageSuffix = ageDisplay ? ` (${ageDisplay} years old)` : "";
  if (count === 1) {
    return `& 1 Child${ageSuffix}`;
  }
  return `& ${count} Children${ageSuffix}`;
}

function buildBriefRows(briefRows) {
  return briefRows.map((row, index) => ({
    day: Number(row.dayNum || index + 1),
    date: row.dateLabel || row.date || "",
    title: row.title || "",
    meals: row.meals || "",
  }));
}

function buildDetailRows(briefRows) {
  return briefRows.map((row, index) => {
    const day = Number(row.dayNum || index + 1);
    const isDep = isDepartureRow(row);
    const rawCity = row.templateCity || row.city || row.locationCode || detectCityFromTitle(row.title) || "";
    const isDepCity = isDepartureCity(rawCity);
    const cityLabel = (!isDepCity && rawCity) ? getCityLabel(rawCity) : "";
    const title = row.title || "";
    const date = row.dateLabel ? ` (${row.dateLabel})` : "";

    return {
      day_title: `Day ${day}${date}: ${title}`.trim(),
      accommodation: cityLabel ? `Hotel in ${cityLabel}` : "",
      meals: row.meals || "",
      meals_full: formatMealsDisplay(row.meals),
      transport: row.carType || "",
      guide: row.guideType || "",
      overnight: (!isDep && cityLabel) ? `Overnight in ${cityLabel}.` : "",
      content_html: row.templateText || "",
    };
  });
}

const ACCOMMODATION_TIERS = ["3", "4", "5"];

export function buildAccommodationGroups(state) {
  const step3 = state.step3 || {};
  const groupsMap = {};

  for (const tier of ACCOMMODATION_TIERS) {
    for (const stay of getAccommodationStays(step3.stays)) {
      const selected = getSelectedStayData(state, stay, tier);
      if (!selected) continue;

      const { breakdown, hotel, normalized } = selected;

      if (!groupsMap[tier]) {
        groupsMap[tier] = {
          tier_label: `${tier}-star standard accommodation`,
          stays: [],
        };
      }

      groupsMap[tier].stays.push({
        city_label: getCityLabel(stay.city),
        hotel_name: hotel.name || "",
        room_type: buildRoomTypeLabel(hotel, normalized),
        nights: Number(stay.nights || 0),
        surcharge: buildSurchargeLabel(breakdown, normalized),
      });
    }
  }

  return ACCOMMODATION_TIERS.filter((tier) => groupsMap[tier]).map(
    (tier) => groupsMap[tier],
  );
}

function buildPriceSummaryRows(state) {
  const step3 = state.step3 || {};
  const rows = [];

  for (const tier of ACCOMMODATION_TIERS) {
    let hasData = false;

    for (const stay of getAccommodationStays(step3.stays)) {
      const selection = step3.selections?.[stay.id]?.[tier];
      if (selection?.hotelId) {
        hasData = true;
        break;
      }
    }

    if (hasData) {
      rows.push({
        option: `${tier}* standard accommodation`,
      });
    }
  }

  return rows;
}

function getSelectedStayData(state, stay, tier) {
  const step1 = state.step1 || {};
  const step3 = state.step3 || {};
  const hotels = state.hotels || {};
  const selectedTier =
    tier ?? step3.stayStarChoice?.[stay.id] ?? "4";
  const selection = step3.selections?.[stay.id]?.[selectedTier];
  if (!selection?.hotelId) return null;

  const hotelList = (hotels[selectedTier] || []).filter(
    (hotel) => hotel.city === stay.city && !(hotel.flags || []).includes("skip"),
  );
  const hotel = hotelList.find((item) => item.id === selection.hotelId);
  if (!hotel) return null;

  const normalized = normalizeStaySelection(selection);
  const breakdown = buildStayBreakdown({
    stay,
    sel: normalized,
    hotel,
    state: { step1 },
    groupType: step3.groupType,
    dateFrom: step1.dateFrom,
  });

  return { breakdown, hotel, normalized, tier: selectedTier };
}

function buildRoomTypeLabel(hotel, normalized) {
  const configs = normalized.roomConfigs || [];
  if (!configs.length) return "";

  return configs
    .map((config) => {
      const roomType = findRoomType(hotel, config.roomTypeId);
      const extraBeds = Math.max(0, Number(config.extraBeds || 0));
      const shareBeds = Math.max(0, Number(config.shareBeds || 0));
      const extras = [];

      if (extraBeds > 0) {
        extras.push(`${extraBeds} extra bed${extraBeds !== 1 ? "s" : ""}`);
      }
      if (shareBeds > 0) {
        extras.push(`${shareBeds} share bed${shareBeds !== 1 ? "s" : ""}`);
      }

      const suffix = extras.length ? ` (${extras.join(", ")})` : "";
      return `${roomType?.name || "Unknown"}${suffix}`;
    })
    .join(" + ");
}

function buildSurchargeLabel(_breakdown, normalized) {
  const items = [];

  if (normalized.hasEarlyCheckin) {
    items.push("Early check in on day ... = ... USD/pax");
  }

  if (normalized.hasRoomUpgrade) {
    items.push(
      "Surcharge for room upgrade to ... at ... (... nights) = ... USD/pax",
    );
  }

  return items.join("\n\n");
}

function buildDaysNights(dateFrom, dateTo) {
  const days = countDays(dateFrom, dateTo);
  if (days <= 0) return "";
  return `${days}D${Math.max(0, days - 1)}N`;
}

function formatDocxDate(isoDate) {
  if (!isoDate) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const [, year, month, day] = match;
  return formatDateLong(new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))));
}

