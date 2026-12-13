const test = require("node:test"),
  assert = require("node:assert/strict");
const { parse, run } = require("../site/claim-model.js");
const { claims, evidence } = require("../site/deal-sample.js");
const input = parse(claims, evidence);
test("Illustrative deal ties across the earnings bridge and nine controls", () => {
  const r = run(input);
  assert.equal(input.controls.length, 9);
  assert.deepEqual(
    [r.claim, r.screened, r.gap, r.exposure],
    [300000000, 100000000, 200000000, 2000000000],
  );
  assert.deepEqual(
    r.bridge.map((b) => b.change),
    [-60000000, -60000000, -36000000, -24000000, -20000000],
  );
  assert.equal(r.breakEven, 196 / 96);
  assert.equal(run(input, { load: 205 }).impact, -800000);
  assert.equal(run(input, { load: 200 }).impact, 4000000);
});
test("Analyst holds leave the initial screen unchanged and cannot omit costs", () => {
  const r = run(input, {}, ["ASSIST"]);
  assert.equal(r.impact, -80000000);
  assert.equal(r.screened, 100000000);
  assert.equal(r.breakEven, 16 / 96);
  assert.throws(() => run(input, {}, ["QA"]));
  assert.equal(run(input, {}, ["SUPPORT", "ASSIST"]).breakEven, 0);
});
test("Annualization excludes pipeline and capacity, respects floors and caps, rounds cents", () => {
  const x = run(
    parse(
      claims.replace("2400000", "999999.99").replace("600000", "1000000.01"),
      evidence,
    ),
    { retention: 50, rate: 50 },
  );
  assert.equal(x.rows[0].impact, 50000000);
  assert.equal(x.rows[2].impact, -50000001);
  assert.deepEqual(
    x.rows.map((i) => i.excluded),
    [60000000, 60000000, 0, 0, 0],
  );
});
test("Negative scenarios, upside and every bridge match independent arithmetic", () => {
  for (const load of [50, 100, 150, 200, 300])
    for (const rate of [50, 100, 150, 200])
      for (const retention of [0, 50, 100])
        for (const multiple of [1, 10, 30])
          for (const held of [
            [],
            ["SUPPORT"],
            ["ASSIST"],
            ["SUPPORT", "ASSIST"],
          ]) {
            const r = run(input, { load, rate, retention, multiple }, held);
            const expected =
              (held.includes("ASSIST") ? 0 : 18000 * retention) +
              (held.includes("SUPPORT") ? 0 : 600000) -
              (960000 * load * rate) / 10000 -
              440000;
            assert.equal(r.impact, expected * 100);
            assert.equal(r.exposure, (3000000 - expected) * 100 * multiple);
            assert.equal(
              r.bridge.reduce((n, b) => n + b.change, r.claim),
              r.impact,
            );
          }
  const cheap = run(
    parse(
      claims
        .replace("2400000", "1800000")
        .replace("1200000", "600000")
        .replace("600000\nATLAS,QA", "960000\nATLAS,QA"),
      evidence,
    ),
    { load: 50, rate: 50 },
  );
  assert(cheap.exposure < 0);
});
test("Reject invalid identities, amounts, references and broken periods", () => {
  for (const bad of [
    evidence.replace("ATLAS", "OTHER"),
    evidence.replace("FIN-R7", "API-JUL"),
    evidence.replace("REV-JUL", "=EVIL"),
    evidence.replace("2026-07", "2026-00"),
    evidence.replaceAll("2026-07", "2026-05"),
    evidence.replace("104000", "104001"),
    evidence.replace("140000", "-10"),
    evidence.replace("45000", "1.123"),
    evidence.replace("ASSIST", "NOPE"),
    evidence.replace("recognized", "invoice"),
    evidence.replace(/ATLAS,2026-07,QA.*\n/, ""),
    evidence.replace(/.*FIN-S7\n/, ""),
    evidence + "ATLAS,2026-07,ASSIST,recognized,0,NEW-REF\n",
    evidence + "ATLAS,2026-07,TOTAL,cost,0,NEW-CTRL\n",
    evidence.replace("PAY-JUL", "<script>"),
  ])
    assert.throws(() => parse(claims, bad));
  for (const bad of [
    claims.replace("QA", "MODELS"),
    claims.replace("revenue", "constructor"),
    claims.replace("MODELS", "TOTAL"),
    claims.replace("1200000", "1e3"),
  ])
    assert.throws(() => parse(bad, evidence));
  for (const bad of [
    { load: NaN },
    { multiple: 0 },
    { rate: 201 },
    { retention: -1 },
    { foo: 1 },
  ])
    assert.throws(() => run(input, bad));
});
test("No inference cost yields no finite usage threshold", () => {
  const e = evidence
    .replace(/invoice,\d+/g, "invoice,0")
    .replace("104000", "34000")
    .replace("117000", "37000")
    .replace("129000", "39000");
  assert.equal(run(parse(claims.replace("600000", "0"), e)).breakEven, null);
});
