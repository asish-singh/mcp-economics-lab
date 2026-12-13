"""Copy the simulator's quoted net amount, without any model or fee calculation."""
import csv
import json
from pathlib import Path
import sys

from refund_replay import DATA, REV
import subprocess


def evaluate(repo):
    repo = Path(repo).resolve()
    if subprocess.check_output(['git', '-C', repo, 'rev-parse', 'HEAD'], text=True).strip() != REV:
        raise ValueError('Use STATE-Bench ' + REV)
    sys.path.insert(0, str(repo))
    from state_bench.domains.customer_support.environment import CustomerSupportEnvironment
    from state_bench.domains.customer_support.schemas import CSEnvironmentData
    from state_bench.schemas import TaskDefinition, StateDiff
    from state_bench.scoring import evaluate_state_requirements
    base = repo / 'state_bench/domains/customer_support'
    with (DATA / 'refund_scores.csv').open() as f:
        expected = {r['task']: int(r['state_pass']) for r in csv.DictReader(f)
                    if r['mode'] == 'checked' and r['view'] == 'quote' and r['seed'] == '17'}
    matches = refunds = 0
    for name in sorted(expected):
        filename = name + '.json'
        path = repo / 'datasets/train_task_trajectories/customer_support' / filename
        task = TaskDefinition.from_dict(json.loads((base / 'tasks' / filename).read_text()))
        env = CustomerSupportEnvironment(CSEnvironmentData.load(base / 'task_envs' / filename), task.now)
        start = env.get_full_snapshot()
        quotes = {}
        for turn in json.loads(path.read_text())['conversation']:
            for call in turn.get('tool_calls') or []:
                tool, args = call['name'], call['arguments']
                confirm = tool == 'process_return' and args.get('confirm')
                if confirm:
                    args['amount'] = quotes[args['item_id']]
                out = env.tool_handlers[tool](args)
                if tool == 'process_return' and out.get('status') == 'preview':
                    quotes[args['item_id']] = out['refund_amount']
                if confirm:
                    refunds += 1
                    assert args['amount'] == out['policy_computed_amount']
        verdict = evaluate_state_requirements(task, StateDiff.compute(start, env.get_full_snapshot()))
        assert verdict.score == expected[name]
        matches += verdict.score
    print(f'Quote passthrough: {refunds} correct amounts, {matches}/{len(expected)} state passes')


if __name__ == '__main__':
    evaluate(sys.argv[1])
