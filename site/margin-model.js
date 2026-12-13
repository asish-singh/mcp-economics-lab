// Beacon's October baseline. Lost accounts keep their costs for this billing period.
function compareBeacon({ volume, removed, review, fee, lost }) {
  const scale = volume / 100;
  const hold = 50000 - 30000 * scale;
  const retry = hold + (removed ? (6000 * scale * removed) / 100 - review : 0);
  const price = hold + (5 - lost) * fee - 2400 * lost;
  return { hold, retry, price };
}
if (typeof module !== "undefined") module.exports = compareBeacon;
