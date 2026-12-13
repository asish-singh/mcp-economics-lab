"use strict";
const $ = (id) => document.getElementById(id);
const fmt = (n) => n.toLocaleString("en-US");
const usd = (c) => (c / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
const precise = (c) =>
  (c / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 4,
    minimumFractionDigits: 2,
  });
const share = (a, b) => (b ? ((a / b) * 100).toFixed(1) + "%" : "n/a");
const models = ["Claude Sonnet 4", "Gemini 2.5 Pro", "GPT-5 low"];
const historyRows = panel.rows.map(([task, model, trial, calls, verified]) => ({
  task,
  model,
  trial,
  calls,
  verified,
}));
let localRows, exportTable;

function linework() {
  // One family of tilted ellipses, like the guilloche lines on a banknote.
  for (let i = 0; i < 116; i++) {
    const t = i / 115,
      a = 2 * Math.PI * t;
    const ellipse = document.createElementNS("http://www.w3.org/2000/svg", "ellipse");
    const specs = {
      cx: 320 + 28 * Math.sin(2 * a),
      cy: 310 + 27 * Math.cos(2 * a),
      rx: 276 + 17 * Math.cos(3 * a),
      ry: 123 + 32 * Math.sin(3 * a),
      transform: "rotate(" + (t * 180 - 24) + " 320 310)",
    };
    for (const k in specs) ellipse.setAttribute(k, specs[k]);
    $("threads").append(ellipse);
  }
}
function render() {
  showImpact();
  const value = $("population").value,
    rate = +$("rate").value,
    cap = +$("cap").value;
  const rows =
    value === "local" ? localRows : historyRows.filter((r) => value === "all" || r.model === +value);
  const d = lab.simulate(rows, cap, rate);
  stressTest(rows, cap, rate, value === "local");
  $("limit").value = cap;
  $("price").value = usd(rate);
  $("rate").setAttribute("aria-valuetext", rate + " cents");
  $("summary").textContent =
    fmt(d.n) + " runs · " + fmt(d.pass) + " passed · " + fmt(d.calls) + " calls";
  const cases = [
    ["Per call", d.baseline, d.failedBill, usd(rate) + " per attempt"],
    ["Capped", d.capBill, d.failedCapBill, "Up to " + cap + " calls per run"],
    [
      "Hybrid",
      d.pass ? d.baseline : null,
      d.pass ? d.failedCapBill : null,
      d.pass ? "Capped + " + precise(d.uplift) + " per pass" : "Needs a verified pass",
    ],
    [
      "Per completion",
      d.pass ? d.baseline : null,
      d.pass ? 0 : null,
      d.pass ? precise(d.perPass) + " per pass" : "Needs a verified pass",
    ],
  ];
  $("charts").replaceChildren();
  exportTable = [
    [
      "sample",
      "runs",
      "passes",
      "calls",
      "price_usd",
      "cap",
      "rule",
      "total_usd",
      "failed_runs_usd",
      "completion_fee_usd",
    ],
  ];
  for (const [index, [label, bill, no, about]] of cases.entries()) {
    const block = document.createElement("div");
    block.className = "chart";
    const width = (amount) => (d.baseline && bill !== null ? (100 * amount) / d.baseline : 0);
    const text = bill === null ? "Unavailable" : usd(bill);
    const detail =
      no === null ? "" : usd(no) + " on failed runs" + (bill ? " · " + share(no, bill) : "");
    block.innerHTML =
      '<div class="chart-label"><span>' +
      label +
      "</span><b>" +
      text +
      "</b></div>" +
      '<div class="track" aria-hidden="true"><i style="width:' +
      width(bill - no) +
      '%"></i><i style="width:' +
      width(no) +
      '%"></i></div>' +
      '<div class="chart-info"><span>' +
      about +
      "</span><span>" +
      detail +
      "</span></div>";
    $("charts").append(block);
    const amount = (x) => (x === null ? "" : (x / 100).toFixed(2));
    const fee = [0, 0, d.uplift, d.perPass][index];
    exportTable.push([
      $("population").selectedOptions[0].textContent,
      d.n,
      d.pass,
      d.calls,
      amount(rate),
      cap,
      label,
      amount(bill),
      amount(no),
      fee === null ? "" : (fee / 100).toFixed(8),
    ]);
  }
  $("decision").textContent =
    d.pass && !d.extra
      ? "The cap leaves the bill unchanged."
      : d.pass
        ? "A " + precise(d.uplift) + " completion fee closes the gap."
        : "No completion fee can be estimated.";
  $("rationale").textContent =
    d.pass && !d.extra
      ? "No run exceeds this cap. The hybrid needs no additional fee. Lower the cap to test a stricter limit."
      : d.pass
        ? "The cap removes " +
          usd(d.extra) +
          " in charges. Spread that amount across " +
          fmt(d.pass) +
          " verified " +
          (d.pass === 1 ? "pass" : "passes") +
          " to match the per-call bill. The hybrid and per-completion totals use unrounded fees. Check that your platform can verify the result before charging for it."
        : "No run in this sample passed. Billing exclusively for completion would return $0. Check the outcome definition before selecting a price.";
}
function clearPrivate() {
  localRows = undefined;
  $("population").querySelector('[value="local"]')?.remove();
  $("file").value = "";
  $("local").lastChild.textContent = " Use my own CSV";
  $("error").textContent = "";
}
$("reset").onclick = () => {
  clearPrivate();
  clearGroups();
  $("holdout").value = 4;
  $("rate").value = 2;
  $("cap").value = 20;
  $("population").value = "all";
  render();
};
$("population").onchange = () => {
  if ($("population").value !== "local") clearPrivate();
  render();
};
$("cap").oninput = $("rate").oninput = render;
$("local").onclick = () => {
  $("error").textContent = "";
  $("importer").showModal();
};
$("file").onchange = async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    if (f.size > 1000000) throw Error("The file must be 1 MB or smaller.");
    const data = lab.parse(await f.text());
    if (!$("importer").open) return;
    clearPrivate();
    localRows = data;
    $("population").add(new Option("My local sample", "local", false, true));
    $("local").lastChild.textContent = " Replace my CSV";
    render();
    $("importer").close();
    $("population").focus();
  } catch (err) {
    $("error").textContent = err.message;
  } finally {
    e.target.value = "";
  }
};
$("download").onclick = () => {
  saveCSV("mcp-pricing-comparison.csv", exportTable);
};
function saveCSV(filename, rows) {
  const a = document.createElement("a");
  a.download = filename;
  a.href = URL.createObjectURL(
    new Blob([rows.map((line) => line.join(",")).join("\r\n") + "\r\n"], {
      type: "text/csv",
    }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
const display = (t) => t.replace("__", " / ").replaceAll("_", " ");
function records() {
  const task = $("task").value;
  $("sourceRows").replaceChildren();
  for (const row of historyRows.filter((r) => task === "all" || +task === r.task)) {
    const tr = $("sourceRows").insertRow(),
      a = document.createElement("a");
    const title = panel.tasks[row.task];
    a.href =
      panel.base + panel.models[row.model] + "__notion/run-" + row.trial + "/" + title + "/meta.json";
    a.textContent = models[row.model] + " · " + display(title);
    tr.insertCell().append(a);
    for (const v of [row.trial, row.calls, row.verified ? "Pass" : "Fail"])
      tr.insertCell().textContent = v;
  }
}
$("task").add(new Option("All tasks", "all"));
panel.tasks.forEach((task, i) => $("task").add(new Option(display(task), i)));
$("task").onchange = records;
$("inspect").ontoggle = () => {
  if ($("inspect").open) records();
};

function stressTest(rows, cap, rate, custom) {
  const trial = +$("holdout").value;
  const cut = Math.floor(rows.length * 0.75);
  const train = custom ? rows.slice(0, cut) : rows.filter((r) => r.trial !== trial);
  const test = custom ? rows.slice(cut) : rows.filter((r) => r.trial === trial);
  $("trialField").hidden = custom;
  $("stressIntro").textContent = custom
    ? "Use the first 75% of rows, rounded down, to set the rates. Apply those rates to the remaining rows in file order. Check that the two groups are representative before interpreting results."
    : "Set the rates using three trials, then freeze them. Apply those rates to the remaining trial and compare each bill with what per-call billing would have charged.";
  $("stressTable").replaceChildren();
  if (!train.length || !test.length) {
    $("stressReadout").textContent = "Include at least two runs to compare sample groups.";
    return;
  }
  const a = lab.simulate(train, cap, rate),
    b = lab.simulate(test, cap, rate);
  const cases = [
    ["Per call", usd(rate) + " / call", b.baseline],
    ["Capped", cap + " calls max.", b.capBill],
    [
      "Hybrid",
      a.pass ? "Cap + " + precise(a.uplift) + " / pass" : "No rate",
      a.pass ? b.capBill + b.pass * a.uplift : null,
    ],
    [
      "Per completion",
      a.pass ? precise(a.perPass) + " / pass" : "No rate",
      a.pass ? b.pass * a.perPass : null,
    ],
  ];
  const table = document.createElement("table");
  table.innerHTML =
    "<thead><tr><th>Rule</th><th>Frozen rate</th><th>Test bill</th><th>vs. per call</th></tr></thead>";
  const tbody = table.createTBody();
  for (const [name, fee, bill] of cases) {
    const tr = tbody.insertRow(),
      delta = bill - b.baseline;
    const change =
      !b.baseline || bill === null
        ? "—"
        : (delta > 0.000001 ? "+" : "") + ((100 * delta) / b.baseline).toFixed(1) + "%";
    for (const v of [name, fee, bill === null ? "—" : usd(bill), change])
      tr.insertCell().textContent = v;
  }
  $("stressTable").append(table);
  $("stressReadout").textContent =
    "Pricing sample: " +
    a.pass +
    " passes in " +
    a.n +
    " runs. Test sample: " +
    b.pass +
    " passes in " +
    b.n +
    " runs. " +
    (a.pass
      ? "The model uses unrounded rates. "
      : "No verified passes to price in the first sample. ") +
    (custom
      ? "The comparison assumes no change in customer behavior."
      : "These trials repeat the same tasks, so this measures sensitivity to a different attempt, not demand from new customers.");
}
$("holdout").onchange = render;
const exampleGroups = impact.parseGroups(impact.sample);
let importedGroups, groupExport;

function showImpact() {
  const cap = +$("cap").value,
    rate = +$("rate").value,
    rule = $("rule").value;
  const data = importedGroups || exampleGroups;
  const result = impact.compare(data, cap, rate, rule);
  const source = importedGroups ? "Local groups" : "Fictional example";
  $("groupSource").textContent =
    source +
    " · " +
    fmt(data[0].length) +
    (data[0].length === 1 ? " run" : " runs") +
    " to set prices · " +
    fmt(data[1].length) +
    (data[1].length === 1 ? " run" : " runs") +
    " to test";
  $("groupClear").hidden = !importedGroups;
  $("groupRows").replaceChildren();
  $("groupSave").hidden = $("groupTable").hidden = !result;
  groupExport = undefined;
  if (!result) {
    $("impactTitle").textContent = "No verified passes in period 1.";
    $("impactNote").textContent =
      "A completion price needs at least one success. Select Capped to compare calls alone.";
    $("groupCaveat").textContent = "";
    return;
  }
  const { fee, accounts, total } = result;
  const rises = accounts.filter((a) => a.change > 1e-7).length;
  const below = accounts.filter((a) => a.contribution < -1e-7).length;
  const sign = (x) => (x > 1e-7 ? "+" : "") + usd(Math.abs(x) < 1e-7 ? 0 : x);
  const terms =
    rule === "outcome"
      ? precise(fee) + " per pass"
      : usd(rate) +
        " per call up to " +
        cap +
        " per run" +
        (rule === "hybrid" ? " plus " + precise(fee) + " per pass" : "");
  const billChange =
    accounts.length === 1
      ? rises
        ? "The group pays more."
        : "The bill does not increase."
      : fmt(rises) +
        " of " +
        fmt(accounts.length) +
        " groups " +
        (rises === 1 ? "pays" : "pay") +
        " more.";
  const coverage =
    below === 0
      ? "Charges cover variable costs."
      : below === 1
        ? "One group falls below cost."
        : fmt(below) + " fall below cost.";
  $("impactTitle").textContent = billChange + " " + coverage;
  $("impactNote").textContent =
    "At " +
    terms +
    ", period 2 charges " +
    (Math.abs(total.change) < 1e-7
      ? "stay at " + usd(total.current)
      : "move from " + usd(total.current) + " to " + usd(total.bill)) +
    ". After variable costs, that leaves " +
    usd(total.contribution) +
    (total.bill ? " (" + share(total.contribution, total.bill) + ")" : "") +
    ".";
  for (const r of [...accounts.slice(0, 10), total]) {
    const tr = $("groupRows").insertRow();
    for (const text of [
      r.group,
      usd(r.current),
      usd(r.bill),
      sign(r.change),
      usd(r.cost),
      usd(r.contribution),
    ]) {
      const cell = tr.insertCell();
      cell.textContent = text;
      cell.dataset.label = $("groupTable").tHead.rows[0].cells[cell.cellIndex].textContent;
    }
    if (r.contribution < -1e-7) tr.lastChild.classList.add("negative");
  }
  $("groupCaveat").textContent =
    (accounts.length > 10
      ? "Showing 10 groups with the largest dollar changes. Totals and download include every group. "
      : "") +
    "Groups sorted by bill change. Costs include failed runs. Figures use unrounded prices and exclude fixed costs, tax and changes in behavior.";
  groupExport = () => {
    const out = [
      [
        "source",
        "period",
        "group",
        "runs",
        "passes",
        "rule",
        "rate_usd",
        "cap",
        "pass_fee_usd",
        "per_call_usd",
        "proposed_usd",
        "change_usd",
        "cost_usd",
        "after_cost_usd",
      ],
    ];
    for (const r of accounts) {
      out.push([
        source,
        2,
        r.group,
        r.runs,
        r.passes,
        rule,
        (rate / 100).toFixed(2),
        rule === "outcome" ? "" : cap,
        (fee / 100).toFixed(8),
        ...[r.current, r.bill, r.change, r.cost, r.contribution].map((x) => (x / 100).toFixed(8)),
      ]);
    }
    saveCSV("mcp-group-comparison.csv", out);
  };
}
function clearGroups() {
  importedGroups = undefined;
  $("groupFile").value = "";
  $("groupError").textContent = "";
  $("rule").value = "hybrid";
}
$("rule").onchange = showImpact;
$("groupOpen").onclick = () => {
  $("groupError").textContent = "";
  $("groupImport").showModal();
};
$("groupClear").onclick = () => {
  clearGroups();
  showImpact();
  $("groupOpen").focus();
};
$("groupSave").onclick = () => groupExport?.();
$("groupFile").onchange = async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    if (f.size > 1000000) throw Error("The file must be 1 MB or smaller.");
    const data = impact.parseGroups(await f.text());
    if (!$("groupImport").open) return;
    importedGroups = data;
    showImpact();
    $("groupImport").close();
    $("rule").focus();
  } catch (err) {
    $("groupError").textContent = err.message;
  } finally {
    e.target.value = "";
  }
};
$("toImpact").onclick = () => {
  $("impact").open = true;
};
if (location.hash === "#impact") $("impact").open = true;
linework();
render();
