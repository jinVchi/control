// A "day" runs from 03:00 to 03:00 local time: late-night work (00:00–02:59)
// belongs to the day before.
const DAY_START_HOUR = 3;

function dayKey(date) {
  const shifted = new Date(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours() - DAY_START_HOUR);
  const pad = (n) => String(n).padStart(2, '0');
  return `${shifted.getFullYear()}-${pad(shifted.getMonth() + 1)}-${pad(shifted.getDate())}`;
}

module.exports = { dayKey, DAY_START_HOUR };
