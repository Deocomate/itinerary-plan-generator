import React from "react";
import { X } from "lucide-react";

const inputClass =
  "w-full border border-border rounded-lg px-3 py-2.5 text-sm text-text bg-white focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-shadow";

export default function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidth = "max-w-[700px]",
}) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/55 backdrop-blur-[2px] z-[1000] flex items-center justify-center p-4 sm:p-6"
      onClick={onClose}
    >
      <div
        className={`bg-surface rounded-xl shadow-2xl w-full ${maxWidth} max-h-[90vh] flex flex-col overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-border shrink-0 bg-white">
          <div className="min-w-0">
            <h2 className="font-bold text-[15px] text-text leading-tight">{title}</h2>
            {subtitle && (
              <p className="mt-1 text-xs text-text-muted leading-relaxed">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 text-text-muted hover:bg-bg hover:text-text p-1.5 rounded-lg transition-colors"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-bg/40">
          <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
          {footer && (
            <div className="shrink-0 flex items-center justify-end gap-2 px-5 py-3.5 border-t border-border bg-white">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export { inputClass };
