"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { inputTime } from "@/lib/format";
import { MAX_POUNDS, MIN_POUNDS, toTenth } from "@/lib/weight";

type Props = {
  title: string;
  pounds: number | null;
  at?: number; // leave out to hide the time field
  deleteLabel?: string;
  /** Resolves to false when saving failed, which keeps the dialog open. `at` is null if the time wasn't changed. */
  onSave: (pounds: number, at: number | null) => Promise<boolean>;
  onDelete?: () => Promise<boolean>;
  onClose: () => void;
};

export function WeightDialog({ title, pounds, at, deleteLabel, onSave, onDelete, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [openedAt] = useState(() => (at === undefined ? "" : inputTime(at)));

  useEffect(() => {
    if (!dialog.current!.open) dialog.current!.showModal();
    dialog.current!.querySelector("input")!.select();
  }, []);

  async function attempt(action: () => Promise<boolean>) {
    setBusy(true);
    setFailed(false);
    if (await action()) return dialog.current?.close();
    setBusy(false);
    setFailed(true);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const time = String(form.get("time") ?? "");
    const changed = time && time !== openedAt ? Math.min(Date.now(), new Date(time).getTime()) : null;
    attempt(() => onSave(toTenth(Number(form.get("pounds"))), changed));
  }

  return (
    <dialog ref={dialog} onClose={onClose} aria-label={title}>
      <form onSubmit={submit}>
        <h2>{title}</h2>
        <label>
          Weight in pounds
          <input name="pounds" type="number" inputMode="decimal" step="0.1" min={MIN_POUNDS} max={MAX_POUNDS} defaultValue={pounds?.toFixed(1)} required />
        </label>
        {at !== undefined && (
          <label>
            Date and time
            <input name="time" type="datetime-local" defaultValue={openedAt} max={inputTime(Date.now())} />
          </label>
        )}
        {failed && <p role="alert">Couldn&apos;t save. Check your connection and try again.</p>}
        <div className="actions">
          {onDelete && (
            <button type="button" className="delete" disabled={busy} onClick={() => attempt(onDelete)}>
              {deleteLabel}
            </button>
          )}
          <button type="button" onClick={() => dialog.current?.close()}>Cancel</button>
          <button className="primary" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
        </div>
      </form>
    </dialog>
  );
}
