"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { moment, pounds, signed } from "@/lib/format";
import { totalLoss, weeklyChange, withTrend, type TrackerData, type WeighIn } from "@/lib/weight";
import { TrendGraph } from "./TrendGraph";
import { WeightDialog } from "./WeightDialog";
import { WeightWheel } from "./WeightWheel";

const FIRST_DIAL_POUNDS = 180;
const RANGES = [
  { label: "1M", name: "1 month", days: 30 },
  { label: "3M", name: "3 months", days: 90 },
  { label: "1Y", name: "1 year", days: 365 },
  { label: "All", name: "All time", days: Infinity },
];
const FAILED: Notice = { text: "Couldn't save. Check your connection and try again." };

type Open = { kind: "new" } | { kind: "goal" } | { kind: "edit"; weighIn: WeighIn };
type Notice = { text: string; undo?: () => void };

async function send(method: "PUT" | "DELETE", path: string, body?: unknown) {
  try {
    const response = await fetch(path, { method, body: JSON.stringify(body), signal: AbortSignal.timeout(15_000) });
    if (response.status === 401) location.reload();
    return response.ok;
  } catch {
    return false;
  }
}

export function Tracker({ initial }: { initial: TrackerData }) {
  const [data, setData] = useState(initial);
  const [days, setDays] = useState(90);
  const [entry, setEntry] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState<Open | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [now, setNow] = useState<number | null>(null); // unknown on the server, which is in another time zone
  const changes = useRef(0);
  const pendingId = useRef<string | null>(null); // reused when a save is retried, so it can't be logged twice

  const points = useMemo(() => withTrend(data.weighIns), [data.weighIns]);
  const latest = points.at(-1);
  const loss = totalLoss(points);
  const week = weeklyChange(points);
  const dialled = entry ?? latest?.pounds ?? FIRST_DIAL_POUNDS;

  function stopEntering() {
    pendingId.current = null;
    setEntry(null);
  }

  // Pick up weigh-ins from other devices whenever the app comes back into view.
  useEffect(() => {
    setNow(Date.now());
    const refresh = async () => {
      if (document.visibilityState !== "visible") return;
      setNow(Date.now());
      const before = changes.current;
      const response = await fetch("/api/weigh-ins").catch(() => null);
      if (response?.status === 401) return location.reload();
      if (!response?.ok) return;
      const fresh: TrackerData = await response.json();
      if (changes.current !== before) return;
      setData(fresh);
      // A save that seemed to fail may have arrived after all.
      if (fresh.weighIns.some((w) => w.id === pendingId.current)) stopEntering();
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  async function change(request: Promise<boolean>, apply: (data: TrackerData) => TrackerData) {
    changes.current++;
    const ok = await request;
    changes.current++;
    if (ok) {
      setNow(Date.now());
      setData(apply);
    }
    return ok;
  }
  const put = ({ id, at, pounds }: WeighIn) =>
    change(send("PUT", `/api/weigh-ins/${id}`, { at, pounds }), (d) => ({
      ...d,
      weighIns: [...d.weighIns.filter((w) => w.id !== id), { id, at, pounds }],
    }));
  const remove = (id: string) =>
    change(send("DELETE", `/api/weigh-ins/${id}`), (d) => ({ ...d, weighIns: d.weighIns.filter((w) => w.id !== id) }));
  const putGoal = (goal: number | null) => change(send("PUT", "/api/goal", { pounds: goal }), (d) => ({ ...d, goal }));

  const offerUndo = (text: string, undo: () => Promise<boolean>) =>
    setNotice({ text, undo: async () => setNotice((await undo()) ? null : FAILED) });

  async function log(lb: number, at: number | null) {
    const id = (pendingId.current ??= crypto.randomUUID());
    if (!(await put({ id, at: at ?? Date.now(), pounds: lb }))) return false;
    stopEntering();
    offerUndo(`Logged ${pounds(lb)} lb`, () => remove(id));
    return true;
  }

  async function saveDialled() {
    setSaving(true);
    setNotice(null);
    if (!(await log(dialled, null))) setNotice(FAILED);
    setSaving(false);
  }

  async function deleteWeighIn(weighIn: WeighIn) {
    if (!(await remove(weighIn.id))) return false;
    offerUndo(`Deleted ${pounds(weighIn.pounds)} lb`, () => put(weighIn));
    return true;
  }

  let goalFigure = "Set goal";
  if (data.goal !== null) {
    if (!latest) goalFigure = `${data.goal} lb`;
    else goalFigure = latest.trend <= data.goal ? "Goal reached" : `${pounds(latest.trend - data.goal)} lb`;
  }

  return (
    <main className="tracker">
      <header>
        <div className="stats">
          <div>
            <b>{loss === null ? "–" : `${pounds(Math.abs(loss))} lb`}</b>
            <span>{loss !== null && loss <= -0.05 ? "Total gain" : "Total loss"}</span>
          </div>
          <div>
            <b>{week === null ? "–" : `${signed(week)} lb`}</b>
            <span>Past week</span>
          </div>
          <button onClick={() => setOpen({ kind: "goal" })}>
            <b>{goalFigure}</b>
            <span>{data.goal === null || !latest ? "Goal weight" : `To ${data.goal} lb goal`}</span>
          </button>
        </div>
        <div className="ranges" role="group" aria-label="Time range">
          {RANGES.map((r) => (
            <button key={r.label} aria-label={r.name} aria-pressed={days === r.days} onClick={() => setDays(r.days)}>
              {r.label}
            </button>
          ))}
        </div>
      </header>

      <section className="graph">
        {latest ? (
          <TrendGraph points={points} goal={data.goal} preview={entry} days={days} onEdit={(weighIn) => setOpen({ kind: "edit", weighIn })} />
        ) : (
          <p className="empty">Turn the dial to your weight and save your first weigh-in.</p>
        )}
        {notice && (
          <div className="notice" role="status">
            {notice.text}
            {notice.undo && <button onClick={notice.undo}>Undo</button>}
          </div>
        )}
      </section>

      <WeightWheel value={dialled} disabled={saving} onChange={setEntry}>
        {latest && entry === null ? (
          <div className="reading">
            <span className="dim">Trend weight</span>
            <span className="number">{pounds(latest.trend)}</span>
            <span className="detail dim">
              Latest {pounds(latest.pounds)}
              {now && `, ${moment(latest.at, now)}`}
            </span>
            <div className="buttons">
              <button className="primary" onClick={() => setEntry(latest.pounds)}>Log weight</button>
            </div>
          </div>
        ) : (
          <div className="reading">
            <span className="dim">New weigh-in</span>
            <button className="number" aria-label={`${pounds(dialled)} pounds. Type a weight`} disabled={saving} onClick={() => setOpen({ kind: "new" })}>
              {pounds(dialled)}
            </button>
            <button className="detail dim" disabled={saving} onClick={() => setOpen({ kind: "new" })}>
              lb, now. <u>Change</u>
            </button>
            <div className="buttons">
              {latest && <button disabled={saving} onClick={stopEntering}>Cancel</button>}
              <button className="primary" disabled={saving} onClick={saveDialled}>{saving ? "Saving…" : "Save"}</button>
            </div>
          </div>
        )}
      </WeightWheel>

      {open?.kind === "new" && (
        <WeightDialog title="Log a weigh-in" pounds={dialled} at={Date.now()} onSave={log} onClose={() => setOpen(null)} />
      )}
      {open?.kind === "edit" && (
        <WeightDialog
          title="Edit weigh-in"
          pounds={open.weighIn.pounds}
          at={open.weighIn.at}
          deleteLabel="Delete"
          onSave={(lb, at) => put({ id: open.weighIn.id, at: at ?? open.weighIn.at, pounds: lb })}
          onDelete={() => deleteWeighIn(open.weighIn)}
          onClose={() => setOpen(null)}
        />
      )}
      {open?.kind === "goal" && (
        <WeightDialog
          title="Goal weight"
          pounds={data.goal}
          deleteLabel="Remove goal"
          onSave={putGoal}
          onDelete={data.goal === null ? undefined : () => putGoal(null)}
          onClose={() => setOpen(null)}
        />
      )}
    </main>
  );
}
