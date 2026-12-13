# How to read the study

The unit of observation is **one attempted task**. A model may call many tools, return no useful result and fail a final check. Per-call billing can still count those attempts. The aim is to separate tool activity from verified task completion.

## Selection

We used the September 2025 [MCPMark v1-0905 archive](https://huggingface.co/datasets/Jakumetsu/mcpmark-trajectory-log/blob/e50578f0ab904d8e6a7c576c387c1e76ae482c89/mcpmark-v1-0905/README.md). We selected the Notion suite and three configurations with four recorded trials each. They cover the same 28 tasks. This is a convenience sample for exercising pricing rules. It is neither random nor representative of contemporary agent usage.

An exploratory version compared a single trial of GPT-5 low and Claude Opus 4.1. That version had 56 rows and 1,200 calls. The current panel replaces the single-trial design. Opus 4.1 has only one recorded Notion trial in that snapshot, so it is excluded here. The pooled result should not be treated as a trend across versions.

| Configuration | Runs | Passes | Attempts | Attempts on failed runs | Failed-run share |
|---|---:|---:|---:|---:|---:|
| Claude Sonnet 4 | 112 | 24 | 2,096 | 1,688 | 80.5% |
| Gemini 2.5 Pro | 112 | 5 | 971 | 934 | 96.2% |
| GPT-5 low | 112 | 41 | 2,653 | 1,721 | 64.9% |
| **Pooled** | **336** | **70** | **5,720** | **4,343** | **75.9%** |

The pooled share weights individual calls equally. 79.2% of runs failed, so a high share of calls on failed runs is unsurprising. Median call counts were 13 on failures and 16 on passes. This evidence does not imply that failures generally take more calls. Excluding the configuration with the fewest passes yields 3,409 of 4,749 calls on failed runs, or 71.8%. Selection matters.

## Source contract

Each row in [runs.csv](../data/runs.csv) has the following fields.

- `task`, `model`, `trial` form the unique key. All 28 × 3 × 4 combinations are required.
- `verified` is the archived `meta.json` field `execution_result.success`. It is a binary task-level result.
- `calls` counts `function_call` attempts in the adjacent `messages.json`. We match each call ID to one output ID. A response can contain an error. We make no inference about individual call success. We keep repeated attempts when they have distinct IDs. Eleven runs have zero calls.
- `reads`, `writes` and `other` are descriptive categories inferred from tool names. Search and database-query POSTs count as reads. One unrecognized name stays unclassified. These labels do not affect billing.
- `error_flag` marks an error message or verifier error text. It can flag a failed requirement rather than an infrastructure fault. We keep all 48 flagged rows. Dropping them leaves 3,564 of 4,941 attempts on failed runs, or 72.1%.
- `source` points to pinned run metadata. The collector processes the messages in memory. It saves no prompts, model reasoning, tool payloads or raw responses.

## Pricing arithmetic

Let each run have call count **c** and a verified flag **v**. **P** is the number of passes. At price **r** per attempted call, the original bill **B** is the sum of **r × c**. Under a cap **k**, the bill **C** sums **r × min(c, k)**. All calls still execute.

The hybrid rule charges capped calls plus **(B − C) / P** per pass. The outcome-only rule charges **B / P** per pass. These two alternatives match B across the calibration sample before rounding. They do not hold each customer's spending constant. The failed-run share divides the sum billed on rows with v = 0 by the total bill. With no passes we cannot infer either completion price. With a zero bill, shares are undefined.

Rates shown in dollars are rounded for display only. Real billing systems may round per event, account or invoice. All outputs exclude fixed fees, negotiated tiers, tax, currency conversion, compute and other delivery costs. There is no estimate of profit or customer response.

## Frozen fees

Fit the two completion fees on the three remaining trials (252 attempts). Keep them unchanged and charge 84 attempts in the held-out trial. Repeat four times. Every row is held out once. The percentage change compares each alternative to the per-call bill **in that test trial**, using $0.02 per call and a cap of 20.

| Test trial | Per-call bill | Cap only | Hybrid | Per completion |
|---|---:|---:|---:|---:|
| 1 | $29.82 | −30.1% | −13.6% | −29.1% |
| 2 | $29.54 | −22.7% | +16.2% | +49.9% |
| 3 | $28.50 | −22.0% | +3.2% | −3.3% |
| 4 | $26.54 | −25.4% | −2.8% | −9.7% |

For example, trials 1–3 contain 55 passes, 4,393 attempts and 3,295 capped calls. On trial 4 the hybrid bill is $19.80 + 15 × ($87.86 − $65.90) / 55, or $25.79. At the outcome-only rate, 15 × $87.86 / 55 is $23.96.

This is a sensitivity test on repeated tasks with overlapping training sets. Four comparisons cannot establish future revenue stability. For a local CSV, the browser uses the first 75% of rows rounded down for calibration and the remainder for testing. Order the rows by time to test a later period. Check for duplicated attempts or customers spanning cohorts.

## Limits that can change the decision

An external agent may complete work across several systems. The software vendor might see an update and have no way to tell whether the customer's overall task succeeded. Different customers can value partial results differently. Real vendors may meter successful calls, exempt certain tools or include access in a plan. For example, [Zapier documents successful-call billing with exceptions](https://docs.zapier.com/mcp/overview/usage) and [Figma documents tool-specific usage limits](https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/). Our attempted-call scenario represents neither product.

For product strategy context, [Hg discusses pricing third-party agents](https://www.hgcapital.com/insights/monetising-the-agentic-layer) and [Vista describes how to test agentic pricing with customers](https://www.vistaequitypartners.com/insights/building-a-pricing-and-monetization-strategy-for-agentic-ai/). These positions motivate the question. They supply none of the trial results.
