# Who pays more when the total stays flat?

[Open the two-period comparison](https://mcp-lab-preview.asishsingh.in/replay.html#impact) or open `site/replay.html` locally and expand **Which customers pay more?** under the simulator. This is a separate experiment. It uses fictional groups because the benchmark has no customer accounts or delivery costs.

Keep the default price of $0.02 per attempt, a cap of 20 and the hybrid rule. The [fictional example](../site/groups.csv) has 100 calls, 60 capped calls and four completions in period 1. Moving the $0.80 difference to the four completions sets a $0.20 fee. Freeze that fee in period 2.

| Group in period 2 | Per call | Hybrid | Change | Variable cost | Hybrid less cost |
|---|---:|---:|---:|---:|---:|
| 1 | $0.40 | $0.80 | +$0.40 | $0.17 | $0.63 |
| 2 | $1.20 | $0.40 | −$0.80 | $0.65 | −$0.25 |
| 3 | $0.40 | $0.80 | +$0.40 | $0.24 | $0.56 |
| Total | $2.00 | $2.00 | $0.00 | $1.06 | $0.94 |

Two groups see their bill double. Group 2 has a 60-call failure. The cap limits charges to $0.40 while delivery still costs $0.65. At the aggregate level, both plans leave a contribution of 47%. An overall revenue or margin target would miss both problems.

**Decision to test.** Before changing invoices, investigate the repeated calls in group 2 and test whether groups 1 and 3 value the verified outcome enough to accept higher spend. A charging cap cannot stop a retry loop. Set a separate execution limit if the product supports it, then remeasure success rates and delivery costs.

## Try it with local data

Use **Use group CSV** in this panel. The main run history selector and the Python replay command use the simpler two-column format. Both panels share only the price and cap controls. The group comparison has its own input, rule and download.

| Field | Meaning |
|---|---|
| period | 1 for setting rates or 2 for evaluating them. Use two complete periods in time order. |
| group | Temporary number from 1 to 9999. Use one per customer or segment. A segment can hide changes within it. |
| calls | Attempted calls in the run, including retries, from 0 to 1,000,000. |
| verified | 1 for a verified outcome, 0 for a confirmed failure. Keep unknown outcomes separate and report their frequency. |
| cost_usd | Total variable delivery cost of this run in USD, including failed work. Use 0 to 99999.999999 with at most six decimal places. |

The CSV uses plain numbers, one row per run, the exact header order above, up to 50,000 rows and 1 MB. Do not include real IDs, payloads or customer names. Keep the mapping private. The browser reads the file in memory. A downloaded comparison remains on your device. Use **Clear local groups** or **Reset assumptions** to discard the local selection.

The application calibrates fees once across period 1. It applies them without rounding in period 2, comparing each group with the same period’s hypothetical per-call bill. Charges less variable costs measure contribution before fixed expenses. The percentage divides contribution by proposed charges, if positive. The table orders groups by change in dollars and shows at most ten plus the full total. The download contains all groups. Verify any difference smaller than a cent against your billing policy.

Costs in period 1 do not determine prices. No first-period completions means no completion-based price can be estimated. A period 2 group can have no calls, no completions, or no period 1 history. Compare like-for-like cohorts separately if customer mix changed. Existing subscription terms, minimums, discounts, refunds and taxes require a separate reconciliation.
