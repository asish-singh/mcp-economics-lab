"""Convert two approved local exports into the simulator's numeric inputs."""
import argparse
import csv
import re
from dataclasses import dataclass, field
from pathlib import Path


@dataclass
class Run:
    period: str
    group: int
    verified: str
    cost: str
    attempts: set = field(default_factory=set)


def records(path, fields):
    with path.open(encoding="utf-8-sig", newline="") as source:
        reader = csv.reader(source, strict=True)
        if next(reader, None) != fields.split(","):
            raise ValueError(f"Expected exactly {fields}")
        for number, row in enumerate(reader, 2):
            if len(row) != len(fields.split(",")) or any(not s.strip() for s in row):
                raise ValueError(f"Missing or extra field at record {number} in {fields}")
            yield number, row


def join_records(runs_path, calls_path):
    """Inputs stay local. The output preserves order within each period."""
    runs, groups = {}, {}
    for number, (run, account, period, result, cost) in records(
            runs_path, "run_key,account_key,period,verified,cost_usd"):
        if run in runs:
            raise ValueError(f"Duplicate run at record {number}")
        if (period not in ("1", "2") or result not in ("1", "0")
                or not re.fullmatch(r"[0-9]{1,5}(\.[0-9]{1,6})?", cost)):
            raise ValueError(f"Invalid period, unknown outcome or invalid cost at record {number}")
        if run != run.strip() or account != account.strip():
            raise ValueError(f"Remove surrounding spaces from keys at record {number}")
        group = groups.setdefault(account, len(groups)+1)
        if group > 9999 or len(runs) >= 50000:
            raise ValueError("Limit the sample to 9999 groups and 50000 runs")
        runs[run] = Run(period, group, result, cost)
    if {r.period for r in runs.values()} != {"1", "2"}:
        raise ValueError("Provide complete periods 1 and 2")
    duplicates = 0
    for number, (key, attempt) in records(calls_path, "run_key,attempt_key"):
        if key not in runs or attempt != attempt.strip():
            raise ValueError(f"Unmatched run or invalid attempt at call record {number}")
        attempts = runs[key].attempts
        if attempt in attempts:
            duplicates += 1
        attempts.add(attempt)
        if len(attempts) > 1000000:
            raise ValueError("Too many calls in one run")
    ordered = sorted(runs.values(), key=lambda r: r.period)
    rows = [(r.period, r.group, len(r.attempts), r.verified, r.cost) for r in ordered]
    return rows, duplicates, groups


def prepare(runs_path, calls_path):
    rows, duplicates, _ = join_records(runs_path, calls_path)
    return rows, duplicates


def write_files(rows, directory):
    full = ["period,group,calls,verified,cost_usd"] + [",".join(map(str, r)) for r in rows]
    simple = ["calls,verified"] + [f"{r[2]},{r[3]}" for r in rows]
    files = {"groups.csv": "\n".join(full)+"\n", "runs.csv": "\n".join(simple)+"\n"}
    if any(len(contents.encode()) > 1000000 for contents in files.values()):
        raise ValueError("Output exceeds 1 MB. Select a smaller cohort across both periods.")
    directory.mkdir(mode=0o700, parents=True, exist_ok=False)
    for name, data in files.items():
        with (directory / name).open("x", encoding="utf-8", newline="") as target:
            target.write(data)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("runs", type=Path)
    parser.add_argument("calls", type=Path)
    parser.add_argument("output", type=Path, help="New local output directory")
    args = parser.parse_args()
    try:
        rows, duplicates = prepare(args.runs, args.calls)
        write_files(rows, args.output)
    except (ValueError, csv.Error, OSError) as exc:
        parser.error(str(exc))
    print(f"{len(rows)} runs, {sum(r[2] for r in rows)} attempts, "
          f"{sum(r[2] == 0 for r in rows)} zero-call runs, {duplicates} duplicate events removed")


if __name__ == "__main__":
    main()
