export const pounds = (n: number) => n.toFixed(1);

export function signed(n: number) {
  const text = Math.abs(n).toFixed(1);
  return text === "0.0" ? text : (n > 0 ? "+" : "−") + text;
}

const midnight = (t: number) => new Date(t).setHours(0, 0, 0, 0);

export function moment(at: number, now = Date.now()) {
  const days = Math.round((midnight(now) - midnight(at)) / 86_400_000);
  const time = new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (days === 0) return `today ${time}`;
  if (days === 1) return `yesterday ${time}`;
  const year = days > 330 ? "numeric" : undefined;
  return `${new Date(at).toLocaleDateString([], { month: "short", day: "numeric", year })}, ${time}`;
}

/** The value a datetime-local input expects, in the device's own time zone. */
export function inputTime(at: number) {
  return new Date(at - new Date(at).getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
