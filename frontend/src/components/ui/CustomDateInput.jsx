import React, { useState, useEffect } from "react";
import { Calendar } from "lucide-react";
import { formatDateDDMMYYYY, parseDDMMYYYY } from "../../core/brief-parser";

/**
 * CustomDateInput
 *
 * - Displays date in DD/MM/YYYY format for the user.
 * - Accepts `value` as ISO YYYY-MM-DD from the parent.
 * - Calls `onChange(isoDate)` with YYYY-MM-DD when the value changes.
 * - The native calendar picker is triggered via a hidden <input type="date">
 *   layered under the Calendar icon button.
 *
 * Props:
 *   value       {string}   ISO date "YYYY-MM-DD" (or empty string)
 *   onChange    {function} called with ISO date "YYYY-MM-DD"
 *   className   {string}   extra classes for the wrapper (e.g. border colour overrides)
 *   placeholder {string}   placeholder text (default "DD/MM/YYYY")
 */
export default function CustomDateInput({
  value,
  onChange,
  className = "",
  placeholder = "DD/MM/YYYY",
}) {
  const [displayValue, setDisplayValue] = useState("");

  // Sync prop → display whenever the parent updates the ISO value
  useEffect(() => {
    setDisplayValue(formatDateDDMMYYYY(value));
  }, [value]);

  // User typing directly into the text box
  const handleTextChange = (e) => {
    const raw = e.target.value;
    setDisplayValue(raw);

    // Auto-parse once the user has typed a full DD/MM/YYYY string
    if (raw.length >= 8 && raw.includes("/")) {
      const iso = parseDDMMYYYY(raw);
      if (iso) onChange(iso);
    }
  };

  // On blur: validate & either commit or rollback
  const handleBlur = () => {
    const iso = parseDDMMYYYY(displayValue);
    if (iso) {
      onChange(iso);
      setDisplayValue(formatDateDDMMYYYY(iso));
    } else {
      // Rollback to the last known-good value from props
      setDisplayValue(formatDateDDMMYYYY(value));
    }
  };

  // User picked a date from the native calendar popup
  const handleDatePick = (e) => {
    const iso = e.target.value; // browser always returns YYYY-MM-DD
    if (iso) onChange(iso);
  };

  return (
    <div
      className={`relative flex items-center bg-white border border-border rounded-lg focus-within:border-primary focus-within:ring-1 focus-within:ring-primary/20 ${className}`}
    >
      {/* Visible text input */}
      <input
        type="text"
        value={displayValue}
        onChange={handleTextChange}
        onBlur={handleBlur}
        placeholder={placeholder}
        maxLength={10} // "DD/MM/YYYY" = 10 chars
        className="w-full h-full px-3 py-2 text-sm bg-transparent outline-none"
      />

      {/* Calendar icon button — hidden native date input sits on top */}
      <div className="absolute right-0 top-0 bottom-0 flex items-center justify-center w-10 border-l border-border bg-gray-50 rounded-r-lg overflow-hidden hover:bg-gray-100 cursor-pointer">
        <Calendar size={16} className="text-text-muted absolute pointer-events-none" />
        <input
          type="date"
          value={value || ""}
          onChange={handleDatePick}
          className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
        />
      </div>
    </div>
  );
}
