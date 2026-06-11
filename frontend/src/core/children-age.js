/**
 * Parse structured children ages from user input.
 * Accepts comma, semicolon, or space separated values: "8, 11, 5" / "8 11 5"
 */
export function parseChildrenAges(input) {
  if (!input || typeof input !== "string") return [];
  return input
    .split(/[,;\s]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const match = part.match(/\d+/);
      return match ? Number(match[0]) : NaN;
    })
    .filter((age) => Number.isFinite(age) && age >= 0);
}

export function hasChildAgeGte(ages, threshold = 9) {
  if (!Array.isArray(ages) || !ages.length) return false;
  return ages.some((age) => age >= threshold);
}

export function formatChildrenAgesForDisplay(ages) {
  if (!Array.isArray(ages) || !ages.length) return "";
  return ages.join(", ");
}
