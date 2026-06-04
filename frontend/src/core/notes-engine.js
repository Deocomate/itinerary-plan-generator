import { getCityLabel } from "./accommodation-engine";

export function hasFansipanLunch(briefRows) {
  for (const row of briefRows) {
    const t = (row.title || "").toLowerCase();
    if (t.includes("fansipan") || t.includes("sapa")) {
      if (typeof row.meals === "string")
        return new RegExp("\\bL\\b", "i").test(row.meals);
      return !!row.meals?.L;
    }
  }
  return false;
}

/** GHI CHÚ QUAN TRỌNG (NOTES) */
export function generateNotes(state, briefRows) {
  const notes = [];
  const adults   = state.step1?.adults   || 0;
  const children = state.step1?.children || 0;
  const totalPax = adults + children;

  // Note 1: Giữ nguyên cho tất cả các tour
  notes.push("The rooms have not been blocked yet.");

  // Note 2: Tipping fee (chọn 1 trong 2 dựa trên số lượng pax)
  if (totalPax < 10) {
    notes.push("Surcharge for Tipping fee (FIT Group below 10 pax) = 5 USD/pax/day");
  } else {
    notes.push("Surcharge for Tipping fee (GIT Group above 10 pax) = 3 USD/pax/day");
  }

  // Note 3: Chỉ thêm note trẻ em nếu package có trẻ em
  if (children > 0) {
    notes.push("Children from 11 years old are considered adults, share bed is only available for below 9 years old child");
  }

  // Note 4: Chỉ hiển thị nếu có cấu hình extra bed ở bất kỳ phòng nào
  const allSelections = flattenSelections(state);
  const hasExtraBed = allSelections.some(sel => {
    const configs = sel?.roomConfigs || [];
    return configs.some(cfg => (cfg.extraBeds || 0) > 0);
  });
  
  if (hasExtraBed) {
    notes.push("Maximum 1 Extra Bed/Room");
  }

  return notes;
}

// Giữ lại hàm hỗ trợ lấy danh sách cấu hình phòng đã chọn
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

/** DỊCH VỤ BAO GỒM (TOUR INCLUDES) */
export function generateIncludes(state, briefRows) {
  const items = [];
  const cities = new Set(briefRows.map(r => r.templateCity).filter(Boolean));
  const adults   = state.step1?.adults   || 0;
  const children = state.step1?.children || 0;
  const mealPlan = state.step1?.mealPlan || 'MAP';
  const carTypes = [...new Set((briefRows || []).map(r => (r.carType || '').trim()).filter(Boolean))];
  
  if (carTypes.length) {
    items.push(`Private air-conditioned vehicles (${carTypes.join(', ')}) for all transfers and tours`);
  } else {
    items.push('Private air-conditioned vehicles for all transfers and tours');
  }
  
  const guideTypes = [...new Set((briefRows || []).map(r => (r.guideType || '').trim()).filter(Boolean))];
  if (guideTypes.length) {
    items.push(`Professional guides (${guideTypes.join(', ')}) as indicated per itinerary day`);
  }
  
  for (const stay of (state.step3?.stays || [])) {
    if (!stay.nights || stay.nights <= 0) continue;
    items.push(`${stay.nights} night${stay.nights > 1 ? 's' : ''} accommodation in ${getCityLabel(stay.city)} (Day ${stay.startDay}${stay.endDay !== stay.startDay ? '–' + stay.endDay : ''})`);
  }
  
  if (mealPlan === 'CP')  items.push('Daily breakfast at hotel');
  if (mealPlan === 'MAP') items.push('Daily breakfast and one main meal at hotel');
  if (mealPlan === 'FB')  items.push('Daily full board meals (breakfast, lunch, dinner)');
  
  if (cities.has('HN')) {
    items.push('Hanoi city tour (Old Quarter, Hoan Kiem Lake, Temple of Literature, Tran Quoc Pagoda)');
  }
  if (cities.has('NB')) {
    items.push('Ninh Binh tour (entrance tickets included)');
  }
  if (cities.has('SP')) {
    items.push('Fansipan Cable Car ticket' + (hasFansipanLunch(briefRows) ? ' with Buffet Ticket' : ''));
  }
  
  if (cities.has('HL')) {
    const hasOvernight = briefRows.some(r => r.templateCity === 'HL' && isHalongOvernightTitle(r.title));
    const hasDay       = briefRows.some(r => r.templateCity === 'HL' && !isHalongOvernightTitle(r.title));
    if (hasOvernight) {
      items.push('2D1N Halong Bay Overnight Cruise Package (all meals, kayaking, activities on board)');
    }
    if (hasDay) {
      items.push('Halong Bay Day Cruise Package with Lunch');
    }
  }
  
  if (cities.has('DN') || cities.has('HA')) {
    items.push('Da Nang city tour');
    if (cities.has('HA') || briefRows.some(r => /hoi an|hội an/i.test(r.title || ""))) {
      items.push('Hoi An Ancient Town visit (entrance tickets included)');
      items.push('Basket boat experience in Hoi An Coconut Forest');
    }
    const hasBana = briefRows.some(r => /bana|bà nà/i.test(r.title || ""));
    if (hasBana) {
      const withBuffet = briefRows.some(r => /bana|bà nà/i.test(r.title || "") && mealsHas(r.meals, 'L'));
      items.push(`Bana Hills Cable Car Ticket${withBuffet ? ' with Buffet Ticket' : ''}`);
    }
  }
  
  if (cities.has('HC')) {
    items.push('Ho Chi Minh City half-day city tour (Independence Palace, Notre Dame Cathedral, Ben Thanh Market)');
    if (briefRows.some(r => /cu chi/i.test(r.title || "")))  items.push('Cu Chi Tunnels tour (entrance ticket included)');
    if (briefRows.some(r => /mekong/i.test(r.title || ""))) items.push('Mekong Delta day tour with lunch');
  }
  
  if (cities.has('PQ')) {
    items.push('Phu Quoc local guide & transfers');
    if (briefRows.some(r => /vinpearl|vinwonder/i.test(r.title || ""))) items.push('Vinpearl Safari & VinWonders Phu Quoc entrance tickets');
    if (briefRows.some(r => /island|4 island|3 island/i.test(r.title || ""))) items.push('4-Island Boat Tour (lunch included, snorkeling, cable car)');
  }
  
  // TỔNG HỢP DANH SÁCH INCLUDES BỔ SUNG TỪ MỖI TOUR ĐÃ CHỌN
  const extraIncludesList = [];
  (briefRows || []).forEach(row => {
    if (Array.isArray(row.extraIncludes)) {
      row.extraIncludes.forEach(item => {
        const trimmed = (item || '').trim();
        if (trimmed && !extraIncludesList.includes(trimmed)) {
          extraIncludesList.push(trimmed);
        }
      });
    }
  });
  if (extraIncludesList.length > 0) {
    items.push(...extraIncludesList);
  }
  
  const totalPax = adults + children;
  if (totalPax < 10) {
    items.push('Tipping for guide and driver: USD 5/pax/day');
  } else {
    items.push('Tipping for guide and driver: USD 3/pax/day');
  }
  
  return items;
}

