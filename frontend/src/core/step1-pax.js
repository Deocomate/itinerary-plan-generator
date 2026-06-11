export const DEFAULT_ADULTS = 2;

export function normalizeStep1(step1 = {}) {
  const adultsRaw = step1.adults ?? step1.adult;
  const adults = Number(adultsRaw);
  const children = Number(step1.children ?? 0);

  const normalized = {
    ...step1,
    adults: Number.isFinite(adults) && adults >= 1 ? adults : DEFAULT_ADULTS,
    children: Number.isFinite(children) && children >= 0 ? children : 0,
  };

  if ("adult" in normalized) {
    delete normalized.adult;
  }

  return normalized;
}

export function getAdultsCount(step1) {
  return normalizeStep1(step1).adults;
}

export function getChildrenCount(step1) {
  return normalizeStep1(step1).children;
}

export function getTotalPax(step1) {
  return Math.max(1, getAdultsCount(step1) + getChildrenCount(step1));
}
