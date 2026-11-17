"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Icon } from "@/components/shell/icon";

export function InspectorDialog({
  open,
  onOpenChange,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      onOpenChange(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  return (
    <dialog
      ref={ref}
      aria-modal="true"
      aria-labelledby={titleId}
      onClose={() => onOpenChange(false)}
      onCancel={(event) => {
        event.preventDefault();
        onOpenChange(false);
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onOpenChange(false);
      }}
      className="m-auto max-h-[min(85vh,720px)] w-[calc(100%-2rem)] max-w-[440px] overflow-hidden rounded-2xl border-0 bg-canvas p-0 text-ink shadow-xl backdrop:bg-command/50 backdrop:backdrop-blur-[2px] open:flex open:flex-col"
    >
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 bg-surface-raised px-4">
        <div className="flex items-center gap-2">
          <Icon name="analytics" className="text-[20px] text-primary" />
          <h2 id={titleId} className="text-[15px] font-semibold text-ink">Inspector</h2>
          <span className="rounded-full bg-primary-tint px-2 py-0.5 text-[11px] font-semibold text-primary">MCI</span>
        </div>
        <button
          type="button"
          aria-label="Close inspector"
          onClick={() => onOpenChange(false)}
          className="flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-ink"
        >
          <Icon name="close" className="text-[20px]" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
    </dialog>
  );
}
