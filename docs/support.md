# What is an AI support workflow worth?

[Interactive field study](https://mcp-lab-preview.asishsingh.in/support.html) · [Numerical results](../data/support) · [Analysis code](../scripts/support_report.py)

Two distinct experiments address different purchasing decisions. The first measures the spend required to trade model cost for higher pass rates in a historical panel. The second tests whether a specific retail operation benefits from a deterministic check. Neither compares commercial products, represents customers or forecasts margins.

## A. What is the break-even cost of fixing one failure?

[The original Sierra τ²-bench archive](https://github.com/sierra-research/tau2-bench/tree/d92229001ad574251e4696545abcae1e74c3edaf/data/tau2/results/final) contains June 2025 results. We reanalyzed all four retail files. The archive predates task fixes. All 114 retail tasks differ from the newer release per Sierra. Do not compare these results with current leaderboards, costs or product performance.

Each dated model faced the same tasks, policy, user simulator, seed panel and step budget. The script compares these fields directly. The mini run has a different code revision in the archive metadata. Model settings also vary. Pairing supports descriptive comparisons but cannot isolate model causality. A pass uses the original binary reward. Database match alone would count 29 additional mini attempts and 16 additional GPT-4.1 attempts as successes.

| Archived agent | Passes of 456 | Tasks passing all four trials | Recorded agent cost |
|---|---:|---:|---:|
| GPT-4.1 mini | 301 | 44 | $6.2494 |
| GPT-4.1 | 338 | 60 | $26.5195 |
| o4-mini | 326 | 52 | $26.1303 |
| Claude 3.7 Sonnet | 359 | 68 | $152.5587 |

The archive attributes cost to the agent separately from the simulated user. We exclude the latter. Agent cost omits deployment, review, implementation and maintenance. We use archived amounts directly and label any assumed rework separately.

- Pair each trial by task, trial number and seed. Between GPT-4.1 mini and GPT-4.1, 260 attempts passed under both, 77 failed under both, 78 passed only under GPT-4.1 and 41 passed only under mini.
- At a constant penalty F in USD, spend equals reported agent cost + failures × F for equal incoming demand. No recovery success is assumed. Spend per benchmark pass is a separate ratio excluding rework.
- The two totals meet when F = (26.519514 − 6.2494052) / (338 − 301) = $0.54784. With a $1 penalty, the resulting totals are $161.25 for mini and $144.52 for GPT-4.1. With a $10 penalty, Claude 3.7 Sonnet has the lowest total of the four. The penalty is a sensitivity input, never measured labor cost.
- Sample 114 tasks with replacement 10,000 times using seed 20261214. Keep all four paired trials together. The 2.5th to 97.5th percentile range for GPT-4.1’s pass-rate advantage is 3.1 to 13.4 percentage points. At $1 per miss, its saving per attempt ranges from −1.38¢ to +8.83¢. The latter crosses zero. This measures sensitivity to the observed task mix. The tasks were not randomly sampled from production.

## B. What does a refund check add?

[Microsoft STATE-Bench](https://github.com/microsoft/STATE-Bench/tree/9f947e10e4be541535548e0b95651225afbafa1d) publishes synthetic training traces and a local stateful store. We selected **all** customer-support training traces with a confirmed process_return action before inference. This gives 48 of 100 traces and 56 item returns. Every run starts from the task-specific database. We replay the recorded action sequence only. We remove the recorded amount at each return confirmation and ignore the trace's recorded tool responses. A new model proposal replaces that field. All other tool calls and arguments stay fixed, including their order.

- **Model.** Qwen3-1.7B Q8_0 via Ollama 0.32.8 on Apple M4, local inference, thinking disabled via raw chat template, integer output, 16-token cap, temperature 0.3, top-p 0.9. Seeds 17, 29 and 43. See [exact prompt and runner](../scripts/refund_replay.py). No external API or private inputs.
- **Quote condition.** The environment exposes a net refund amount in its preview. Give the model that number, the adjusted base price and all six fee/discount components. In the **fees-only sensitivity**, omit the preview total from the prompt. This is an experimental intervention. The upstream API exposes the total.
- **Comparison.** Execute the raw proposal in one copy. In another, reuse the identical proposal but replace any disagreement with the computed amount. Apply the store’s documented arithmetic to the same inputs, ignoring the net quote. A gift return for a change of mind uses the applicable current price. Deduct promotional allocation where applicable. Subtract restocking and shipping fees, shipping and bulk clawbacks and repeat charges. Add the restocking discount. Floor at zero. No expected state assertions enter the prompt or check.
- **Scoring.** Compare the submitted amount with the store’s policy amount after confirmation. Separately, run the upstream deterministic state-diff evaluator over the whole trace. Track invalid answers, tool errors, overpayments, underpayments and transitions. Each arm in each condition replays 48 × 3 cases. The two arms share predictions, yielding 336 fresh local predictions and 576 state evaluations. Repeated seeds are not independent customers. Dollar errors are simulated amounts, not losses or savings. Scoring excludes user experience and natural-language task requirements. No official leaderboard score is claimed.
- **Limitations.** Using training sequences deliberately removes planning, intent and eligibility errors from the intervention. Downstream actions do not adapt. An unchanged outcome can reflect a failure elsewhere. The experiment cannot establish generalization, a vendor premium, production accuracy or cost. Local inference expense is not monetized and is never mixed into study A.

### Findings

| Information and execution | Correct amounts / 168 | State passes / 144 | Cases passing all seeds / 48 |
|---|---:|---:|---:|
| Quote and components, model | 129 | 89 | 29 |
| Quote and components, checked | 168 | 120 | 40 |
| Components only, model | 75 | 42 | 14 |
| Components only, checked | 168 | 120 | 40 |

In a separate deterministic control we copied the store's net quote directly from each latest preview. This achieved 56/56 correct amounts and 40/48 state passes in a single pass, matching the checked execution case by case. No inference was needed for that field. This is the simplest baseline and depends on a trustworthy, current quote. For example, revalidate if the order changes between quote and confirmation.

With the quote visible, enforcing the arithmetic corrected 39 proposals and turned 31 failed state checks into passes. Model-only submissions generated $479 of simulated overpayments and $17 of underpayments across three repeats. With components alone, the check corrected 93 proposals and recovered 78 state checks. No state passes were lost in either comparison. The eight cases with residual failures are visible in the task table. The replay inherits other recorded decisions and tool errors. It cannot assign every failure to an individual action.

## Reproduce

Use Python 3.12+ and Git. From the project root, view the results without models, downloads or API keys.

```sh
python3 scripts/support_report.py
python3 -m unittest discover -s tests
```

To independently extract the archive and replay the stored predictions against the pinned environment, use clean checkouts. The first two commands fetch public repositories. Review upstream code before executing it.

```sh
work=$(mktemp -d)
git clone --filter=blob:none --no-checkout https://github.com/sierra-research/tau2-bench.git "$work/tau"
git -C "$work/tau" sparse-checkout set --no-cone '/data/tau2/results/final/*retail*json'
git -C "$work/tau" checkout --detach d92229001ad574251e4696545abcae1e74c3edaf
git clone --filter=blob:none --no-checkout https://github.com/microsoft/STATE-Bench.git "$work/state"
git -C "$work/state" sparse-checkout set --no-cone '/datasets/train_task_trajectories/customer_support/' '/state_bench/*.py' '/state_bench/domains/__init__.py' '/state_bench/domains/customer_support/'
git -C "$work/state" checkout --detach 9f947e10e4be541535548e0b95651225afbafa1d
python3 scripts/retail_archive.py "$work/tau"
python3 scripts/refund_replay.py "$work/state"
python3 scripts/quote_control.py "$work/state"
python3 scripts/support_report.py --write
git diff --exit-code -- data/support site/support-data.js
```

For **fresh** predictions use a separate checkout because --live replaces the two refund CSVs. Start a local Ollama server on loopback port 18561 in another terminal, using OLLAMA_HOST=127.0.0.1:18561, OLLAMA_NUM_PARALLEL=1 and OLLAMA_NO_CLOUD=1. Use the same work directory variable as above. Model download is about 1.83 GB. Hardware and runtime differences can change outputs.

```sh
export OLLAMA_HOST=127.0.0.1:18561
curl -fL https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/resolve/90862c4b9d2787eaed51d12237eafdfe7c5f6077/Qwen3-1.7B-Q8_0.gguf -o "$work/model.gguf"
echo "061b54daade076b5d3362dac252678d17da8c68f07560be70818cace6590cb1a  $work/model.gguf" | shasum -a 256 -c - || exit 1
echo "FROM ./model.gguf" > "$work/Modelfile"
ollama create refund-qwen -f "$work/Modelfile"
python3 scripts/refund_replay.py "$work/state" --live
python3 scripts/support_report.py --write
```

No weights or full dialogues are redistributed. The published panel has one row per archived run, one per fresh proposal (zero-based tool position), and one per replayed task, seed, condition and execution mode.
