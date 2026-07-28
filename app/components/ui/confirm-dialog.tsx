import { useState } from "react";

interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
}

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
}: ConfirmDialogProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      {/* Backdrop overlay */}
      <div 
        className="fixed inset-0 bg-black/80 backdrop-blur-md transition-opacity animate-in fade-in duration-200" 
        onClick={onClose}
      />
      
      {/* Modal Dialog Content */}
      <div className="relative w-full max-w-md bg-[#161920] border border-border/80 rounded-3xl p-6 shadow-2xl space-y-6 animate-in zoom-in-95 duration-200 text-left">
        <div className="space-y-2">
          <h3 className="font-heading font-black text-lg text-foreground tracking-tight">
            {title}
          </h3>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {message}
          </p>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-muted hover:bg-muted/80 text-foreground transition-all cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-destructive hover:bg-destructive/90 text-destructive-foreground transition-all shadow-md shadow-destructive/15 cursor-pointer"
          >
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
}
