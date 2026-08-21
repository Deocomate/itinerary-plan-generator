import { addDaysISO } from "./brief-parser";
import { useTourStore } from "../store/tourStore";

// ---------------------------------------------------------------------------
// Stay computation
// ---------------------------------------------------------------------------

export function computeStays(briefRows) {
  if (!Array.isArray(briefRows) || briefRows.length === 0) return [];
  const stays = [];
  let current = null;
  briefRows.forEach((row, idx) => {
    const city = row.templateCity || "";
    if (!city) {
      if (current) {
        stays.push(current);
        current = null;
      }
      return;
    }
    if (current && current.city === city) {
      current.endDay = row.dayNum ?? idx + 1;
      current.rows.push(row);
    } else {
      if (current) stays.push(current);
      current = {
        city,
        startDay: row.dayNum ?? idx + 1,
        endDay: row.dayNum ?? idx + 1,
        rows: [row],
      };
    }
  });
  if (current) stays.push(current);
  const lastRowIdx = briefRows.length - 1;
  stays.forEach((s) => {
    s.nights = s.rows.length;
    s.id = `${s.city}_${s.startDay}`;
  });
  if (stays.length) {
    const last = stays[stays.length - 1];
    if (last.rows[last.rows.length - 1] === briefRows[lastRowIdx]) {
      last.nights = Math.max(0, last.nights - 1);
    }
  }

  return getAccommodationStays(stays);
}

/** Stays that require an overnight hotel (excludes departure-only last day and departure cities). */
export function getAccommodationStays(stays) {
  return (stays || []).filter(
    (stay) => Number(stay.nights || 0) > 0 && !isDepartureCity(stay.city),
  );
}

export function isDepartureCity(code) {
  if (!code) return false;
  const upper = String(code).trim().toUpperCase();
  if (upper === "DEPARTURE" || upper === "DEP" || upper.includes("DEPART")) {
    return true;
  }
  const locations = useTourStore?.getState?.()?.locations || [];
  const loc = locations.find((l) => String(l.code).trim().toUpperCase() === upper);
  if (loc) {
    const locName = String(loc.name || "").trim().toLowerCase();
    const locCode = String(loc.code || "").trim().toLowerCase();
    if (locName.includes("depart") || locCode.includes("depart")) {
      return true;
    }
  }
  return false;
}

// ---------------------------------------------------------------------------
// Season / rate helpers
// ---------------------------------------------------------------------------

export function isHighSeason(hotel, isoDate) {
  if (!hotel?.highSeason?.length || !isoDate) return false;
  const [, mm, dd] = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate) || [];
  if (!mm) return false;
  const key = `${mm}-${dd}`;
  for (const r of hotel.highSeason) {
    const from = r.from;
    const to = r.to;
    if (from <= to) {
      if (key >= from && key <= to) return true;
    } else {
      if (key >= from || key <= to) return true;
    }
  }
  return false;
}

export function getActivePromotion(hotel, isoDate) {
  if (!hotel?.promotions?.length || !isoDate) return null;
  for (const promo of hotel.promotions) {
    if (promo.startDate && promo.endDate) {
      if (isoDate >= promo.startDate && isoDate <= promo.endDate) {
        return promo;
      }
    }
  }
  return null;
}

export function pickRate(hotel, roomType, groupType, isoDate, priceOverride = null) {
  const gt = groupType === "git" ? "git" : "fit";
  const season = isHighSeason(hotel, isoDate) ? "high" : "low";

  // 1. Manual override (flexible price)
  if (priceOverride != null && priceOverride !== "" && roomType?.flexiblePrice) {
    return {
      ratePerRoom: Number(priceOverride) || 0,
      season,
      groupType: gt,
      overridden: true,
      promoName: null,
    };
  }

  let ratePerRoom = 0;
  let promoName = null;

  // 2. Check active promotion
  const activePromo = getActivePromotion(hotel, isoDate);
  if (activePromo && activePromo.rates && roomType?.id && activePromo.rates[roomType.id]) {
    const pRates = activePromo.rates[roomType.id];
    const promoRate = Number(pRates?.[gt]?.[season]);
    if (promoRate > 0) {
      ratePerRoom = promoRate;
      promoName = activePromo.name || "Promotion";
    }
  }

  // 3. Fallback: basePrice or rates
  if (ratePerRoom === 0) {
    if (roomType?.basePrice > 0) {
      ratePerRoom = Number(roomType.basePrice);
    } else {
      ratePerRoom = Number(roomType?.rates?.[gt]?.[season] ?? 0);
    }
  }

  return { ratePerRoom, season, groupType: gt, overridden: false, promoName };
}

export function findRoomType(hotel, roomTypeId) {
  const list = hotel?.roomTypes || [];
  if (!list.length) return null;
  if (!roomTypeId) return list[0];
  return list.find((rt) => rt.id === roomTypeId) || list[0];
}

