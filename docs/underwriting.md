# Reviewing an AI earnings claim

[Open the review](https://mcp-lab-preview.asishsingh.in/underwrite.html) or open `site/underwrite.html` from a local checkout. Start with **Import CSVs** to download the Atlas fixtures. Choose **Export memo** for a printable summary or **Download review CSV** for an item-level schedule.

## The question

How much of the seller’s annual AI earnings uplift can an analyst tie to three representative closed months? Use an incremental basis throughout. Pick one company, one initiative, an explicit baseline without the initiative, and one currency (USD). Remove amounts already in the earnings baseline to avoid double counting. For example, an employee moved to other work can increase capacity while payroll remains unchanged.

The fictional Atlas case assumes the baseline excludes the entire initiative. The modeled run rate is incremental to that baseline. It must never be added again to earnings that already include it.

| Annual USD | Seller | Screen | What to check |
|---|---:|---:|---|
| Support revenue | 2,400,000 | 1,800,000 | The rest is in the pipeline |
| Labor savings | 1,200,000 | 600,000 | Half the benefit is released capacity |
| Inference | −600,000 | −960,000 | Verify rates, volume and retries |
| Review labor | 0 | −240,000 | Confirm incremental staffing |
| Platform | 0 | −200,000 | Check the recurring ledger lines |
| Total | 3,000,000 | 1,000,000 | Reconcile each adjustment with finance |

At a hypothetical 10× multiple, a $2 million annual difference implies a $20 million difference in enterprise value **only if** the difference persists in EBITDA with everything else fixed. The screen does not calculate deal price, equity value or investment returns.

## Preparing the two files

1. The deal team obtains authorization for the review. The company analyst keeps source records and the mapping from opaque source IDs to files inside the company.
2. Finance prepares **claims** from the seller’s earnings schedule. Each row has `case_id,item_id,kind,annual_usd`. Enter unsigned annual amounts. Kind determines the sign. Add each omitted recurring cost as a zero claim. Include at least one benefit and an inference row.
3. Assemble **evidence** with `case_id,month,item_id,basis,usd,source_id`. Group each item by month and basis. The source ID is a unique reference to that aggregate in the analyst’s working papers. Each item must have evidence in all three consecutive months, including a confirmed zero when applicable.
4. Separately, finance provides one monthly total each for eligible revenue, removed expenses and recurring costs. Append these nine controls to the evidence file using item ID `TOTAL` and basis `revenue`, `savings` or `cost`. Populate zeros explicitly. Deriving the totals from the rows being tested destroys the independence of the check.
5. Import both files together. Resolve rejected records locally. Open each line to compare the eligible amount with source IDs. Withhold doubtful benefits and check the effect on the memo. Reconcile all cost omissions in the inputs. Keep the private exports with the approved reviewers.

| Kind | Eligible evidence basis | Excluded basis | Typical working papers |
|---|---|---|---|
| revenue | recognized | pipeline | Incremental recognized revenue net of credits and displaced revenue, tied to contracts and accounting records |
| savings | removed | capacity | Payroll or supplier expenses actually removed versus time redeployed |
| inference | invoice | — | Allocated model expenses including retry volume, on the same accounting basis |
| review | payroll | — | Incremental review and escalation payroll |
| overhead | ledger | — | Other incremental recurring operating expenses |

Use closed months in YYYY-MM format. IDs use 1–32 uppercase letters, digits, underscores or hyphens, starting with a letter. Plain UTF-8 CSV only, exact header order, no quotes or free text. Use nonnegative USD with up to two decimals and a $1 billion limit per amount. Aggregate signed credits before entry. If a net benefit becomes negative, split out the cost and document it separately. Up to 100 claims, 4,000 evidence rows and 1 MB per file. Do not put raw invoices, names, prompts or credentials in these files.

## Calculation and limitations

- The [engine](../site/claim-model.js) works in integer cents. It takes four times each eligible three-month total. It caps benefits at the seller’s amount and retains the higher of planned or observed costs. These are intentionally conservative screening assumptions.
- Withholding sets a benefit to zero. Revenue retention multiplies screened revenue. Relative usage and unit rate multiply screened inference cost. Round each adjusted magnitude to cents, half up. All other inputs remain fixed. The value gap equals the seller’s annual impact minus the scenario impact, times the selected multiple.
- Break-even volume divides scenario earnings before inference by screened inference cost at the selected unit rate. This is a continuous approximation before rounding. For Atlas, $1.96 million divided by $960,000 is approximately 2.04×. It assumes linear costs. Validate minimum commitments, step pricing and changes in service quality separately.
- The app checks structure, IDs, required periods and arithmetic against the supplied totals. It cannot authenticate source records, confirm that periods have closed, detect repeated economic benefits under different IDs, validate accounting classifications or establish that AI caused a change. A three-month annualization can mislead when growth or seasonality is material. No external service reviews the files.
- Inputs and analyst changes remain in page memory. Reopening the workspace resets it. Exports contain case and item IDs. The CSV includes source IDs. Review downloaded files before sharing. For confidential work, use an approved offline environment and local files. Browser extensions, device controls and print destinations remain the operator’s responsibility.

## Background

[Vista’s analysis of inference economics](https://www.vistaequitypartners.com/insights/inference-economics-enterprise-ai/) discusses how inference costs scale. The [SEC staff’s non-GAAP interpretations, question 100.01](https://www.sec.gov/rules-regulations/staff-guidance/corporation-finance-interpretations/non-gaap-financial-measures) discuss recurring operating costs in public reporting. Those sources provide context. The screening assumptions are specific to this prototype and do not establish compliance or a quality-of-earnings opinion.
