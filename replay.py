"""Compare attempted-call, capped, hybrid and completion-based pricing in USD."""
import argparse
import csv
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def read_rows(path, sample=False):
    with path.open(encoding="utf-8-sig", newline="") as f:
        data = csv.DictReader(f)
        if not sample and data.fieldnames != ["calls", "verified"]:
            raise ValueError('Use exactly the header "calls,verified".')
        for i, r in enumerate(data, 2):
            if (None in r or not re.fullmatch(r"[0-9]{1,7}", (r.get("calls") or "").strip())
                    or (r.get("verified") or "").strip() not in ("0", "1")
                    or int(r["calls"]) > 1_000_000 or i > 50001):
                raise ValueError(f"Invalid record on line {i} or more than 50,000 rows")
            yield r


def simulate(rows, cap=20, cents=2):
    """All money is in cents. Delay rounding until display."""
    if not 1 <= cap <= 100 or not 1 <= cents <= 100:
        raise ValueError("Use a call cap and cent rate between 1 and 100")
    n = passed = calls = failed = capped = failed_capped = 0
    for row in rows:
        attempted, ok = int(row["calls"]), int(row["verified"])
        n += 1
        passed += ok
        calls += attempted
        capped += min(cap, attempted)
        if not ok:
            failed += attempted
            failed_capped += min(cap, attempted)
    if not n:
        raise ValueError("No runs to compare")
    return dict(n=n, pass_count=passed, calls=calls, failed=failed, capped=capped,
                failedCapped=failed_capped, baseline=calls*cents, capBill=capped*cents,
                extra=(calls-capped)*cents, failedBill=failed*cents, failedCapBill=failed_capped*cents,
                uplift=(calls-capped)*cents/passed if passed else None,
                perPass=calls*cents/passed if passed else None)


def holdout(rows, trial, cap=20, cents=2):
    """Set fees on three trials, apply them unchanged to the remaining one."""
    train = simulate((r for r in rows if int(r["trial"]) != trial), cap, cents)
    test = simulate((r for r in rows if int(r["trial"]) == trial), cap, cents)
    outcomes = test["pass_count"]
    return dict(trial=trial, per_call=test["baseline"], capped=test["capBill"],
                hybrid=test["capBill"] + outcomes*train["uplift"] if train["pass_count"] else None,
                completions=outcomes*train["perPass"] if train["pass_count"] else None)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--csv", type=Path, help="Local calls,verified CSV (otherwise use MCPMark)")
    parser.add_argument("--model", choices=["claude-sonnet-4", "gemini-2-5-pro", "gpt-5-low"])
    parser.add_argument("--cap", type=int, default=20)
    parser.add_argument("--cents", type=int, default=2)
    parser.add_argument("--json", action="store_true", help="Machine format, amounts in cents")
    parser.add_argument("--holdouts", action="store_true",
                        help="Report all four benchmark holdouts, each in cents")
    args = parser.parse_args()
    if args.csv and args.holdouts:
        parser.error("--holdouts requires benchmark trial labels")
    if args.csv and args.model:
        parser.error("--model applies to the bundled dataset only")
    try:
        data = read_rows(args.csv or ROOT/"data"/"runs.csv", sample=not args.csv)
        selected = [r for r in data if not args.model or r["model"] == args.model]
        if args.holdouts:
            print(json.dumps([holdout(selected, i, args.cap, args.cents) for i in range(1, 5)], indent=2))
            return
        result = simulate(selected, args.cap, args.cents)
    except (ValueError, OSError) as e:
        parser.error(str(e))
    result["pass"] = result.pop("pass_count")
    if args.json:
        print(json.dumps(result))
        return
    print(f"{result['n']} runs, {result['pass']} verified completions, {result['calls']} call attempts")
    for name, total, failed in (("Per call", result["baseline"], result["failedBill"]),
                                ("Capped", result["capBill"], result["failedCapBill"])):
        share = f"{failed / total:.2%}" if total else "undefined share"
        print(f"{name}: ${total/100:,.2f} total, ${failed/100:,.2f} on failed runs ({share})")
    if result["pass"]:
        print("At the original aggregate bill, before rounding:")
        print(f"Hybrid: capped calls plus ${result['uplift']/100:,.4f} per completion")
        print(f"Outcome only: ${result['perPass']/100:,.4f} per completion")
    else:
        print("No verified completions. No completion rate can be estimated.")


if __name__ == "__main__":
    main()
