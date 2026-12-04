// Canvas can't read CSS variables, so these repeat the ones in globals.css.
export const INK = "#eef5ff";
export const ACCENT = "#7fc8ff";
export const GROUND = "#070d1a";

/** Matches the canvas to its displayed size and returns a cleared context. */
export function prepare(canvas: HTMLCanvasElement) {
  const scale = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) {
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
  }
  const g = canvas.getContext("2d")!;
  g.setTransform(scale, 0, 0, scale, 0, 0);
  g.clearRect(0, 0, width, height);
  g.lineCap = g.lineJoin = "round";
  g.textBaseline = "middle";
  const paint = (alpha: number, color = INK) => {
    g.globalAlpha = alpha;
    g.fillStyle = g.strokeStyle = color;
  };
  return { g, width, height, paint, font: getComputedStyle(canvas).fontFamily };
}

export const prefersCalm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
