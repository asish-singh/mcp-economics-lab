"""Extract numerical observations from Sierra's original paper archive, no live model calls."""
import argparse
import csv
from decimal import Decimal
import hashlib
import json
from pathlib import Path
import subprocess

REV = 'd92229001ad574251e4696545abcae1e74c3edaf'
FILES = {
    'gpt-4.1-mini-2025-04-14_retail_base': '8a55836aa5e9ed735c9900c0e357b1dd80f71c28',
    'gpt-4.1-2025-04-14_retail_default': 'b30d695834f16ddbb114e254e9fc35376d819f6b',
    'o4-mini-2025-04-16_retail_default': 'bfd1be3546169e95d47f49c8b6fdf59e93a20188',
    'claude-3-7-sonnet-20250219_retail_default': '1b0e345db5bd9ae5cecfc70ff399f590be70c4f8',
}
DATA = Path(__file__).resolve().parents[1] / 'data/support'


def extract(repo):
    if subprocess.check_output(['git', '-C', repo, 'rev-parse', 'HEAD'], text=True).strip() != REV:
        raise ValueError('Expected tau2-bench revision ' + REV)
    reference = None
    rows = []
    for stem, digest in FILES.items():
        path = Path(repo) / 'data/tau2/results/final' / (stem + '_gpt-4.1-2025-04-14_4trials.json')
        raw = path.read_bytes()
        if hashlib.sha1(f'blob {len(raw)}\0'.encode() + raw).hexdigest() != digest:
            raise ValueError('Archive mismatch ' + stem)
        record = json.loads(raw, parse_float=Decimal)
        info = record['info']
        model = info['agent_info']['llm']
        keys = {k: info[k] for k in ['user_info', 'environment_info', 'max_steps', 'max_errors', 'num_trials', 'seed']}
        keys['tasks'] = record['tasks']
        sims = record['simulations']
        keys['pairs'] = sorted((s['task_id'], s['trial'], s['seed']) for s in sims)
        if reference is not None and keys != reference:
            raise ValueError('Unmatched tasks, settings or seeds')
        reference = keys
        expected = {(t['id'], k) for t in record['tasks'] for k in range(4)}
        if len(sims) != 456 or len(expected) != 456 or expected != {(s['task_id'],s['trial']) for s in sims}:
            raise ValueError('Incomplete trials')
        for s in sorted(sims, key=lambda s: (int(s['task_id']), s['trial'])):
            reward = s['reward_info']['reward']
            cost = s['agent_cost']
            if reward not in (0,1) or cost is None or cost < 0:
                raise ValueError('Unusable observation')
            rows.append(dict(model=model, task=int(s['task_id']), trial=s['trial'], seed=s['seed'],
                             passed=int(reward), db_match=int(s['reward_info']['db_check']['db_match']),
                             agent_usd=str(cost), run_id=s['id']))
    with (DATA / 'retail.csv').open('w', newline='') as out:
        writer = csv.DictWriter(out, fieldnames=rows[0], lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('checkout')
    extract(parser.parse_args().checkout)
