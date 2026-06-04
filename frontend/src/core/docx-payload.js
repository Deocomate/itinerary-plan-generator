import { countDays, formatDateLong } from "./brief-parser";
import {
  buildStayBreakdown,
  findRoomType,
  formatMoney,
  formatPerPax,
  getCityLabel,
  normalizeStaySelection,
} from "./accommodation-engine";
import {
  generateCancellationTerms,
  generateExcludes,
  generateImportantNotes,
  generateIncludes,
  generateNotes,
} from "./notes-engine";

export function buildDocxPayload(state) {
  const step1 = state.step1 || {};
  const step2 = state.step2 || {};
  const briefRows = step2.briefRows || [];
  const totalPax = getTotalPax(step1);

  return {
    title: step1.title || "Tour Itinerary",
    days_nights: buildDaysNights(step1.dateFrom, step1.dateTo),
    date_from: formatDocxDate(step1.dateFrom),
    date_to: formatDocxDate(step1.dateTo),
    pax_adults: Number(step1.adults || 0),
    pax_children: Number(step1.children || 0),
    pax_children_age: step1.childrenAge || "",
    total_pax: totalPax,
    is_indian: Boolean(step1.isIndian),
    brief_rows: buildBriefRows(briefRows),
    detail_rows: buildDetailRows(briefRows),
    accommodations: buildAccommodationRows(state),
    price_summary_rows: buildPriceSummaryRows(state),
    includes: generateIncludes(state, briefRows),
    excludes: generateExcludes(state, briefRows),
    notes: generateNotes(state, briefRows),
    important_notes: generateImportantNotes(),
    cancellation_terms: generateCancellationTerms(state),
  };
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
    const cityLabel = row.templateCity ? getCityLabel(row.templateCity) : "";
    const title = row.title || "";
    const date = row.dateLabel ? ` (${row.dateLabel})` : "";

    return {
      day_title: `Day ${day}${date}: ${title}`.trim(),
      accommodation: cityLabel ? `Hotel in ${cityLabel}` : "",
      meals: row.meals || "",
      transport: row.carType || "",
      guide: row.guideType || "",
      overnight: cityLabel ? `Overnight in ${cityLabel}.` : "",
      content_html: row.templateText || "",
    };
  });
}

function buildAccommodationRows(state) {
  const step3 = state.step3 || {};
  return (step3.stays || []).map((stay) => {
    const selected = getSelectedStayData(state, stay);
    if (!selected) {
      return {
        city: stay.city || "",
        city_label: getCityLabel(stay.city),
        hotel_name: "",
        room_type: "",
        nights: Number(stay.nights || 0),
        surcharge: "",
      };
    }

    const { breakdown, hotel, normalized } = selected;
    return {
      city: stay.city || "",
      city_label: getCityLabel(stay.city),
      hotel_name: hotel.name || "",
      room_type: buildRoomTypeLabel(hotel, normalized),
      nights: Number(stay.nights || 0),
      surcharge: buildSurchargeLabel(breakdown, normalized),
    };
  });
}

function buildPriceSummaryRows(state) {
  const step3 = state.step3 || {};
  const totalPax = getTotalPax(state.step1 || {});
  const rows = [];

  for (const stay of step3.stays || []) {
    const selected = getSelectedStayData(state, stay);
    if (!selected) continue;

    const { breakdown, hotel, tier, normalized } = selected;
    rows.push({
      option: `${tier}* ${getCityLabel(stay.city)} - ${hotel.name || ""}`.trim(),
      pax_label: `${totalPax} pax`,
      adult_price: formatPerPax(breakdown.perPax, breakdown.currency),
      child_sharebed_price: "",
      child_extrabed_price: "",
      surcharge: buildSurchargeLabel(breakdown, normalized),
    });
  }

  return rows;
}

function getSelectedStayData(state, stay) {
  const step1 = state.step1 || {};
  const step3 = state.step3 || {};
  const hotels = state.hotels || {};
  const tier = step3.stayStarChoice?.[stay.id] || "4";
  const selection = step3.selections?.[stay.id]?.[tier];
  if (!selection?.hotelId) return null;

  const hotelList = (hotels[tier] || []).filter(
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

  return { breakdown, hotel, normalized, tier };
}

function buildRoomTypeLabel(hotel, normalized) {
  const configs = normalized.roomConfigs || [];
  if (!configs.length) return "";

  return configs
    .map((config) => {
      const roomType = findRoomType(hotel, config.roomTypeId);
      const count = Math.max(1, Number(config.count || 1));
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
      return `${count} x ${roomType?.name || "Unknown"}${suffix}`;
    })
    .join(" + ");
}

function buildSurchargeLabel(breakdown, normalized) {
  const items = [];

  if (normalized.hasEarlyCheckin && breakdown.eciTotal > 0) {
    items.push(`Early check-in = ${formatMoney(breakdown.eciTotal, breakdown.currency)} total`);
  }
  if (breakdown.focRooms > 0) {
    items.push(`${breakdown.focRooms} FOC room${breakdown.focRooms !== 1 ? "s" : ""}`);
  }
  if (breakdown.promoName) {
    items.push(`Promotion: ${breakdown.promoName}`);
  }

  return items.join("; ");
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

function getTotalPax(step1) {
  return Math.max(1, Number(step1.adults || 0) + Number(step1.children || 0));
}
