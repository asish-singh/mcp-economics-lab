# AI Margin Intelligence for Private Equity

[**Explore the illustrated case**](https://mcp-lab-preview.asishsingh.in/) · [Try the simulator](https://mcp-lab-preview.asishsingh.in/#lab) · [Decision memo (PDF)](site/beacon.pdf) · [Fictional accounts (CSV)](site/beacon.csv)

[![AI Margin Intelligence for Private Equity](site/ami-preview.jpg)](https://mcp-lab-preview.asishsingh.in/)

Which AI features cost more to deliver than customers pay? Compare customer bills with model, tool and human review costs before the next renewal. Test whether changing the workflow or changing the price would improve monthly contribution.

**Beacon is a fictional software company.** Its AI support feature bills $50,000 each month. Delivery costs rise from $22,000 to $30,000, taking contribution margin from 56% to 40%. Five accounts cost $4,000 more than they pay in October.

- **Reduce retries.** Avoid half of $6,000 in repeat spend and add $1,200 for review. Monthly contribution rises by $1,800 if quality holds and spend actually falls.
- **Raise prices.** An $800 increase for five accounts adds $4,000 if all renew. Losing two would instead reduce monthly contribution by $2,400 if costs persist.
- **Hold terms.** Double usage at flat prices and linear costs, and $20,000 of monthly contribution becomes a $10,000 loss.

Open `site/index.html` locally or use the [staging site](https://mcp-lab-preview.asishsingh.in/). The [illustrative model](site/margin-model.js) runs on your device with fixed fictional inputs. It does not connect to billing systems. Contribution excludes overhead. These scenarios are separate from the historical MCP study below.

## Public retail support experiments

[**Explore both studies**](https://mcp-lab-preview.asishsingh.in/support.html) · [Reproduction instructions](docs/support.md) · [Numerical results](data/support)

- In 1,824 archived Sierra τ²-bench runs, GPT-4.1 cost $20.27 more than mini over 456 matched attempts each and recorded 37 more passes. Their costs cross when a missed task carries about $0.55 in additional expense. Try your own failure cost.
- In a separate local experiment with Microsoft STATE-Bench, our Qwen3-1.7B run proposed 39 incorrect amounts in 168 decisions even with the net quote visible. A deterministic check corrected them. Copying the simulator’s quote directly matched the checked result on all 48 cases.

These are simulations. The first study uses June 2025 data. The second isolates one field on fixed training traces. Neither measures a commercial product or actual customer savings.

## AI deal underwriting

[**Open the AI earnings review**](https://mcp-lab-preview.asishsingh.in/underwrite.html) · [Data preparation and methodology](docs/underwriting.md)

A seller claims $3 million in annual AI earnings. Which components can the deal team trace to closed months? In the fictional Atlas case, $1 million survives a conservative screen. Investigate revenue still in the pipeline, labor capacity with no expense reduction, and recurring delivery costs. Withhold an item, stress usage or rates, then export the evidence schedule and a committee memo.

Atlas is a separate example from Beacon. Run it offline by opening `site/underwrite.html` in a local checkout. Use **Import CSVs** to get the two sample files or review your own prepared inputs. Never commit deal data.

## MCP Economics Lab

[**Open the pricing simulator**](https://mcp-lab-preview.asishsingh.in/replay.html) · [Sample decision memo (PDF)](site/pricing-memo.pdf) · [Dataset](data/runs.csv) · [Methods](docs/method.md)

[![Who pays when an AI agent fails? 336 agent runs, 5,720 tool calls and four ways to charge for the same work.](site/preview.png)](https://mcp-lab-preview.asishsingh.in/replay.html)

An agent can call a tool successfully and still leave the job unfinished. If you run a software product that other agents use through the Model Context Protocol (MCP), which part of that work should your customer pay for?

This lab replays the same runs through four billing rules. It shows what each rule charges, how much of that bill comes from unfinished work, and how much the total changes when the completion rate shifts. You can test anonymous counts in your browser or use the Python CLI. No sign-in, API key or package installation.

[Explore the 336 runs](https://mcp-lab-preview.asishsingh.in/replay.html#study). Select a bar to replay a run, pause at any call, and open the source record. Each replay uses the benchmark’s call count and outcome. The timing and two-cent rate are illustrative. The animated meter is drawn locally and respects reduced-motion settings.

## A cap lowers the bill. Does it solve the problem?

In this [MCPMark](https://github.com/eval-sys/mcpmark) sample, 266 of 336 runs failed task verification. Those runs accounted for 4,343 of 5,720 attempted calls. Assume two cents per attempted call and compare the following rules.

| Rule | Sample bill | Charges on failed runs | Share |
|---|---:|---:|---:|
| Every attempt | $114.40 | $86.86 | 75.9% |
| Up to 20 calls per run | $85.70 | $65.70 | 76.7% |
| Capped calls + $0.41 per verified pass | $114.40 | $65.70 | 57.4% |
| Verified passes only, about $1.6343 each | $114.40 | $0.00 | 0% |

The cap cuts the bill by 25.1%. Its share associated with failed runs barely moves. A hybrid price restores the original total while moving $28.70 of charges to verified work. That arithmetic holds only for this mix of runs.

**How stable is that price?** We set the hybrid and outcome fees on three trials at a time and applied them unchanged to the fourth. Relative to that trial's per-call bill, the hybrid ranged from −13.6% to +16.2%. Outcome-only pricing ranged from −29.1% to +49.9%. [Inspect the four comparisons](docs/method.md#frozen-fees).

These are historical, deliberately challenging Notion benchmark tasks. All prices are illustrative. The archive records task success, which a third-party software provider might never see. A failed run can include useful work. This study cannot establish customer failure rates, willingness to pay, cost to serve, or actual vendor bills.

## What a portfolio total hides

[Try the customer comparison](https://mcp-lab-preview.asishsingh.in/replay.html#impact). In a separate **fictional** example, both plans collect $2 and leave a 47% contribution after variable costs. Two groups see their bill double. The third pays $0.40 for work that costs $0.65 to deliver.

The [two-period walkthrough](docs/groups.md) shows how to set fees on one period, freeze them and compare every group in the next period. Use the [five-column template](site/groups.csv) to replace the fictional data locally. Customer-level effects and costs cannot be inferred from the public benchmark.

## Where does the data come from?

The public study needs no private access. For a company analysis, an analyst can join a run register to verified outcomes and distinct tool attempts inside the company. [Follow the data preparation guide](docs/data-access.md) to reproduce the fictional example, reconcile totals and identify missing evidence. The lab never connects to customer systems.

```sh
python3 scripts/prepare.py examples/fictional-runs.csv examples/fictional-calls.csv private/demo
```

**What if the current plan includes an allowance?** The [offline comparison with current charges](docs/data-access.md#compare-against-current-charges) uses a separate, approved amount for each group. In the fictional example, the same $2 proposal now replaces $1.70 of existing charges. One group would be charged for the first time.

## Try a workflow

1. Open [the simulator](https://mcp-lab-preview.asishsingh.in/replay.html#simulator) or open `site/replay.html` locally after downloading the repository.
2. Adjust the price and cap. Switch models or choose **Use my own CSV**. The browser processes the two numeric columns locally. Private rows never need to enter the repository.
3. Expand the test below the chart to see what happens when prices stay fixed on different runs. Download the comparison for your pricing discussion.

Use one row per attempt, including failures. Set `verified` to 1 only when your agreed success condition is met. Leave customer data, IDs, prompts, transcripts and credentials out of the file. Start with the [synthetic template](site/example.csv).

```csv
calls,verified
12,1
39,0
```

### Reproduce with Python 3.10+

```sh
python3 replay.py
python3 replay.py --holdouts
python3 replay.py --model gpt-5-low --cap 10 --cents 3
python3 replay.py --csv site/example.csv --json
```

The machine-readable output uses cents. The static site and CLI both run without network access. To validate the original 672 public source files, run `python3 scripts/collect.py` with internet access. Use `--cache /path/to/cache` to keep derived summaries for interrupted runs. The optional check reads data and never executes recorded actions.

### Verify the implementation

```sh
python3 -m unittest discover -s tests
node --test tests/*.test.cjs
python3 scripts/build.py
```

Node 20+ is only needed for the browser-engine tests. Tests compare browser and Python calculations across all three configurations and the pooled sample. The build regenerates `site/panel.js` from the [336 derived observations](data/runs.csv). The site has no external runtime dependencies.

## Applying the research

**For software product leaders and PE operating teams.** Before deciding to bill for agent usage, pick an outcome the customer can verify. Agree on how retries, partial work and reversals count. Compare the proposed bill with today's bill on the same history, then test a separate period. Inspect the largest customer-level changes and the cost of serving failed runs before a rollout.

Use the [workflow checklist](docs/review.md) to design a test.

## Get in touch

Which outcome can your team verify? To compare notes, [start a conversation on GitHub](https://github.com/asish-singh/mcp-economics-lab/issues/new) or email Asish Singh at [asish.singh@alumni.ashoka.edu.in](mailto:asish.singh@alumni.ashoka.edu.in). GitHub issues are public. Please leave out customer data and confidential information.

## Sources and reuse

The [MCPMark public trajectory archive](https://huggingface.co/datasets/Jakumetsu/mcpmark-trajectory-log/tree/e50578f0ab904d8e6a7c576c387c1e76ae482c89) supplies the underlying observations. We include aggregate counts and links only. [Sources and licensing](NOTICE.md) cover data and fonts. Original code is [MIT licensed](LICENSE). Independent work by Asish Singh. The organizations referenced have not sponsored or endorsed this study.
