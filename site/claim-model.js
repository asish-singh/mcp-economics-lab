/* All ledger amounts are integer USD cents. The three-month window annualizes exactly.
   Inputs are deliberately narrow. Nothing in this module uses the DOM or network. */
const Underwriting = (() => {
  const kinds = {
    revenue: ["recognized", "pipeline"],
    savings: ["removed", "capacity"],
    inference: ["invoice"],
    review: ["payroll"],
    overhead: ["ledger"],
  };
  const labels = {
    revenue: "AI revenue",
    savings: "Labor savings",
    inference: "Inference",
    review: "Human review",
    overhead: "Other recurring costs",
  };
  const group = (k) => (k === "revenue" || k === "savings" ? k : "cost");
  const cost = (k) => group(k) === "cost";
  const check = (ok, msg) => {
    if (!ok) throw Error(msg);
  };
  const sum = (a, fn) => a.reduce((n, x) => n + fn(x), 0);
  const token = (v) => /^[A-Z][A-Z0-9_-]{0,31}$/.test(v);
  function amount(raw, where) {
    check(
      /^(0|[1-9]\d{0,9})(\.\d{1,2})?$/.test(raw),
      where + " — enter unsigned USD with at most two decimal places.",
    );
    const [d, c = ""] = raw.split(".");
    const n = Number(d) * 100 + Number(c.padEnd(2, "0"));
    check(n <= 100000000000, where + " — maximum $1 billion per amount.");
    return n;
  }
  function read(text, header, filename, max) {
    check(
      typeof text === "string" && text.length <= 1000000,
      filename + " — maximum 1 MB.",
    );
    const lines = text
      .replace(/^\uFEFF/, "")
      .replace(/\r\n/g, "\n")
      .replace(/\n$/, "")
      .split("\n");
    check(lines.shift() === header, filename + " — expected header " + header);
    check(
      lines.length && lines.length <= max,
      filename + " — expected 1 to " + max + " rows.",
    );
    return lines.map((s, i) => {
      const cells = s.split(","),
        where = filename + " line " + (i + 2);
      check(
        cells.length === header.split(",").length &&
          cells.every((c) => c.length && c === c.trim()),
        where + " — check fields, commas and spaces.",
      );
      return [where, ...cells];
    });
  }
  function parse(plan, actual) {
    const items = new Map(),
      months = new Set(),
      refs = new Set(),
      controls = new Map(),
      seen = new Set();
    let deal;
    function same(key, where) {
      check(token(key), where + " — invalid case key.");
      if (!deal) deal = key;
      check(deal === key, where + " — different case key.");
    }
    for (const [where, key, id, kind, annual] of read(
      plan,
      "case_id,item_id,kind,annual_usd",
      "Claims",
      100,
    )) {
      same(key, where);
      check(
        token(id) && id !== "TOTAL" && !items.has(id),
        where + " — invalid or duplicate item ID.",
      );
      check(Object.hasOwn(kinds, kind), where + " — unknown kind.");
      items.set(id, { id, kind, claimed: amount(annual, where), records: [] });
    }
    check(
      [...items.values()].some((i) => !cost(i.kind)),
      "Include a revenue or savings line.",
    );
    check(
      [...items.values()].some((i) => i.kind === "inference"),
      "Include inference, even if zero.",
    );
    for (const [where, key, month, id, basis, usd, ref] of read(
      actual,
      "case_id,month,item_id,basis,usd,source_id",
      "Evidence",
      4000,
    )) {
      same(key, where);
      check(
        /^20\d\d-(0[1-9]|1[0-2])$/.test(month),
        where + " — month must be YYYY-MM.",
      );
      months.add(month);
      check(
        token(ref) && !refs.has(ref),
        where + " — invalid or reused source ID " + ref + ".",
      );
      refs.add(ref);
      const value = amount(usd, where);
      if (id === "TOTAL") {
        const pair = month + ":" + basis;
        check(
          ["revenue", "savings", "cost"].includes(basis) && !controls.has(pair),
          where + " — invalid or repeated control.",
        );
        controls.set(pair, { month, basis, value, ref });
        continue;
      }
      const item = items.get(id);
      check(
        item,
        where +
          " — add " +
          id +
          " to claims with zero if management omitted it.",
      );
      check(
        kinds[item.kind].includes(basis),
        where + " — " + id + " expects " + kinds[item.kind].join(" or ") + ".",
      );
      const key2 = id + ":" + month + ":" + basis;
      check(
        !seen.has(key2),
        where + " — repeated item, month and basis. Aggregate first.",
      );
      seen.add(key2);
      item.records.push({
        month,
        basis,
        ref,
        value,
        eligible: basis !== "capacity" && basis !== "pipeline",
      });
    }
    const periods = [...months].sort(),
      serial = (m) => Number(m.slice(0, 4)) * 12 + Number(m.slice(5));
    check(
      periods.length === 3 && serial(periods[2]) - serial(periods[0]) === 2,
      "Provide three consecutive closed months.",
    );
    const rows = [...items.values()];
    for (const i of rows) {
      for (const month of periods)
        check(
          i.records.some((r) => r.month === month),
          i.id + " — missing " + month + ". Use an explicit zero if confirmed.",
        );
      i.observed = 4 * sum(i.records, (r) => (r.eligible ? r.value : 0));
      i.excluded = 4 * sum(i.records, (r) => (r.eligible ? 0 : r.value));
    }
    for (const m of periods)
      for (const g of ["revenue", "savings", "cost"]) {
        const c = controls.get(m + ":" + g);
        check(c, m + " — missing " + g + " control.");
        const total = sum(
          rows.filter((i) => group(i.kind) === g),
          (i) =>
            sum(i.records, (r) => (r.month === m && r.eligible ? r.value : 0)),
        );
        check(
          c.value === total,
          m +
            " — " +
            g +
            " does not reconcile. Eligible rows $" +
            (total / 100).toFixed(2) +
            ", control $" +
            (c.value / 100).toFixed(2) +
            ".",
        );
      }
    return { deal, periods, rows, controls: [...controls.values()] };
  }
  const defaults = { load: 100, rate: 100, retention: 100, multiple: 10 };
  const bounds = {
    load: [50, 300],
    rate: [50, 200],
    retention: [0, 100],
    multiple: [1, 30],
  };
  const ask = {
    revenue:
      "Tie recurring incremental revenue to signed terms and the recognition schedule. Remove pipeline and displaced revenue.",
    savings:
      "Match expense reductions to payroll or cancelled supplier commitments. Separate redeployed time.",
    inference:
      "Reconcile model invoices to usage, retries, minimum commitments and contracted rates.",
    review:
      "Confirm the review queue, staffing cost and escalation rate with operations.",
    overhead:
      "Check recurring hosting, monitoring, licensing and governance costs against the ledger.",
  };
  function run(data, options = {}, held = []) {
    const s = { ...defaults, ...options };
    for (const [k, v] of Object.entries(s))
      check(
        Object.hasOwn(bounds, k) &&
          Number.isInteger(v) &&
          v >= bounds[k][0] &&
          v <= bounds[k][1],
        "Invalid assumption " + k,
      );
    for (const id of held)
      check(
        data.rows.some((i) => i.id === id && !cost(i.kind)),
        "Invalid exclusion.",
      );
    const rows = data.rows.map((i) => {
      const { id, kind, claimed, observed } = i,
        expense = cost(kind),
        hold = held.includes(id);
      const claim = expense ? -claimed : claimed;
      const screened = expense
        ? -Math.max(observed, claimed)
        : Math.min(observed, claimed);
      const factor =
        kind === "inference"
          ? s.load * s.rate
          : kind === "revenue"
            ? 100 * s.retention
            : 10000;
      // Round magnitude half up to the nearest cent using integer arithmetic.
      const impact = hold
        ? 0
        : Math.sign(screened) *
          Math.floor((Math.abs(screened) * factor + 5000) / 10000);
      const gap = claim - impact;
      const reason = hold
        ? "Held by analyst"
        : expense
          ? observed > claimed
            ? claimed
              ? "Cost above plan"
              : "Omitted cost"
            : observed < claimed
              ? "Plan cost retained"
              : "Matched cost"
          : observed < claimed
            ? kind === "savings"
              ? "Savings shortfall"
              : "Revenue shortfall"
            : observed > claimed
              ? "Capped at claim"
              : "Matched benefit";
      return {
        ...i,
        claim,
        screened,
        impact,
        gap,
        reason,
        hold,
        ask: ask[kind],
      };
    });
    const claim = sum(rows, (i) => i.claim),
      screened = sum(rows, (i) => i.screened),
      impact = sum(rows, (i) => i.impact);
    const bridge = Object.keys(kinds).map((kind) => ({
      kind,
      label: labels[kind],
      change: sum(
        rows.filter((i) => i.kind === kind),
        (i) => i.screened - i.claim,
      ),
    }));
    if (impact !== screened)
      bridge.push({ label: "Scenario & holds", change: impact - screened });
    // Continuous threshold before line rounding. All assumptions except volume stay fixed.
    const inference = sum(
      rows.filter((i) => i.kind === "inference"),
      (i) => -i.screened,
    );
    const available = sum(
      rows.filter((i) => i.kind !== "inference"),
      (i) => i.impact,
    );
    const breakEven = inference
      ? Math.max(0, available) / ((inference * s.rate) / 100)
      : null;
    return {
      rows,
      breakEven,
      claim,
      screened,
      impact,
      gap: claim - impact,
      exposure: (claim - impact) * s.multiple,
      bridge,
      s,
    };
  }
  return { parse, run, labels, defaults, cost };
})();
if (typeof module !== "undefined") module.exports = Underwriting;
