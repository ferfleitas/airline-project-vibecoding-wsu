"use client";

import { useRef } from "react";

/** A submit button that asks first. Place it inside the form it submits. */
export function ConfirmButton({ label, question, detail, className }: { label: string; question: string; detail: string; className: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className={className} onClick={() => dialog.current?.showModal()}>
        {label}
      </button>
      <dialog ref={dialog} aria-label={question} className="!m-auto w-[min(28rem,calc(100vw-2rem))] rounded-card border border-hairline bg-canvas p-5 text-body backdrop:bg-black/50">
        <h2 className="h2">{question}</h2>
        <p className="mt-2 text-ui">{detail}</p>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button type="button" className="btn-secondary" autoFocus onClick={() => dialog.current?.close()}>
            Go back
          </button>
          <button type="submit" className="btn-danger" onClick={() => dialog.current?.close()}>
            {label}
          </button>
        </div>
      </dialog>
    </>
  );
}
