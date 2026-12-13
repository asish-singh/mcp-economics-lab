"""Regenerate the compact offline sample and check the balanced design."""
import csv
import json
from itertools import product
from pathlib import Path

from collect import MODELS, ROOT, REV, SOURCE


def generate():
    with (ROOT / "data" / "runs.csv").open() as f:
        rows = list(csv.DictReader(f))
    tasks = sorted({r["task"] for r in rows})
    keys = [(r["model"], int(r["trial"]), r["task"]) for r in rows]
    if len(tasks) != 28 or sorted(keys) != sorted(product(MODELS, range(1, 5), tasks)):
        raise ValueError("Unbalanced panel")
    compact = []
    for (model, trial, task), r in zip(keys, rows):
        counts = [int(r[k]) for k in ("reads", "writes", "other")]
        if min(counts) < 0 or sum(counts) != int(r["calls"]) or r["verified"] not in ("1", "0"):
            raise ValueError("Invalid observation")
        url = f"{SOURCE}/blob/{REV}/mcpmark-v1-0905/{model}__notion/run-{trial}/{task}/meta.json"
        if url != r["source"]:
            raise ValueError("Mismatched source URL")
        compact.append([tasks.index(task), MODELS.index(model), trial, int(r["calls"]), int(r["verified"])])
    info = dict(tasks=tasks, models=MODELS, rows=compact, base=f"{SOURCE}/blob/{REV}/mcpmark-v1-0905/")
    return "// Generated from data/runs.csv with scripts/build.py\nwindow.panel = " + json.dumps(info) + ";\n"


if __name__ == "__main__":
    (ROOT / "site" / "panel.js").write_text(generate())
