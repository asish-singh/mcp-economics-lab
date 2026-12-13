const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const { parse, simulate } = require("../site/engine.js");
global.window = {};
require("../site/panel.js");
const { models, rows } = window.panel;
test("Python and browser calculations agree, including the revenue-matched fees", () => {
  for (const index of [-1, 0, 1, 2]) {
    for (const [cap, rate] of [
      [20, 2],
      [1, 100],
      [100, 1],
    ]) {
      const data = rows
        .filter((r) => index < 0 || r[1] === index)
        .map((r) => ({ calls: r[3], verified: r[4] }));
      const flags = index < 0 ? [] : ["--model", models[index]];
      const py = execFileSync("python3", [
        "replay.py",
        "--cap",
        String(cap),
        "--cents",
        String(rate),
        "--json",
        ...flags,
      ]);
      assert.deepEqual(simulate(data, cap, rate), JSON.parse(py));
    }
  }
});
test("local example and CRLF files", () => {
  const sample = fs.readFileSync("site/example.csv", "utf8");
  assert.equal(simulate(parse(sample), 20, 2).calls, 100);
  assert.equal(parse("\uFEFFcalls,verified\r\n1,0\r\n").length, 1);
});
test("incomplete or private data rejected", () => {
  for (const x of [
    "other",
    "calls,verified",
    "calls,verified,extra\n3,1,0",
    "calls,verified\n=1,1",
    "calls,verified\n-4,1",
    "calls,verified\n1,9",
    "calls,verified\n1000001,0",
  ]) {
    assert.throws(() => parse(x));
  }
});
test("no completions or no attempted calls", () => {
  const r = simulate(parse("calls,verified\n10,0"), 2, 1);
  assert.equal(r.perPass, null);
  assert.equal(r.uplift, null);
  assert.equal(r.capBill, 2);
  assert.equal(simulate(parse("calls,verified\n0,1"), 5, 1).baseline, 0);
});

const { sample, parseGroups, compare } = require("../site/impact.js");
test("same total can hide higher bills and unprofitable groups", () => {
  assert.equal(sample, fs.readFileSync("site/groups.csv", "utf8").trim());
  const { fee, total, accounts } = compare(parseGroups(sample), 20, 2, "hybrid");
  assert.equal(fee, 20);
  assert.deepEqual([total.current, total.bill, total.cost, total.contribution], [200, 200, 106, 94]);
  assert.deepEqual(
    accounts.map((a) => [a.group, a.change, a.contribution]),
    [
      [1, 40, 63],
      [3, 40, 56],
      [2, -80, -25],
    ],
  );
});
test("hold period 1 fees constant when test behavior changes", () => {
  const periods = parseGroups(sample.replace("2,1,10,1", "2,1,10,0"));
  const hybrid = compare(periods, 20, 2, "hybrid");
  assert.equal(hybrid.fee, 20);
  assert.equal(hybrid.total.bill, 180);
  assert.equal(compare(periods, 20, 2, "outcome").total.bill, 150);
  assert.equal(compare(periods, 20, 2, "capped").total.bill, 120);
});
test("periods, numeric formats and bounds validated", () => {
  for (const row of [
    "2,0,5,1,1",
    "2,1,1,1,-9",
    "2,1,1,1,1.0000001",
    "2,10,1,1,100000",
    "3,1,1,0,1",
    "1,customer,1,0,0",
    "1,1,1,0,1,2",
    "1,1,1000001,0,9",
    "2,1,3,1,=2+3",
  ])
    assert.throws(() => parseGroups(sample + "\n" + row));
  assert.throws(() => parseGroups(sample.split("\n").slice(0, 3).join("\n")));
  assert.throws(() => parseGroups(sample + "\n2,1,0,1,0".repeat(50000)));
});
test("no price when training has no passes, and zero calls still have cost", () => {
  const rows = parseGroups("period,group,calls,verified,cost_usd\n1,1,10,0,0\n2,3,0,1,0.000001");
  assert.equal(compare(rows, 5, 3, "outcome"), null);
  assert.equal(compare(rows, 5, 3, "hybrid"), null);
  assert.equal(compare(rows, 5, 3, "capped").total.contribution, -0.0001);
});
test("group results add to the full period before rounding", () => {
  for (const rule of ["hybrid", "outcome", "capped"])
    for (const cap of [1, 20, 100])
      for (const rate of [1, 100]) {
        const p = parseGroups(sample.replace("1,1,12,1", "1,1,13,0"));
        const { accounts, total } = compare(p, cap, rate, rule);
        for (const key of ["cost", "bill", "current", "change", "contribution"])
          assert(Math.abs(accounts.reduce((sum, r) => sum + r[key], 0) - total[key]) < 1e-7);
      }
});
test("browser and offline proposal agree with different current charges", () => {
  const py = `import json
from pathlib import Path
from scripts.reconcile import compare
files=[Path("examples") / ("fictional-"+s+".csv") for s in ["runs","calls","charges"]]
print(json.dumps([[rule, cap, cents, compare(*files,rule,cap,cents)]
    for rule in ["capped","hybrid","outcome"] for cap,cents in [(20,2),(7,11),(100,1)]],default=float))`;
  const results = JSON.parse(execFileSync("python3", ["-c", py]));
  for (const [rule, cap, cents, rows] of results) {
    const { accounts } = compare(parseGroups(sample), cap, cents, rule);
    for (const r of rows) {
      const account = accounts.find((a) => a.group === r.group);
      assert(Math.abs(account.bill - r.proposed_usd * 100) < 1e-7);
      assert(Math.abs(account.contribution - r.after_cost_usd * 100) < 1e-7);
    }
  }
});
