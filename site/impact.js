/* Compare two periods locally. All prices are in cents unless labeled USD. */
(function (root) {
  "use strict";
  const engine = typeof module !== "undefined" ? require("./engine.js") : root.lab;
  const header = "period,group,calls,verified,cost_usd";
  const sample = `period,group,calls,verified,cost_usd
1,1,12,1,0.10
1,1,8,1,0.06
1,2,60,0,0.65
1,3,15,1,0.08
1,3,5,1,0.05
2,1,10,1,0.09
2,1,10,1,0.08
2,2,60,0,0.65
2,3,8,0,0.09
2,3,7,1,0.10
2,3,5,1,0.05`;

  function parseGroups(text) {
    const lines = text
      .replace(/^\uFEFF/, "")
      .trim()
      .split(/\r?\n/);
    if (lines.shift() !== header) throw Error("Use the group template with exactly five columns.");
    if (lines.length > 50000) throw Error("Use at most 50,000 runs.");
    const periods = [[], []];
    lines.forEach((line, i) => {
      const m = /^([12]),([1-9]\d{0,3}),(\d{1,7}),([01]),(\d{1,5}(?:\.\d{1,6})?)$/.exec(line);
      if (!m || +m[3] > 1000000)
        throw Error("Check line " + (i + 2) + ". Use the numeric ranges in the template instructions.");
      periods[m[1] - 1].push({
        group: +m[2],
        calls: +m[3],
        verified: +m[4],
        micros: Math.round(+m[5] * 1e6),
      });
    });
    if (periods.some((p) => !p.length)) throw Error("Include runs from both periods 1 and 2.");
    return periods;
  }

  function compare([train, test], cap, rate, rule) {
    const fees = engine.simulate(train, cap, rate);
    const fee = { hybrid: fees.uplift, outcome: fees.perPass, capped: 0 }[rule];
    if (fee === undefined) throw Error("Unknown billing rule.");
    if (fee === null) return null;
    const groups = new Map();
    for (const r of test) {
      if (!groups.has(r.group)) groups.set(r.group, []);
      groups.get(r.group).push(r);
    }
    function price(rows, group) {
      const stats = engine.simulate(rows, cap, rate);
      const bill = (rule === "outcome" ? 0 : stats.capBill) + stats.pass * fee;
      const cost = rows.reduce((sum, r) => sum + r.micros, 0) / 10000;
      return {
        group,
        runs: rows.length,
        passes: stats.pass,
        current: stats.baseline,
        bill,
        change: bill - stats.baseline,
        cost,
        contribution: bill - cost,
      };
    }
    const accounts = Array.from(groups, ([group, rows]) => price(rows, group)).sort(
      (a, b) => b.change - a.change || a.group - b.group,
    );
    return { fee, accounts, total: price(test, "Total") };
  }

  const api = { sample, parseGroups, compare };
  if (typeof module !== "undefined") module.exports = api;
  else root.impact = api;
})(globalThis);
