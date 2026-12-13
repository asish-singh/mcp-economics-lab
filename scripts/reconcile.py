"""Compare a period 2 scenario to approved, workflow-specific current charges locally."""
import argparse
import csv
import re
from collections import defaultdict
from decimal import Decimal
from pathlib import Path

from replay import simulate
from scripts.prepare import join_records, records


def compare(runs_path, calls_path, charges_path, rule="hybrid", cap=20, cents=2):
    rows, _, groups = join_records(runs_path, calls_path)
    train, test = [], defaultdict(list)
    for period, group, calls, verified, cost in rows:
        run = dict(calls=calls, verified=int(verified), cost=Decimal(cost))
        if period == "1":
            train.append(run)
        else:
            test[group].append(run)
    actual = {}
    for i, (key, amount) in records(charges_path, "account_key,period2_usd"):
        group = groups.get(key)
        if group not in test or group in actual:
            raise ValueError(f"Unmatched or duplicate account at charge record {i}")
        if not re.fullmatch(r"[0-9]{1,12}(\.[0-9]{1,2})?", amount):
            raise ValueError(f"Invalid USD charge at record {i}")
        actual[group] = Decimal(amount)
    if actual.keys() != test.keys():
        raise ValueError("Provide exactly one amount for every period 2 account, including zeros")

    pricing = simulate(train, cap, cents)
    if rule in ("hybrid", "outcome") and not pricing["pass_count"]:
        raise ValueError("No verified completions to set a period 1 fee")
    numerator = {"hybrid": pricing["extra"], "outcome": pricing["baseline"],
                 "capped": 0, "per_call": 0}[rule]
    denominator = pricing["pass_count"] or 1
    result = []
    for group, runs in test.items():
        stats = simulate(runs, cap, cents)
        base = {"hybrid": stats["capBill"], "capped": stats["capBill"],
                "outcome": 0, "per_call": stats["baseline"]}[rule]
        # Multiply before division to avoid rounding the fee per event.
        proposed = (Decimal(base * denominator + numerator * stats["pass_count"])
                    / (100 * denominator))
        cost = sum(r["cost"] for r in runs)
        current = actual[group]
        delta = proposed - current
        result.append(dict(group=group, rule=rule, current_usd=current, proposed_usd=proposed,
                           change_usd=delta, newly_charged=int(not current and proposed > 0),
                           cost_usd=cost, after_cost_usd=proposed-cost))
    return sorted(result, key=lambda r: (-r["change_usd"], r["group"]))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for field in ["runs", "calls", "charges", "output"]:
        parser.add_argument(field, type=Path)
    parser.add_argument("--rule", choices=["hybrid", "capped", "outcome", "per_call"], default="hybrid")
    parser.add_argument("--cap", type=int, default=20)
    parser.add_argument("--cents", type=int, default=2)
    args = parser.parse_args()
    try:
        result = compare(args.runs, args.calls, args.charges, args.rule, args.cap, args.cents)
        with args.output.open("x", encoding="utf-8", newline="") as output:
            writer = csv.DictWriter(output, fieldnames=list(result[0]))
            writer.writeheader()
            for item in result:
                writer.writerow({k: f"{v:.8f}" if isinstance(v, Decimal) else v for k, v in item.items()})
    except (ValueError, OSError, csv.Error) as exc:
        parser.error(str(exc))
    for label, key in [("Current", "current_usd"), ("Proposed", "proposed_usd"),
                       ("Change", "change_usd"), ("After variable costs", "after_cost_usd")]:
        print(f"{label}: ${sum(r[key] for r in result):,.2f}")
    print(f"Groups with new charges: {sum(r['newly_charged'] for r in result)}")
    print(f"Groups below variable cost: {sum(r['after_cost_usd'] < 0 for r in result)}")


if __name__ == "__main__":
    main()
