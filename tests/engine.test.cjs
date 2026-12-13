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
