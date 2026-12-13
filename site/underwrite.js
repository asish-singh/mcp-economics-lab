"use strict";
const find = (s) => document.querySelector(s);
const model = Underwriting;
const panel = find("#panel"),
  content = find("#content");
let data = model.parse(sampleDeal.claims, sampleDeal.evidence),
  demo = true,
  held = new Set(),
  result;
const full = (c) =>
  (c < 0 ? "−" : "") +
  "$" +
  (Math.abs(c) / 100).toLocaleString("en-US", {
    minimumFractionDigits: c % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  });
function short(c) {
  if (Math.abs(c) < 100000) return full(c);
  const unit = Math.abs(c) >= 1e11 ? 1e11 : Math.abs(c) >= 1e8 ? 1e8 : 1e5;
  return (
    (c < 0 ? "−" : "") +
    "$" +
    Number((Math.abs(c) / unit).toPrecision(3)) +
    (unit === 1e11 ? "bn" : unit === 1e8 ? "m" : "k")
  );
}
const title = () =>
  data.deal +
  " / " +
  (demo ? "Fictional case" : "Local input") +
  " / " +
  data.periods[0] +
  " to " +
  data.periods[2];
const label = (k) => model.labels[k];
const sign = (n) => (n > 0 ? "+" : "");
function draw(r) {
  const steps = [{ name: "Claim", start: 0, end: r.claim, amount: r.claim }];
  let v = r.claim;
  for (const b of r.bridge) {
    if (!b.change) continue;
    const name =
      {
        revenue: "Revenue",
        savings: "Savings",
        inference: "Models",
        review: "Review",
        overhead: "Other",
      }[b.kind] || "Stress";
    steps.push({ name, start: v, end: v + b.change, amount: b.change });
    v += b.change;
  }
  steps.push({ name: "Scenario", start: 0, end: r.impact, amount: r.impact });
  const high = Math.max(0, ...steps.map((a) => a.end)),
    low = Math.min(0, ...steps.map((a) => a.end));
  const y = (n) => 10 + (80 * (n - low)) / (high - low || 1);
  find("#waterfall").innerHTML =
    '<div class="baseline" style="bottom:' +
    y(0) +
    '%"></div>' +
    steps
      .map(({ name, start, end, amount }, i) => {
        const total = i === 0 || i === steps.length - 1,
          barClass = total
            ? i === 0
              ? "plan"
              : "final"
            : amount > 0
              ? "up"
              : "down";
        return (
          '<div class="step ' +
          barClass +
          '"><div class="bar" style="bottom:' +
          y(Math.min(start, end)) +
          "%;height:" +
          Math.abs(y(start) - y(end)) +
          '%"></div><b style="bottom:' +
          (y(Math.max(start, end)) + 2) +
          '%">' +
          (!total ? sign(amount) : "") +
          short(amount) +
          "</b><span>" +
          name +
          '</span><i style="bottom:' +
          y(end) +
          '%"></i></div>'
        );
      })
      .join("");
}
function requests() {
  return [...result.rows]
    .sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap))
    .slice(0, 3);
}
function boundary(r) {
  if (r.breakEven === null)
    return "No inference cost is modeled, so there is no volume threshold.";
  if (r.breakEven === 0)
    return "The scenario has no positive earnings even before inference costs.";
  return (
    "At the selected unit cost, the annual gain disappears at about " +
    Number(r.breakEven.toPrecision(3)).toLocaleString("en-US", {
      maximumSignificantDigits: 3,
    }) +
    "× base inference volume, with other inputs fixed."
  );
}
function refresh() {
  const params = {};
  for (const input of document.querySelectorAll("#sliders input")) {
    params[input.id] = Number(input.value);
    const formatted = input.value + (input.id === "multiple" ? "×" : "%");
    input.previousElementSibling.textContent = formatted;
    input.setAttribute("aria-valuetext", formatted);
  }
  result = model.run(data, params, [...held]);
  const r = result;
  find("#case").textContent = title();
  find("#summary").innerHTML = [
    ["Management", r.claim],
    ["Screened", r.screened],
    ["Scenario", r.impact],
  ]
    .map(
      ([name, n]) =>
        "<div>" +
        name +
        '<strong title="' +
        full(n) +
        '">' +
        short(n) +
        "</strong></div>",
    )
    .join("");
  const diff = r.exposure < 0 ? "upside" : "gap";
  find("#valLabel").textContent = "Illustrative value " + diff;
  find("#value").textContent = short(Math.abs(r.exposure));
  find("#value").title = full(Math.abs(r.exposure));
  find("#equation").textContent =
    short(Math.abs(r.gap)) +
    " earnings " +
    diff +
    " × " +
    params.multiple +
    " multiple";
  draw(r);
  find("#threshold").textContent = boundary(r);
  const worst = requests()[0];
  find("#notes").innerHTML = worst.gap
    ? "<b>Priority check</b> " +
      worst.id +
      " accounts for " +
      full(Math.abs(worst.gap)) +
      " of annual " +
      (worst.gap < 0 ? "upside" : "shortfall") +
      ". " +
      worst.ask
    : "All scenario amounts match the claim. Check the underlying records and assumptions before relying on these figures.";
  find("#lines").innerHTML =
    '<div class="head"><span>Item</span><span>Claim</span><span>Screened</span><span>Scenario</span><span>Finding</span></div>' +
    r.rows
      .map(
        (i, j) =>
          '<button class="line" data-index="' +
          j +
          '"><span>' +
          label(i.kind) +
          "<small>" +
          i.id +
          "</small></span><span>" +
          full(i.claim) +
          "</span><span>" +
          full(i.screened) +
          "</span><span>" +
          full(i.impact) +
          "</span><span>" +
          i.reason +
          " ↗</span></button>",
      )
      .join("");
  find("#asks").innerHTML = requests()
    .map((i) => "<div><b>" + i.id + "</b><p>" + i.ask + "</p></div>")
    .join("");
  find("#reset").disabled =
    demo &&
    !held.size &&
    Object.keys(params).every((k) => params[k] === model.defaults[k]);
}
function show(html) {
  content.innerHTML = html;
  panel.showModal();
  panel.scrollTop = 0;
}
find("#dismiss").onclick = () => panel.close();
find("#lines").onclick = (e) => {
  const btn = e.target.closest("[data-index]");
  if (!btn) return;
  const i = result.rows[btn.dataset.index];
  show(
    '<div class="kicker">' +
      i.id +
      '</div><h2 id="panelTitle">' +
      label(i.kind) +
      "</h2><p>" +
      i.reason +
      ". " +
      i.ask +
      '</p><div class="table"><table><thead><tr><th>Month</th><th>Basis</th><th>Source</th><th>USD</th></tr></thead><tbody>' +
      i.records
        .map(
          (x) =>
            "<tr><td>" +
            x.month +
            "</td><td>" +
            x.basis +
            (x.eligible ? "" : " *") +
            "</td><td>" +
            x.ref +
            "</td><td>" +
            full(x.value) +
            "</td></tr>",
        )
        .join("") +
      "</tbody></table></div><p>* Pipeline and released capacity are excluded. Source IDs point to the analyst’s own records.</p><dl><dt>Eligible three months</dt><dd>" +
      full(i.observed / 4) +
      "</dd><dt>Annualized × 4</dt><dd>" +
      full(i.observed) +
      "</dd><dt>Annualized excluded</dt><dd>" +
      full(i.excluded) +
      "</dd><dt>Management impact</dt><dd>" +
      full(i.claim) +
      "</dd><dt>Screened impact</dt><dd>" +
      full(i.screened) +
      "</dd><dt>Scenario impact</dt><dd>" +
      full(i.impact) +
      "</dd></dl><p>" +
      ruleText(i) +
      "</p>" +
      (!model.cost(i.kind)
        ? '<button class="solid" id="hold">' +
          (i.hold ? "Restore this benefit" : "Withhold this benefit") +
          "</button>"
        : ""),
  );
  if (find("#hold"))
    find("#hold").onclick = () => {
      if (i.hold) held.delete(i.id);
      else held.add(i.id);
      panel.close();
      refresh();
      find('[data-index="' + btn.dataset.index + '"]').focus({
        preventScroll: true,
      });
    };
};
function ruleText(i) {
  if (i.hold) return "This benefit has been excluded by the analyst.";
  if (i.kind === "inference")
    return (
      "Use the higher cost × " +
      result.s.load +
      "% volume × " +
      result.s.rate +
      "% unit rate."
    );
  if (model.cost(i.kind))
    return "Keep the higher of observed and planned cost.";
  return (
    "Cap observed benefits at the claim." +
    (i.kind === "revenue"
      ? " Retain " + result.s.retention + "% of that amount."
      : "")
  );
}
find("#controls").onclick = () =>
  show(
    '<h2 id="panelTitle">Reconciliation</h2><p>All nine supplied control amounts match eligible monthly totals. Confirm independence and completeness with finance.</p><div class="table"><table><thead><tr><th>Month</th><th>Group</th><th>Control ID</th><th>Matched</th></tr></thead><tbody>' +
      data.controls
        .map(
          (c) =>
            "<tr><td>" +
            c.month +
            "</td><td>" +
            c.basis +
            "</td><td>" +
            c.ref +
            "</td><td>" +
            full(c.value) +
            "</td></tr>",
        )
        .join("") +
      "</tbody></table></div>",
  );
