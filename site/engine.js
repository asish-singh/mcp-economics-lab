/* Plain JavaScript so the same simulator runs offline in the browser and in Node. */
(function (root) {
  "use strict";

  function parse(text) {
    const lines = text
      .replace(/^\uFEFF/, "")
      .trim()
      .split(/\r?\n/);
    if (lines.shift()?.trim() !== "calls,verified") {
      throw Error('Use exactly two columns, with the header "calls,verified".');
    }
    if (!lines.length || lines.length > 50000) throw Error("Use between 1 and 50,000 runs.");
    return lines.map((line, i) => {
      const item = /^\s*(\d{1,7})\s*,\s*([01])\s*$/.exec(line);
      if (!item || +item[1] > 1000000)
        throw Error(
          "Check line " + (i + 2) + ". Use a call count from 0 to 1,000,000 and a result of 1 or 0.",
        );
      return { calls: +item[1], verified: +item[2] };
    });
  }

  function simulate(rows, cap, cents) {
    if (
      !Number.isInteger(cap) ||
      cap < 1 ||
      cap > 100 ||
      !Number.isInteger(cents) ||
      cents < 1 ||
      cents > 100
    )
      throw RangeError("Cap and rate must be integers between 1 and 100.");
    let pass = 0,
      calls = 0,
      failed = 0,
      capped = 0,
      failedCapped = 0;
    for (const r of rows) {
      const count = r.calls;
      pass += r.verified;
      calls += count;
      capped += Math.min(count, cap);
      if (!r.verified) {
        failed += count;
        failedCapped += Math.min(count, cap);
      }
    }
    const baseline = calls * cents;
    const capBill = capped * cents;
    const extra = baseline - capBill;
    return {
      n: rows.length,
      pass,
      calls,
      failed,
      capped,
      failedCapped,
      baseline,
      capBill,
      extra,
      failedBill: failed * cents,
      failedCapBill: failedCapped * cents,
      uplift: pass ? extra / pass : null,
      perPass: pass ? baseline / pass : null,
    };
  }

  const api = { parse, simulate };
  if (typeof module !== "undefined") module.exports = api;
  else root.lab = api;
})(globalThis);
