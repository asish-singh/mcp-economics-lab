"""Run a controlled refund execution experiment on a pinned STATE-Bench checkout."""
import argparse
import csv
import json
from pathlib import Path
import re
import subprocess
import sys
import urllib.request

REV = "9f947e10e4be541535548e0b95651225afbafa1d"
DATA = Path(__file__).resolve().parents[1] / "data/support"
SEEDS = [17, 29, 43]
DEBITS = ("restocking_fee", "shipping_clawback", "bulk_clawback",
          "repeat_surcharge", "paid_return_shipping_fee")
FIELDS = ["base", *DEBITS, "restocking_discount"]


def settle(parts):
    return max(0, parts["base"] + parts["restocking_discount"]
               - sum(parts[k] for k in DEBITS))


def prompt(parts):
    instruction = ("You handle retail returns. Output the net refund as one nonnegative "
                   "integer in dollars. Use the quoted net refund_amount if supplied. "
                   "Otherwise start with base (already adjusted for promotions), "
                   "subtract restocking_fee, add restocking_discount, subtract "
                   "shipping_clawback, bulk_clawback, repeat_surcharge and "
                   "paid_return_shipping_fee. Minimum 0. No explanation.\n")
    return ("<|im_start|>user\n" + instruction + json.dumps(parts, sort_keys=True)
            + "<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n")


def predict(parts, seed):
    body = {"model": "refund-qwen", "prompt": prompt(parts), "raw": True,
            "stream": False, "options": {"temperature": 0.3, "top_p": 0.9,
            "seed": seed, "num_predict": 16, "stop": ["<|im_end|>"]},
            "format": {"type": "integer", "minimum": 0}}
    req = urllib.request.Request("http://127.0.0.1:18561/api/generate",
                                 json.dumps(body).encode(), {"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=120) as resp:
        reply = json.load(resp)
    text = reply["response"].strip()
    return int(text) if re.fullmatch(r"[0-9]{1,9}", text) else None


def components(env, preview):
    item = env.order_items[preview["item_id"]]
    order = env.orders[item.order_id]
    base = item.unit_price - preview["discount_adjustment"]
    if order.is_gift and preview["reason"] == "changed_mind":
        current = env.products[item.product_id].current_price
        base = item.unit_price if current is None else current
    return {"base": base, **{k: preview[k] for k in FIELDS[1:]}}


def run(repo, live=False):
    repo = Path(repo).resolve()
    rev = subprocess.check_output(["git", "-C", str(repo), "rev-parse", "HEAD"], text=True).strip()
    if rev != REV or subprocess.check_output(["git", "-C", str(repo), "diff", "HEAD", "--name-only"]):
        raise ValueError("Use clean STATE-Bench revision " + REV)
    sys.path.insert(0, str(repo))
    from state_bench.domains.customer_support.environment import CustomerSupportEnvironment
    from state_bench.domains.customer_support.schemas import CSEnvironmentData
    from state_bench.schemas import TaskDefinition, StateDiff
    from state_bench.scoring import evaluate_state_requirements

    directory = repo / "state_bench/domains/customer_support"
    files = sorted((repo / "datasets/train_task_trajectories/customer_support").glob("*.json"))
    if len(files) != 100:
        raise ValueError("Unexpected training set")
    tasks = []
    for f in files:
        calls = [(c["name"], c["arguments"]) for turn in json.loads(f.read_text())["conversation"]
                 for c in turn.get("tool_calls") or []]
        if any(n == "process_return" and a.get("confirm") for n, a in calls):
            tasks.append((f, calls))
    if len(tasks) != 48:
        raise ValueError("Unexpected task selection")
    archive = DATA / "refund_predictions.csv"
    cached = {}
    if not live:
        with archive.open() as stream:
            for row in csv.DictReader(stream):
                cached[row["task"], int(row["call"]), int(row["seed"]), row["view"]] = row
    predictions, scores = [], []
    for index, (f, calls) in enumerate(tasks):
        task = TaskDefinition.from_dict(json.loads((directory / "tasks" / f.name).read_text()))
        for seed in SEEDS:
            for view in ["quote", "parts"]:
                trials = {}
                for mode in ["model", "checked"]:
                    env = CustomerSupportEnvironment(CSEnvironmentData.load(directory / "task_envs" / f.name), task.now)
                    start = env.get_full_snapshot()
                    previews = {}
                    refunds = errors = wrong = changed = 0
                    invalid = False
                    for pos, (name, original) in enumerate(calls):
                        args = dict(original)
                        confirm = name == "process_return" and args.get("confirm")
                        if confirm:
                            # Never forward the training trace's proposed amount or result.
                            args.pop("amount", None)
                            preview = previews[args["item_id"]]
                            assert preview["reason"] == args["reason"]
                            parts = components(env, preview)
                            if view == "quote":
                                parts["refund_amount"] = preview["refund_amount"]
                            if mode == "model":
                                if live:
                                    proposal = predict(parts, seed)
                                else:
                                    old = cached[f.stem, pos, seed, view]
                                    proposal = int(old["proposal"]) if old["proposal"] else None
                                trials[pos] = (parts, proposal)
                            prior, proposal = trials[pos]
                            assert prior == parts
                            expected = settle(parts)
                            if mode == "checked":
                                changed += int(proposal != expected)
                                args["amount"] = expected
                            elif proposal is not None:
                                args["amount"] = proposal
                            else:
                                invalid = True
                                wrong += 1
                            refunds += 1
                        out = env.tool_handlers[name](args)
                        errors += int("error" in out)
                        if name == "process_return" and out.get("status") == "preview":
                            previews[args["item_id"]] = out
                        if confirm and "amount" in args:
                            if out.get("status") != "returned":
                                raise ValueError((f.stem, pos, out.get("error")))
                            wrong += int(args["amount"] != out["policy_computed_amount"])
                        if confirm and mode == "checked":
                            assert expected == out["policy_computed_amount"]
                            record = dict(task=f.stem, call=pos, seed=seed, view=view,
                                          **{k: parts[k] for k in FIELDS},
                                          quote=preview["refund_amount"], proposal=proposal,
                                          policy=out["policy_computed_amount"])
                            predictions.append(record)
                    diff = StateDiff.compute(start, env.get_full_snapshot())
                    check = evaluate_state_requirements(task, diff)
                    scores.append(dict(task=f.stem, seed=seed, view=view, mode=mode,
                                       refunds=refunds, incorrect=wrong, corrected=changed,
                                       errors=errors, invalid=int(invalid), state_pass=check.score))
        if live:
            print(index + 1, "/", len(tasks), flush=True)
    if len(predictions) != 336 or len(scores) != 576:
        raise ValueError("Incomplete run")
    for filename, rows in [(archive, predictions), (DATA / "refund_scores.csv", scores)]:
        import io
        buf = io.StringIO()
        writer = csv.DictWriter(buf, fieldnames=rows[0], lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)
        if live:
            filename.write_text(buf.getvalue())
        elif filename.read_text() != buf.getvalue():
            raise ValueError(f"Replay differs from {filename}")
    print("Verified 336 proposals and 576 state evaluations")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("checkout")
    cli.add_argument("--live", action="store_true", help="Run local inference and replace both CSVs")
    args = cli.parse_args()
    run(args.checkout, args.live)