find("#method").onclick = () => show(find("#methodTemplate").innerHTML);
function save(name, text, type = "text/csv") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([text], { type: type + ";charset=utf-8" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function load(next, isSample) {
  data = next;
  demo = isSample;
  held.clear();
  find("#sliders").reset();
}
find("#openImport").onclick = () => {
  show(find("#importTemplate").innerHTML);
  find("#getClaims").onclick = () =>
    save("atlas-claims.csv", sampleDeal.claims);
  find("#getEvidence").onclick = () =>
    save("atlas-evidence.csv", sampleDeal.evidence);
  const form = find("#files");
  form.onsubmit = async (e) => {
    e.preventDefault();
    const button = form.querySelector("button");
    try {
      button.disabled = true;
      const files = [find("#claims").files[0], find("#evidence").files[0]];
      if (files.some((f) => f.size > 1e6))
        throw Error("Maximum file size is 1 MB.");
      const [a, b] = await Promise.all(files.map((f) => f.text()));
      const parsed = model.parse(a, b);
      if (!form.isConnected || !panel.open) return;
      load(
        parsed,
        a.trim() === sampleDeal.claims.trim() &&
          b.trim() === sampleDeal.evidence.trim(),
      );
      panel.close();
    } catch (ex) {
      form.querySelector("#error").textContent =
        ex.message + " Current case unchanged.";
    } finally {
      button.disabled = false;
    }
  };
};
find("#reset").onclick = () =>
  load(model.parse(sampleDeal.claims, sampleDeal.evidence), true);
find("#sliders").oninput = refresh;
find("#sliders").onreset = (e) => {
  e.preventDefault();
  for (const [k, v] of Object.entries(model.defaults)) find("#" + k).value = v;
  refresh();
};
const dollars = (c) => (c / 100).toFixed(2);
find("#download").onclick = () => {
  const s = result.s;
  const out = [
    "case_id,start,end,item_id,kind,claim_usd,annualized_eligible_usd,annualized_excluded_usd,screened_usd,scenario_usd,gap_usd,held,retention_pct,volume_pct,rate_pct,multiple,source_ids",
  ];
  for (const i of result.rows)
    out.push(
      [
        data.deal,
        data.periods[0],
        data.periods[2],
        i.id,
        i.kind,
        ...[i.claim, i.observed, i.excluded, i.screened, i.impact, i.gap].map(
          dollars,
        ),
        i.hold,
        s.retention,
        s.load,
        s.rate,
        s.multiple,
        i.records.map((x) => x.ref).join("|"),
      ].join(","),
    );
  save(data.deal + "-review.csv", out.join("\r\n") + "\r\n");
};
function memo() {
  const r = result,
    s = r.s;
  return (
    '<div class="kicker">AI Margin Intelligence · ' +
    title() +
    "</div><h1>AI earnings review</h1><h2>" +
    full(r.impact) +
    " annual scenario impact</h2><p>Management claims " +
    full(r.claim) +
    ". The three-month screen retains " +
    full(r.screened) +
    " before scenario changes. At " +
    s.multiple +
    "×, the difference between claim and scenario implies " +
    full(Math.abs(r.exposure)) +
    " of illustrative enterprise value " +
    (r.exposure < 0 ? "upside" : "gap") +
    ".</p><p>Revenue retained " +
    s.retention +
    "% · Inference volume " +
    s.load +
    "% · Unit rate " +
    s.rate +
    "% · Held benefits " +
    ([...held].join(", ") || "none") +
    '</p><div class="table"><table><thead><tr><th>Item</th><th>Claim</th><th>Screened</th><th>Scenario</th></tr></thead><tbody>' +
    r.rows
      .map(
        (i) =>
          "<tr><td>" +
          i.id +
          " / " +
          label(i.kind) +
          "</td><td>" +
          full(i.claim) +
          "</td><td>" +
          full(i.screened) +
          "</td><td>" +
          full(i.impact) +
          "</td></tr>",
      )
      .join("") +
    "<tr><th>Total</th><th>" +
    full(r.claim) +
    "</th><th>" +
    full(r.screened) +
    "</th><th>" +
    full(r.impact) +
    "</th></tr></tbody></table></div><p>" +
    boundary(r) +
    "</p><h3>Priority checks</h3>" +
    requests()
      .map(
        (i) => "<p><b>" + i.id + "</b> · " + i.reason + ". " + i.ask + "</p>",
      )
      .join("") +
    "<h3>Basis and limitations</h3><p>All nine supplied controls match. Eligible three-month totals × 4, benefits capped at plan and costs floored at plan. Excludes pipeline and released capacity. Only revenue and inference flex with the specified percentages. Assumes the difference flows to recurring EBITDA at a constant multiple.</p><p>Analyst-supplied classifications. No independent verification, seasonality adjustment or valuation opinion. This is a sensitivity, not an investment recommendation.</p>"
  );
}
addEventListener("beforeprint", () => {
  find("#paper").innerHTML = memo();
});
find("#export").onclick = () => {
  show(
    '<h2 id="panelTitle">Review before sharing</h2><div class="downloads"><button class="solid" id="print">Print / Save PDF</button><button class="text" id="html">Save HTML ↓</button></div><article>' +
      memo() +
      "</article>",
  );
  find("#print").onclick = () => {
    panel.close();
    find("#paper").innerHTML = memo();
    window.print();
  };
  find("#html").onclick = () =>
    save(
      data.deal + "-memo.html",
      '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AI earnings review</title><style>body{font:16px/1.5 system-ui;color:#171538;max-width:760px;margin:5% auto;padding:20px}td,th{padding:8px;text-align:right;border-bottom:1px solid #ddd}td:first-child,th:first-child{text-align:left}table{border-collapse:collapse;width:100%}.table{overflow:auto}.kicker{color:#814332}</style><body>' +
        memo() +
        "</body></html>",
      "text/html",
    );
};
refresh();
setTimeout(() => find("#waterfall").classList.add("ready"), 680);
