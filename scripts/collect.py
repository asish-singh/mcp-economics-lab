"""Fetch public MCPMark Notion summaries. No API key, prompts or raw output files."""
import argparse
import collections
import csv
import json
import re
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REPO = "Jakumetsu/mcpmark-trajectory-log"
REV = "e50578f0ab904d8e6a7c576c387c1e76ae482c89"
SOURCE = f"https://huggingface.co/datasets/{REPO}"
MODELS = ("claude-sonnet-4", "gemini-2-5-pro", "gpt-5-low")
FIELDS = ("task", "model", "trial", "verified", "calls", "reads", "writes", "other", "error_flag", "source")


def fetch(url):
    for attempt in range(5):
        try:
            with urllib.request.urlopen(url, timeout=40) as response:
                return json.load(response)
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
            if attempt == 4:
                raise
            delay = getattr(exc, "headers", {}).get("Retry-After", "0")
            time.sleep(max(float(delay) if delay.isdigit() else 0, 2**attempt))


def paths():
    index = fetch(f"https://huggingface.co/api/datasets/{REPO}/revision/{REV}")
    paths = sorted(item["rfilename"] for item in index["siblings"]
                   if re.fullmatch(r"mcpmark-v1-0905/[a-z0-9-]+__notion/run-[1-4]/[a-z0-9_-]+/meta.json",
                                   item["rfilename"])
                   and item["rfilename"].split("/")[1].split("__")[0] in MODELS)
    if len(paths) != 28 * 4 * len(MODELS):
        raise ValueError(f"Incomplete panel: {len(paths)} rows")
    return paths


def summarize(path, meta, messages):
    _, config, trial, task, _ = path.split("/")
    result = meta["execution_result"]
    calls = [x for x in messages if x.get("type") == "function_call"]
    inputs = collections.Counter(c["call_id"] for c in calls)
    outputs = collections.Counter(x["call_id"] for x in messages if x.get("type") == "function_call_output")
    if inputs != outputs or len(inputs) != len(calls) or any(x.get("tool_calls") for x in messages):
        raise ValueError(f"Unpaired or unsupported call stream: {path}")
    if type(result["success"]) is not bool:
        raise ValueError(f"Unknown result: {path}")
    reads = writes = 0
    for call in calls:
        name = call["name"]
        if name.startswith(("API-get-", "API-retrieve-")) or name in ("API-post-search", "API-post-database-query"):
            reads += 1
        elif name.startswith(("API-patch-", "API-update-", "API-delete-", "API-create-")) or name == "API-post-page":
            writes += 1
    return dict(task=task, model=config.split("__")[0], trial=int(trial[-1]),
                verified=int(result["success"]), calls=len(calls), reads=reads, writes=writes,
                other=len(calls)-reads-writes,
                error_flag=int(bool(result.get("error_message") or result.get("verification_error"))),
                source=f"{SOURCE}/blob/{REV}/{path}")


def collect(path, cache):
    file = cache / path.replace("/", "_") if cache else None
    if file and file.is_file():
        return json.loads(file.read_text())
    url = f"{SOURCE}/resolve/{REV}/{path}"
    item = summarize(path, fetch(url), fetch(url.replace("/meta.json", "/messages.json")))
    if file:
        file.write_text(json.dumps(item))
    return item


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, help="Optional local cache of aggregate records")
    parser.add_argument("--output", type=Path, help="Write a new CSV instead of checking against the reference")
    args = parser.parse_args()
    if args.cache:
        args.cache.mkdir(parents=True, exist_ok=True)
    panel = paths()
    rows, errors = [], []
    with ThreadPoolExecutor(4) as pool:
        futures = [pool.submit(collect, p, args.cache) for p in panel]
        for n, (path, job) in enumerate(zip(panel, futures), 1):
            try:
                rows.append(job.result())
            except Exception as exc:
                errors.append((path, type(exc).__name__))
            if n % 28 == 0:
                print(f"{n}/{len(panel)} processed. {len(errors)} flagged.", flush=True)
    if errors:
        raise RuntimeError(errors[:8])
    if args.output:
        with args.output.open("x", newline="") as out:
            writer = csv.DictWriter(out, fieldnames=FIELDS, lineterminator="\n")
            writer.writeheader()
            writer.writerows(rows)
    else:
        with (ROOT / "data" / "runs.csv").open(newline="") as expected:
            if list(csv.DictReader(expected)) != [{k: str(v) for k, v in r.items()} for r in rows]:
                raise ValueError("Pinned source and local data differ")
        print("All local records match the pinned archive.")


if __name__ == "__main__":
    main()
