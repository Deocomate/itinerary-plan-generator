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
  return stays;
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

export function calcEarlyCheckinPerRoom(hotel, ratePerRoom) {
  const overrideRaw = hotel?.earlyCheckinRate;
  const overrideNum =
    overrideRaw == null || overrideRaw === "" ? null : Number(overrideRaw);
  return overrideNum != null && overrideNum > 0
    ? overrideNum
    : Number(ratePerRoom || 0) * 0.5;
}

export function normalizeStaySelection(sel) {
  if (!sel || typeof sel !== "object") return {};
  const hasEarlyCheckin =
    sel.hasEarlyCheckin != null
      ? Boolean(sel.hasEarlyCheckin)
      : Boolean(sel.earlyCheckinDay);

  // Backward-compat: if old format (single roomTypeId), migrate to roomConfigs
  let roomConfigs = sel.roomConfigs;
  if (!roomConfigs && sel.roomTypeId) {
    roomConfigs = [
      {
        id: "line_migrated",
        roomTypeId: sel.roomTypeId,
        count: 1,
        extraBeds: Math.max(0, Number(sel.extraBeds || sel.shareBeds || 0) > 0 ? Number(sel.extraBeds || 0) : 0),
        shareBeds: Math.max(0, Number(sel.shareBeds ?? sel.shareBedPax ?? 0)),
        priceOverride: sel.priceOverride ?? null,
      },
    ];
  }

  return {
    ...sel,
    roomConfigs: roomConfigs || [],
    hasEarlyCheckin,
  };
}

// ---------------------------------------------------------------------------
// Misc helpers
// ---------------------------------------------------------------------------

export function calcPerPax({ ratePerRoom, totalRooms, focRooms = 0, totalPax, nights = 1 }) {
  const paid = Math.max(0, Number(totalRooms || 0) - Number(focRooms || 0));
  const pax = Math.max(1, Number(totalPax || 1));
  const n = Math.max(0, Number(nights || 0));
  return (Number(ratePerRoom || 0) * paid * n) / pax;
}

export function suggestFocCount(hotel, totalRooms) {
  const rule = hotel?.focRule;
  if (!rule || !rule.everyRooms || !rule.freeRooms) return 0;
  return (
    Math.floor(Number(totalRooms || 0) / Number(rule.everyRooms)) *
    Number(rule.freeRooms)
  );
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
 * buildStayBreakdown
 *
 * Calculates accommodation cost for a single stay using the manual
 * roomConfigs[] array. Each config line can have a different room type,
 * count, extra beds, share beds, and optional priceOverride.
 *
 * Returns:
 *   rows[]         — line items for display / docx
 *   grandTotal     — total cost (rooms + extras − FOC)
 *   perPax         — grandTotal / totalPax
 *   totalRooms     — sum of all config.count
 *   paidRooms      — totalRooms − focRooms
 *   focRooms       — from sel.focRooms
 *   nights         — from stay.nights
 *   eciTotal       — early check-in surcharge
 *   eciRate        — ECI rate per room (from roomConfigs[0])
 *   currency       — hotel currency
 *   totalPax       — adults + children
 *   season         — "high" | "low" (from first room config)
 *   promoName      — promo name if any (from first room config)
 */
export function buildStayBreakdown({ stay, sel, hotel, state, groupType, dateFrom }) {
  if (!stay || !sel || !hotel) {
    return {
      rows: [],
      grandTotal: 0,
      perPax: 0,
      paidRooms: 0,
      totalRooms: 0,
      focRooms: 0,
      nights: 0,
      eciTotal: 0,
      eciRate: 0,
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
  const focRoomsRaw = Math.max(0, Number(selection.focRooms || 0));

  // Compute totalRooms from all config lines
  const totalRooms = roomConfigs.reduce((sum, cfg) => sum + Math.max(1, Number(cfg.count || 1)), 0);
  const focRooms = Math.min(totalRooms, focRoomsRaw);
  const paidRooms = Math.max(0, totalRooms - focRooms);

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

  // ── FOC discount (based on rate of roomConfigs[0]) ────────────────
  if (focRooms > 0 && roomConfigs.length > 0) {
    const firstCfg = roomConfigs[0];
    const firstRoomType = findRoomType(hotel, firstCfg.roomTypeId);
    const { ratePerRoom: focRate } = pickRate(hotel, firstRoomType, gt, firstNightISO, firstCfg.priceOverride ?? null);
    const focDiscount = focRate * focRooms * nightsFactor;
    rows.push({
      kind: "foc",
      label: "FOC discount",
      detail: `${focRooms} FOC room${focRooms !== 1 ? "s" : ""} × ${formatMoney(focRate, currency)} × ${nights} night${nights !== 1 ? "s" : ""}`,
      amount: -focDiscount,
    });
  }

  // ── Totals ─────────────────────────────────────────────────────────
  const grandTotal = rows.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
  const perPax = totalPax > 0 ? grandTotal / totalPax : 0;

  // ── Early Check-in ─────────────────────────────────────────────────
  // Sum(eciRate_i * count_i) across all room config lines
  let eciTotal = 0;
  let eciRate = 0;
  if (selection.hasEarlyCheckin && roomConfigs.length > 0) {
    // Use first room config's rate as the representative ECI rate for display
    const firstCfg = roomConfigs[0];
    const firstRoomType = findRoomType(hotel, firstCfg.roomTypeId);
    const { ratePerRoom: firstRate } = pickRate(hotel, firstRoomType, gt, firstNightISO, firstCfg.priceOverride ?? null);
    eciRate = calcEarlyCheckinPerRoom(hotel, firstRate);

    eciTotal = roomConfigs.reduce((sum, cfg) => {
      const count = Math.max(1, Number(cfg.count || 1));
      const roomType = findRoomType(hotel, cfg.roomTypeId);
      const { ratePerRoom } = pickRate(hotel, roomType, gt, firstNightISO, cfg.priceOverride ?? null);
      const rateForEci = calcEarlyCheckinPerRoom(hotel, ratePerRoom);
      return sum + rateForEci * count;
    }, 0);
  }

  return {
    rows,
    grandTotal,
    perPax,
    paidRooms,
    totalRooms,
    focRooms,
    nights,
    eciTotal,
    eciRate,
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

export function getCityLabel(code) {
  const locations = useTourStore.getState().locations || [];
  const loc = locations.find((l) => l.code === code);
  return loc ? loc.name : code || "";
}