/** DỊCH VỤ LOẠI TRỪ (TOUR EXCLUDES) */
export function generateExcludes(state, briefRows) {
  const cities = new Set(briefRows.map(r => r.templateCity).filter(Boolean));
  const items = [
    'International flights and domestic flights (unless otherwise stated)',
    'Vietnam visa fees',
    'Personal expenses (laundry, telephone, mini bar, etc.)',
    'Travel insurance',
    'Any meals not mentioned in Tour Includes',
    'Optional activities and entrance fees not listed',
  ];
  
  if (cities.has('HA') || briefRows.some(r => /hoi an|hội an/i.test(r.title || ""))) {
    items.push('Hoi An Workshop ticket and Boat Ticket (at your own expense)');
  }
  if (cities.has('SP')) {
    items.push('Sapa trekking permit (if applicable)');
  }
  
  // TỔNG HỢP DANH SÁCH EXCLUDES BỔ SUNG TỪ MỖI TOUR ĐÃ CHỌN
  const extraExcludesList = [];
  (briefRows || []).forEach(row => {
    if (Array.isArray(row.extraExcludes)) {
      row.extraExcludes.forEach(item => {
        const trimmed = (item || '').trim();
        if (trimmed && !extraExcludesList.includes(trimmed)) {
          extraExcludesList.push(trimmed);
        }
      });
    }
  });
  if (extraExcludesList.length > 0) {
    items.push(...extraExcludesList);
  }
  
  items.push('Any surcharges not mentioned in Rate & Conditions');
  return items;
}

export function generateImportantNotes() {
  return [
    'All prices are per person in USD based on double/twin room sharing unless stated otherwise.',
    'Prices are subject to change without prior notice due to peak seasons and public holidays.',
    'Hotel rooms are subject to availability at time of confirmation.',
    'Check-in time is generally 14:00; check-out is 12:00. Early check-in/late check-out is subject to availability and may incur additional charges.',
    'The itinerary is subject to change due to weather conditions, road conditions, or other circumstances beyond our control.',
    'Asia Mystika reserves the right to make necessary alterations to the itinerary without prior notice.',
    'Passengers are responsible for ensuring they have valid travel documents (passport, visa, etc.).',
  ];
}

export function generateCancellationTerms(state) {
  const totalPax = (state.step1?.adults || 0) + (state.step1?.children || 0);
  const isGroup  = totalPax >= 10;
  if (isGroup) {
    return [
      'More than 30 days before departure: 10% of total tour cost',
      '15–30 days before departure: 30% of total tour cost',
      '7–14 days before departure: 50% of total tour cost',
      '3–6 days before departure: 75% of total tour cost',
      'Less than 3 days before departure or no-show: 100% of total tour cost',
    ];
  }
  return [
    'More than 15 days before departure: 10% of total tour cost',
    '8–14 days before departure: 50% of total tour cost',
    '4–7 days before departure: 75% of total tour cost',
    '0–3 days before departure or no-show: 100% of total tour cost',
  ];
}

function buildGuideLine(briefRows) {
  const parts = [];
  for (const r of briefRows || []) {
    const guide = (r.guideType || '').trim();
    if (!guide) continue;
    const city = r.templateCity ? ` in ${getCityLabel(r.templateCity)}` : '';
    parts.push(`Day ${r.dayNum}${city}: ${guide}`);
  }
  if (!parts.length) return '';
  return `Guide assignment by day: ${parts.join('; ')}.`;
}

function anySurchargeSelected(state) {
  for (const sel of flattenSelections(state)) {
    if (sel.hasEarlyCheckin || sel.earlyCheckinDay) return true;
    if (sel.upgradeRoomTypeId) return true;
  }
  return false;
}

function mealsHas(meals, code) {
  if (typeof meals === 'string') return new RegExp('\\b' + code + '\\b', 'i').test(meals);
  return !!(meals?.[code]);
}

function isHalongOvernightTitle(title) {
  const t = (title || '').toLowerCase();
  return t.includes('overnight') || t.includes('night') ||
         (t.includes('cruise') && !t.includes('day cruise'));
}
