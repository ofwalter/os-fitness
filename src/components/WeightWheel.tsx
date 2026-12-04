"use client";
import { useEffect, useRef, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { ACCENT, prefersCalm, prepare } from "@/lib/canvas";
import { MAX_POUNDS, MIN_POUNDS, toTenth } from "@/lib/weight";

const PIXELS_PER_POUND = 80;

function drawWheel(canvas: HTMLCanvasElement, position: number) {
  const { g, width, paint, font } = prepare(canvas);
  const radius = Math.min(width * 0.58, 330);
  const centerY = radius + 12;
  const middle = Math.round(position * 10);
  const reach = Math.ceil((radius * 1.5 * 10) / PIXELS_PER_POUND);
  g.textAlign = "center";
  g.font = `600 14px ${font}`;
  for (let tenth = middle - reach; tenth <= middle + reach; tenth++) {
    const offset = (tenth / 10 - position) * PIXELS_PER_POUND;
    const whole = tenth % 10 === 0;
    const length = whole ? 24 : tenth % 5 === 0 ? 16 : 9;
    const sin = Math.sin(offset / radius);
    const cos = Math.cos(offset / radius);
    const fade = Math.max(0, 1 - Math.abs(offset) / Math.min(width / 2, radius * 1.5));
    const at = (r: number) => [width / 2 + sin * r, centerY - cos * r] as const;
    paint(fade * (whole ? 0.9 : 0.4));
    g.lineWidth = whole ? 2 : 1.2;
    g.beginPath();
    g.moveTo(...at(radius));
    g.lineTo(...at(radius - length));
    g.stroke();
    if (whole) g.fillText(String(tenth / 10), ...at(radius - 40));
  }
  paint(1, ACCENT);
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(width / 2, 8);
  g.lineTo(width / 2, 38);
  g.stroke();
}

type Props = { value: number; disabled: boolean; onChange: (pounds: number) => void; children: ReactNode };

export function WeightWheel({ value, disabled, onChange, children }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const position = useRef(value); // finer than a tenth, so the wheel turns smoothly
  const glide = useRef(0);
  const drag = useRef({ down: false, moved: false, startX: 0, startPosition: 0, x: 0, time: 0, speed: 0 });

  const draw = () => {
    if (canvas.current) drawWheel(canvas.current, position.current);
  };
  const stop = () => cancelAnimationFrame(glide.current);

  function turnTo(next: number) {
    position.current = Math.min(MAX_POUNDS, Math.max(MIN_POUNDS, next));
    draw();
    onChange(toTenth(position.current));
  }

  useEffect(() => {
    if (toTenth(position.current) !== value) {
      stop();
      position.current = value;
    }
    draw();
  }, [value]);

  useEffect(() => {
    if (disabled) stop();
  }, [disabled]);

  useEffect(() => {
    const observer = new ResizeObserver(draw);
    observer.observe(canvas.current!);
    document.fonts.ready.then(draw);
    return () => {
      observer.disconnect();
      stop();
    };
  }, []);

  function onPointerDown(e: PointerEvent) {
    stop();
    drag.current = { down: !disabled, moved: false, startX: e.clientX, startPosition: position.current, x: e.clientX, time: e.timeStamp, speed: 0 };
  }

  function onPointerMove(e: PointerEvent<HTMLElement>) {
    const d = drag.current;
    if (!d.down || disabled) return;
    if (!d.moved) {
      if (Math.abs(e.clientX - d.startX) < 5) return;
      d.moved = true;
      d.startX = e.clientX;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    d.speed = 0.6 * d.speed + (0.4 * (d.x - e.clientX)) / Math.max(1, e.timeStamp - d.time);
    d.x = e.clientX;
    d.time = e.timeStamp;
    turnTo(d.startPosition + (d.startX - e.clientX) / PIXELS_PER_POUND);
  }

  function onPointerUp(e: PointerEvent) {
    const d = drag.current;
    if (!d.down) return;
    d.down = false;
    if (!d.moved || disabled) {
      position.current = toTenth(position.current);
      draw();
      return;
    }
    let speed = e.timeStamp - d.time > 80 || prefersCalm() ? 0 : d.speed;
    const step = () => {
      speed *= 0.93;
      if (Math.abs(speed) < 0.03) return turnTo(toTenth(position.current));
      turnTo(position.current + (speed * 16) / PIXELS_PER_POUND);
      glide.current = requestAnimationFrame(step);
    };
    step();
  }

  // A drag that ends on a button must not press it. Keyboard clicks have detail 0.
  function onClickCapture(e: MouseEvent) {
    if (drag.current.moved && e.detail > 0) e.stopPropagation();
  }

  function onKeyDown(e: KeyboardEvent) {
    const step = { ArrowUp: 0.1, ArrowRight: 0.1, ArrowDown: -0.1, ArrowLeft: -0.1, PageUp: 1, PageDown: -1 }[e.key];
    if (!step || disabled) return;
    e.preventDefault();
    stop();
    turnTo(toTenth(position.current + step));
  }

  return (
    <section
      className="wheel"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onClickCapture={onClickCapture}
    >
      <canvas
        ref={canvas}
        role="slider"
        tabIndex={0}
        aria-label="Weight in pounds"
        aria-valuemin={MIN_POUNDS}
        aria-valuemax={MAX_POUNDS}
        aria-valuenow={value}
        onKeyDown={onKeyDown}
      />
      {children}
    </section>
  );
}
