"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import { ACCENT, GROUND, INK, prefersCalm, prepare } from "@/lib/canvas";
import { moment, pounds } from "@/lib/format";
import { DAY, type TrendPoint } from "@/lib/weight";

const PAD = { left: 46, right: 22, top: 20, bottom: 34 };

type Props = {
  points: TrendPoint[]; // at least one
  goal: number | null;
  preview: number | null; // the weight being dialled in, before it is saved
  days: number;
  onEdit: (point: TrendPoint) => void;
};
type View = { from: number; to: number; low: number; high: number };

function viewFor({ points, goal, preview, days }: Props): View {
  const to = Math.max(Date.now(), points.at(-1)!.at);
  const from = Math.min(to - DAY, Math.max(points[0].at, to - days * DAY));
  const shown = points.filter((p) => p.at >= from).flatMap((p) => [p.pounds, p.trend]);
  shown.push(points.at(-1)!.trend);
  if (preview !== null) shown.push(preview);
  let low = Math.min(...shown);
  let high = Math.max(...shown);
  // Include the goal only when it is near enough not to flatten the trend.
  const reach = Math.max(2, (high - low) * 0.6);
  if (goal !== null && goal < low && low - goal < reach) low = goal;
  if (goal !== null && goal > high && goal - high < reach) high = goal;
  const margin = Math.max(1, (high - low) * 0.08);
  return { from, to, low: low - margin, high: high + margin };
}

/** A curve that never overshoots the trend weights it passes through. */
function trace(g: CanvasRenderingContext2D, p: [number, number][]) {
  g.beginPath();
  g.moveTo(...p[0]);
  const slopes = p.slice(1).map(([x, y], i) => (y - p[i][1]) / Math.max(0.01, x - p[i][0]));
  const tangent = (i: number) => {
    const before = slopes[i - 1] ?? slopes[i];
    const after = slopes[i] ?? before;
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  };
  for (let i = 0; i < slopes.length; i++) {
    const [x1, y1] = p[i];
    const [x2, y2] = p[i + 1];
    const third = (x2 - x1) / 3;
    g.bezierCurveTo(x1 + third, y1 + tangent(i) * third, x2 - third, y2 - tangent(i + 1) * third, x2, y2);
  }
}

function scales(canvas: HTMLCanvasElement, view: View) {
  const right = canvas.clientWidth - PAD.right;
  const bottom = canvas.clientHeight - PAD.bottom;
  return {
    right,
    bottom,
    x: (at: number) => PAD.left + ((at - view.from) / (view.to - view.from)) * (right - PAD.left),
    y: (lb: number) => PAD.top + ((view.high - lb) / (view.high - view.low)) * (bottom - PAD.top),
  };
}

function drawGraph(canvas: HTMLCanvasElement, view: View, { points, goal, preview }: Props, inspected: TrendPoint | null) {
  const { g, width, paint, font } = prepare(canvas);
  const { x, y, right, bottom } = scales(canvas, view);
  const span = view.to - view.from;
  const dot = (cx: number, cy: number, r: number) => {
    g.beginPath();
    g.arc(cx, cy, r, 0, 7);
    g.fill();
  };
  const line = (x1: number, y1: number, x2: number, y2: number) => {
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
  };

  g.font = `500 13px ${font}`;
  g.lineWidth = 1;
  g.textAlign = "right";
  const most = bottom - PAD.top < 200 ? 3 : 5;
  const step = [1, 2, 5, 10, 20, 50, 100].find((s) => (view.high - view.low) / s <= most) ?? 200;
  for (let lb = Math.ceil(view.low / step) * step; lb <= view.high; lb += step) {
    paint(0.09);
    line(PAD.left, y(lb), right, y(lb));
    paint(0.6);
    g.fillText(String(lb), PAD.left - 10, y(lb));
  }
  const labels = span < 3 * DAY ? 2 : right - PAD.left < 420 ? 3 : 5;
  const style: Intl.DateTimeFormatOptions = span > 330 * DAY ? { month: "short", year: "numeric" } : { month: "short", day: "numeric" };
  for (let i = 0; i < labels; i++) {
    const part = i / (labels - 1);
    g.textAlign = i === 0 ? "left" : part === 1 ? "right" : "center";
    const text = part === 1 ? "Today" : new Date(view.from + span * part).toLocaleDateString([], style);
    g.fillText(text, PAD.left + (right - PAD.left) * part, bottom + 18);
  }

  const curve = points.map((p): [number, number] => [x(p.at), y(p.trend)]);
  const continues = points[0].at < view.from - DAY;
  g.save();
  g.beginPath();
  g.rect(PAD.left - (continues ? 0 : 14), 0, width, bottom + 1);
  g.clip();
  // Fading echoes beneath the trend, purely for depth.
  g.lineWidth = 1.2;
  for (let i = 1; i < 9; i++) {
    g.save();
    g.translate(0, i * 11);
    paint(0.2 * (1 - i / 9), ACCENT);
    trace(g, curve);
    g.stroke();
    g.restore();
  }
  paint(0.42);
  for (const p of points) if (p.at >= view.from) dot(x(p.at), y(p.pounds), span < 45 * DAY ? 4 : 2.6);
  for (const [thickness, alpha] of [[24, 0.05], [14, 0.09], [7, 0.18], [3, 1]]) {
    paint(alpha, ACCENT);
    g.lineWidth = thickness;
    trace(g, curve);
    g.stroke();
  }
  g.restore();

  if (goal !== null) {
    const below = goal <= view.low;
    const above = goal >= view.high;
    g.textAlign = "left";
    if (!below && !above) {
      paint(0.75, ACCENT);
      g.lineWidth = 1.5;
      line(PAD.left, y(goal), right, y(goal));
    }
    paint(0.9);
    g.fillText(`Goal ${goal}${below ? " ↓" : above ? " ↑" : ""}`, PAD.left + 8, below ? bottom - 11 : above ? PAD.top - 8 : y(goal) - 11);
  }

  const [endX, endY] = curve.at(-1)!;
  paint(0.22, ACCENT);
  dot(endX, endY, 14);
  paint(1, ACCENT);
  dot(endX, endY, 6);

  if (preview !== null) {
    paint(1, GROUND);
    dot(x(view.to), y(preview), 8);
    paint(1, INK);
    g.lineWidth = 2.5;
    g.stroke();
  }
  if (inspected) {
    const at = x(inspected.at);
    paint(0.35);
    g.lineWidth = 1;
    line(at, PAD.top, at, bottom);
    paint(1);
    dot(at, y(inspected.pounds), 5);
    paint(1, ACCENT);
    dot(at, y(inspected.trend), 6);
  }
}

