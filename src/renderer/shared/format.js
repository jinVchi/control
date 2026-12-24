export const pad = (n) => String(n).padStart(2, '0');

// Shown where a unit or plan has no task.
export const NO_TASK = '（未指定任務）';

// What the timer is set to: "類-任務", or just the category when there is no task.
export const fmtFocus = ({ categoryName, taskName }) => (taskName ? `${categoryName}-${taskName}` : categoryName);

// Milliseconds left → "mm:ss", rounding up so the clock reads 35:00 at the start.
export function fmtClock(ms) {
  const s = Math.ceil(ms / 1000);
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
}

// Epoch ms → "yyyy-mm-dd hh:mm" in local time.
export function fmtWhen(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
