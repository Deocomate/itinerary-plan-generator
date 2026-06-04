import React from "react";
import { X } from "lucide-react";

export default function Modal({ isOpen, onClose, title, children }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 z-[1000] flex items-center justify-center p-5">
      <div className="bg-surface rounded-xl shadow-xl w-full max-w-[700px] max-h-[90vh] flex flex-col">
        {/* Header - shrink-0, không bao giờ scroll */}
        <div className="flex items-center justify-between p-4 px-5 border-b border-border shrink-0">
          <h2 className="font-bold text-[15px]">{title}</h2>
          <button
            onClick={onClose}
            className="text-text-muted hover:bg-bg px-2 py-1 rounded"
          >
            <X size={20} />
          </button>
        </div>

        {/* Body - flex-col, không scroll, để children tự quản lý scroll */}
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          {children}
        </div>
      </div>
    </div>
  );
}
