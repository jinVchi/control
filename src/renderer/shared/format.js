export const pad = (n) => String(n).padStart(2, '0');

// Milliseconds left → "mm:ss", rounding up so the clock reads 30:00 at the start.
export function fmtClock(ms) {
  const s = Math.ceil(ms / 1000);
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
}

// Epoch ms → "yyyy-mm-dd hh:mm" in local time.
export function fmtWhen(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