function classifyRoomCategory(roomType) {
  if (!roomType) return null;
  const name = (roomType.name || "").toLowerCase();
  if (/\btriple\b/.test(name) || Number(roomType.capacity || 0) >= 3) {
    return "triple";
  }
  if (
    /\bdouble\b/.test(name) ||
    /\btwin\b/.test(name) ||
    Number(roomType.capacity || 2) <= 2
  ) {
    return "doubleTwin";
  }
  return "doubleTwin";
}

export function buildAccommodationIncludeLabel(state) {
  const step3 = state?.step3 || {};
  const hotels = state?.hotels || {};
  const stays = getAccommodationStays(step3.stays);
  if (!stays.length) return "";

  let hasDoubleTwin = false;
  let hasTriple = false;

  for (const stay of stays) {
    const tier = step3.stayStarChoice?.[stay.id] || "4";
    const selection = step3.selections?.[stay.id]?.[tier];
    if (!selection?.hotelId) continue;

    const hotelList = (hotels[tier] || []).filter(
      (hotel) =>
        hotel.city === stay.city && !(hotel.flags || []).includes("skip"),
    );
    const hotel = hotelList.find((item) => item.id === selection.hotelId);
    if (!hotel) continue;

    const normalized = normalizeStaySelection(selection);
    for (const cfg of normalized.roomConfigs || []) {
      const roomType = findRoomType(hotel, cfg.roomTypeId);
      const category = classifyRoomCategory(roomType);
      if (category === "triple") hasTriple = true;
      if (category === "doubleTwin") hasDoubleTwin = true;
    }
  }

  if (!hasDoubleTwin && !hasTriple) return "";

  if (hasDoubleTwin && hasTriple) {
    return "Accommodation (Double/Twin (Or) Triple Rooms)";
  }
  if (hasTriple) {
    return "Accommodation (Triple Rooms)";
  }
  return "Accommodation (Double/Twin Rooms)";
}

export function normalizeStaySelection(sel) {
  if (!sel || typeof sel !== "object") return {};
  const hasEarlyCheckin =
    sel.hasEarlyCheckin != null ? Boolean(sel.hasEarlyCheckin) : false;
  const hasRoomUpgrade =
    sel.hasRoomUpgrade != null ? Boolean(sel.hasRoomUpgrade) : false;

  let roomConfigs = sel.roomConfigs;
  if (!roomConfigs && sel.roomTypeId) {
    roomConfigs = [
      {
        id: "line_migrated",
        roomTypeId: sel.roomTypeId,
        count: 1,
        extraBeds: Math.max(0, Number(sel.extraBeds || 0)),
        shareBeds: Math.max(0, Number(sel.shareBeds || 0)),
        priceOverride: sel.priceOverride ?? null,
      },
    ];
  }

  return {
    ...sel,
    roomConfigs: roomConfigs || [],
    hasEarlyCheckin,
    hasRoomUpgrade,
  };
}

// ---------------------------------------------------------------------------
// Misc helpers
// ---------------------------------------------------------------------------

export function calcPerPax({ ratePerRoom, totalRooms, totalPax, nights = 1 }) {
  const rooms = Math.max(0, Number(totalRooms || 0));
  const pax = Math.max(1, Number(totalPax || 1));
  const n = Math.max(0, Number(nights || 0));
  return (Number(ratePerRoom || 0) * rooms * n) / pax;
}

export function formatMoney(amount, currency = "USD") {
  const n = Number(amount || 0);
  if (currency === "VND") {
    if (n >= 1000)
      return `${Math.round(n / 1000).toLocaleString("en-US")}k VND`;
    return `${Math.round(n).toLocaleString("en-US")} VND`;
  }
  return `$${n.toFixed(n < 10 ? 2 : 0)} USD`;
}

export function formatPerPax(amount, currency = "USD") {
  return `${formatMoney(amount, currency)}/pax`;
}

// ---------------------------------------------------------------------------
// Core breakdown engine — now loops roomConfigs[]
// ---------------------------------------------------------------------------

/**
 * buildStayBreakdown — accommodation cost from roomConfigs[] lines.
 */
