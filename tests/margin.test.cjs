const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const compare = require("../site/margin-model.js");
const base = { volume: 100, removed: 50, review: 1200, fee: 800, lost: 0 };
test("Beacon decision memo and risks", () => {
  assert.deepEqual(compare(base), { hold: 20000, retry: 21800, price: 24000 });
  assert.equal(compare({ ...base, lost: 2 }).price, 17600);
  assert.equal(compare({ ...base, removed: 0 }).retry, 20000);
  assert.equal(compare({ ...base, removed: 10 }).retry, 19400);
  assert.equal(compare({ ...base, volume: 200 }).hold, -10000);
});
test("slider outcomes reconcile to the 20 synthetic customer rows", () => {
  const [header, ...data] = fs
    .readFileSync(require.resolve("../site/beacon.csv"), "utf8")
    .trim()
    .split(/\r?\n/);
  const rows = data.map((line) =>
    Object.fromEntries(
      line
        .split(",")
        .map((value, i) => [
          header.split(",")[i],
          i < 2 ? value : Number(value),
        ]),
    ),
  );
  assert.equal(rows.length, 20);
  assert.equal(
    rows.reduce((n, r) => n + r.prior_cost, 0),
    22000,
  );
  for (const volume of [100, 115, 150, 200])
    for (const removed of [0, 10, 20, 45, 50, 100])
      for (const review of [0, 1200, 5000])
        for (const fee of [0, 480, 800, 1600])
          for (const lost of [0, 1, 2, 3, 4, 5]) {
            const result = compare({ volume, removed, review, fee, lost });
            const expected = { hold: 0, retry: 0, price: 0 };
            for (const row of rows) {
              const cost =
                ((row.model + row.tools + row.review) * volume) / 100;
              const affected = row.cohort === "Complex";
              expected.hold += row.bill - cost;
              expected.retry +=
                row.bill -
                cost +
                (row.repeat * volume * removed) / 10000 -
                (affected && removed ? review / 5 : 0);
              expected.price +=
                (affected
                  ? Number(row.key.slice(1)) <= lost
                    ? 0
                    : row.bill + fee
                  : row.bill) - cost;
            }
            for (const k in expected)
              assert.ok(Math.abs(result[k] - expected[k]) < 1e-6);
          }
});