export function TrendGraph(props: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const view = useRef<View | null>(null);
  const frame = useRef(0);
  const press = useRef({ x: 0, y: 0, held: false });
  const hide = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [inspectedId, setInspectedId] = useState<string | null>(null);
  const inspected = props.points.find((p) => p.id === inspectedId) ?? null;
  const latest = useRef({ props, inspected });

  function render() {
    frame.current = 0;
    if (!canvas.current) return;
    const { props, inspected } = latest.current;
    const target = viewFor(props);
    const current = view.current;
    let moving = false;
    if (!current || prefersCalm()) {
      view.current = target;
    } else {
      for (const key of ["from", "to", "low", "high"] as const) {
        const gap = target[key] - current[key];
        const far = Math.abs(gap) > (key === "low" || key === "high" ? 0.01 : (target.to - target.from) / 2000);
        current[key] = far ? current[key] + gap * 0.17 : target[key];
        moving ||= far;
      }
    }
    drawGraph(canvas.current, view.current!, props, inspected);
    if (inspected && tip.current) {
      const { x, y, bottom } = scales(canvas.current, view.current!);
      const half = tip.current.offsetWidth / 2 + 8;
      const inTopHalf = y(inspected.trend) < (PAD.top + bottom) / 2;
      tip.current.style.left = `${Math.max(half, Math.min(canvas.current.clientWidth - half, x(inspected.at)))}px`;
      tip.current.style.top = `${inTopHalf ? bottom - tip.current.offsetHeight - 6 : PAD.top - 10}px`;
    }
    if (moving) schedule();
  }
  function schedule() {
    if (!frame.current) frame.current = requestAnimationFrame(render);
  }

  useEffect(() => {
    latest.current = { props, inspected };
    schedule();
  });

  useEffect(() => {
    const observer = new ResizeObserver(schedule);
    observer.observe(canvas.current!);
    document.fonts.ready.then(schedule);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      clearTimeout(hide.current);
    };
  }, []);

  const place = (e: MouseEvent) => {
    const box = canvas.current!.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };

  function nearest(distance: (p: TrendPoint, s: ReturnType<typeof scales>) => number) {
    if (!view.current) return null;
    const s = scales(canvas.current!, view.current);
    let best: { point: TrendPoint; distance: number } | null = null;
    for (const point of props.points) {
      if (point.at < view.current.from) continue;
      const d = distance(point, s);
      if (!best || d < best.distance) best = { point, distance: d };
    }
    return best;
  }

  function inspect(e: PointerEvent) {
    clearTimeout(hide.current);
    const { x } = place(e);
    setInspectedId(nearest((p, s) => Math.abs(s.x(p.at) - x))?.point.id ?? null);
  }

  function release(e: PointerEvent) {
    press.current.held = false;
    if (e.pointerType !== "mouse") hide.current = setTimeout(() => setInspectedId(null), 1500);
  }

  function openTapped(e: MouseEvent) {
    const { x, y } = place(e);
    if (Math.hypot(x - press.current.x, y - press.current.y) > 7) return;
    const hit = nearest((p, s) => Math.hypot(s.x(p.at) - x, s.y(p.pounds) - y));
    if (!hit || hit.distance > 22) return;
    setInspectedId(null);
    props.onEdit(hit.point);
  }

  function onKeyDown(e: KeyboardEvent) {
    const last = props.points.length - 1;
    const index = props.points.findIndex((p) => p.id === inspectedId);
    if (e.key === "ArrowLeft") setInspectedId(props.points[index < 0 ? last : Math.max(0, index - 1)].id);
    else if (e.key === "ArrowRight") setInspectedId(props.points[index < 0 ? last : Math.min(last, index + 1)].id);
    else if (e.key === "Enter" && inspected) props.onEdit(inspected);
    else return;
    e.preventDefault();
  }

  return (
    <>
      <canvas
        ref={canvas}
        tabIndex={0}
        role="application"
        aria-label="Weight graph. Use the left and right arrow keys to move between weigh-ins, and Enter to edit one."
        onPointerDown={(e) => {
          press.current = { ...place(e), held: true };
          inspect(e);
        }}
        onPointerMove={(e) => {
          if (e.pointerType === "mouse" || press.current.held) inspect(e);
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") setInspectedId(null);
        }}
        onClick={openTapped}
        onKeyDown={onKeyDown}
        onBlur={() => setInspectedId(null)}
      />
      {inspected && (
        <div className="tip" ref={tip} role="status">
          <b>Trend {pounds(inspected.trend)} lb</b>
          Weighed {pounds(inspected.pounds)}, {moment(inspected.at)}
        </div>
      )}
    </>
  );
}