export function buildStayBreakdown({ stay, sel, hotel, state, groupType, dateFrom }) {
  if (!stay || !sel || !hotel) {
    return {
      rows: [],
      grandTotal: 0,
      perPax: 0,
      paidRooms: 0,
      totalRooms: 0,
      nights: 0,
      currency: "USD",
      totalPax: 0,
      season: "low",
      promoName: null,
    };
  }

  const selection = normalizeStaySelection(sel);
  const firstNightISO = addDaysISO(dateFrom || "", (stay.startDay || 1) - 1);
  const gt = groupType === "git" ? "git" : "fit";

  const nights = Math.max(0, Number(stay.nights || 0));
  const nightsFactor = Math.max(1, nights);
  const adults = Number(state?.step1?.adults || 0);
  const children = Number(state?.step1?.children || 0);
  const totalPax = Math.max(1, adults + children);
  const currency = hotel.currency || "USD";

  const roomConfigs = selection.roomConfigs || [];
  const totalRooms = roomConfigs.reduce((sum, cfg) => sum + Math.max(1, Number(cfg.count || 1)), 0);
  const paidRooms = totalRooms;

  const rows = [];

  // Track first room's season/promo for summary display
  let firstSeason = "low";
  let firstPromoName = null;

  // ── Room lines ────────────────────────────────────────────────────
  roomConfigs.forEach((cfg, idx) => {
    const count = Math.max(1, Number(cfg.count || 1));
    const roomType = findRoomType(hotel, cfg.roomTypeId);

    const { ratePerRoom, season, promoName } = pickRate(
      hotel,
      roomType,
      gt,
      firstNightISO,
      cfg.priceOverride ?? null,
    );

    if (idx === 0) {
      firstSeason = season;
      firstPromoName = promoName;
    }

    const roomCost = ratePerRoom * count * nightsFactor;
    rows.push({
      kind: "room",
      label: `Rooms — ${roomType?.name || "Unknown"}`,
      detail: `${count} room${count !== 1 ? "s" : ""} × ${formatMoney(ratePerRoom, currency)} × ${nights} night${nights !== 1 ? "s" : ""}${promoName ? ` [${promoName}]` : ""}`,
      amount: roomCost,
      roomTypeId: cfg.roomTypeId,
      roomTypeName: roomType?.name || "Unknown",
      count,
    });

    // Extra beds for this room line
    const extraBeds = Math.max(0, Number(cfg.extraBeds || 0));
    if (extraBeds > 0) {
      const extraBedRate = Number(roomType?.extraBedRate || hotel.extraBedRate || ratePerRoom * 0.25);
      const extraBedTotal = extraBedRate * extraBeds * nightsFactor;
      rows.push({
        kind: "extraBed",
        label: `Extra bed(s) — ${roomType?.name || "Unknown"}`,
        detail: `${extraBeds} extra bed${extraBeds !== 1 ? "s" : ""} × ${formatMoney(extraBedRate, currency)} × ${nights} night${nights !== 1 ? "s" : ""}`,
        amount: extraBedTotal,
      });
    }
  });

  const grandTotal = rows.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
  const perPax = totalPax > 0 ? grandTotal / totalPax : 0;

  return {
    rows,
    grandTotal,
    perPax,
    paidRooms,
    totalRooms,
    nights,
    currency,
    totalPax,
    season: firstSeason,
    promoName: firstPromoName,
    hotel,
    roomConfigs,
  };
}

// ---------------------------------------------------------------------------
// City labels
// ---------------------------------------------------------------------------

export const CITY_ENGLISH_NAMES = {
  HN: "Hanoi",
  NB: "Ninh Binh",
  SP: "Sapa",
  HL: "Halong",
  DN: "Danang",
  HA: "Hoi An",
  HC: "Ho Chi Minh City",
  PQ: "Phu Quoc",
  HUE: "Hue",
  CT: "Can Tho",
};

export function getCityLabel(code) {
  if (!code) return "";
  const upper = String(code).trim().toUpperCase();
  if (CITY_ENGLISH_NAMES[upper]) {
    return CITY_ENGLISH_NAMES[upper];
  }

  if (/^(HN|HANOI|HA NOI|HÀ NỘI)$/i.test(upper)) return "Hanoi";
  if (/^(NB|NINH BINH|NINH BÌNH)$/i.test(upper)) return "Ninh Binh";
  if (/^(SP|SAPA|SA PA)$/i.test(upper)) return "Sapa";
  if (/^(HL|HALONG|HA LONG|HẠ LONG)$/i.test(upper)) return "Halong";
  if (/^(DN|DANANG|DA NANG|ĐÀ NẴNG)$/i.test(upper)) return "Danang";
  if (/^(HA|HOIAN|HOI AN|HỘI AN)$/i.test(upper)) return "Hoi An";
  if (/^(HC|HOCHIMINH|HO CHI MINH|HỒ CHÍ MINH|HCMC|SAIGON|SÀI GÒN)$/i.test(upper)) return "Ho Chi Minh City";
  if (/^(PQ|PHUQUOC|PHU QUOC|PHÚ QUỐC)$/i.test(upper)) return "Phu Quoc";

  const locations = useTourStore?.getState?.()?.locations || [];
  const loc = locations.find(
    (l) => String(l.code).trim().toUpperCase() === upper || String(l.name).trim().toUpperCase() === upper,
  );
  if (loc) {
    const locUpper = String(loc.code).trim().toUpperCase();
    if (CITY_ENGLISH_NAMES[locUpper]) {
      return CITY_ENGLISH_NAMES[locUpper];
    }
    return loc.name;
  }

  return code;
}

