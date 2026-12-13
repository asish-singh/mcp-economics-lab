# Testing a pricing rule for one AI workflow

A product lead and a private equity operating partner can use this checklist to compare alternatives before changing a customer’s bill. [Read the sample decision memo](../site/pricing-memo.pdf).

## 1. Define the unit of work

For example, an agent might read five documents, retry an update twice and close one support ticket. The application sees the writes. The customer cares about resolution. Agree on what counts if the ticket reopens tomorrow. Decide how to count retries, duplicate requests, partial results and reversals. If both sides cannot verify a result, keep outcome billing hypothetical.

## 2. Compare bills on the same history

Have the product analyst identify one row per attempt, including failures. Use the [simulator](https://mcp-lab-preview.asishsingh.in/replay.html#simulator) with just the number of calls and the verified outcome. Use the [group comparison](groups.md) to test changes in spending and cost coverage. Compare proposed charges with the existing plan inside the company. Include fixed fees, allowances and negotiated exceptions in that comparison. Review the largest increases by customer. Check the cost of serving unsuccessful runs as well as successful ones.

## 3. Run a test before launch

Set the rates using one complete billing period. Freeze them and compute hypothetical invoices for the next period while leaving real invoices untouched. Identify which customers would see a large change and why. Have the product, finance and support leads agree on acceptable changes in margin, customer spend and disputes before reviewing the results.

## Compare notes

To discuss a workflow, [start a conversation on GitHub](https://github.com/asish-singh/mcp-economics-lab/issues/new) or email Asish Singh at [asish.singh@alumni.ashoka.edu.in](mailto:asish.singh@alumni.ashoka.edu.in). GitHub issues are public. A brief description of the decision is enough. Keep logs, customer identifiers, invoices and credentials in your own environment.
