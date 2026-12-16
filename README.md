# Saltmarrow Kitchens — weekly trading report automation

This is a working prototype for the Cybix automation assessment.

The client problem: six restaurants send their weekly numbers through different systems, and Dev spends about six hours every Monday turning them into a trading report. Managers receive a nine-tab spreadsheet that most of them do not open, so problems are spotted late. This prototype turns the weekly exports into a concise mobile-friendly report that shows what changed and where managers should look first.

## What the automation does

Input:

- till sales by restaurant
- staff hours from the rota
- food purchases
- bookings and no-shows
- review scores

Output:

- an HTML weekly trading report
- week-on-week changes in net sales
- food cost measured against net food sales
- staff cost measured against net sales
- clear focus points for each restaurant
- short suggested actions for managers
- one-page summary sections for each site
- a preview of Marta's short WhatsApp summary

The client systems are fictional, so the workflow uses realistic sample exports embedded in the n8n workflow. The source CSV files are also kept in `data/` so the logic can be tested locally.

## Automation shape

```mermaid
flowchart LR
    A[Webhook trigger] --> B[Load sample exports]
    B --> C[Validate source data]
    C --> D[Build weekly report]
    D --> E[Respond with HTML report]
```

Inside the report node, the workflow normalizes restaurant identifiers through the mapping table, converts gross till sales to net sales, calculates staff and food cost percentages, compares the week with the previous week and applies Marta's alert thresholds.

See [docs/architecture.md](docs/architecture.md) for the technical node view and [docs/schemes/README.md](docs/schemes/README.md) for the detailed visual scheme with client context.

## Repository layout

```text
data/        sample weekly exports
src/         report logic, local builder, workflow builder and workflow test
workflow/    importable n8n workflow JSON
docs/        assumptions, architecture, production review and visual schemes
demo/        demo script, live links and submission notes
```

## Run locally

No external dependencies are needed.

```bash
npm run build
npm test
```

`npm run build` creates:

```text
dist/saltmarrow-weekly-report.html
dist/saltmarrow-report-data.json
workflow/saltmarrow-weekly-report.json
```

`npm test` simulates the n8n Code nodes in order, checks that the workflow produces the report, and validates the calculation against the client rules gathered during scoping.

The validation covers the points that would otherwise be easy to claim but not prove: net-sales calculation, food-cost basis, mapping coverage, week-on-week comparison, alert thresholds, zero-sales days and missing till days.

## Live demo

The workflow is published in n8n Cloud during the assessment:

```text
https://ezpectus-cybix.app.n8n.cloud/webhook/saltmarrow-weekly-report
```

Opening that URL runs the workflow and returns the HTML report in the browser.

## Use in n8n Cloud

1. Open the n8n instance.
2. Create a new workflow.
3. Use **Import from File** and select `workflow/saltmarrow-weekly-report.json`.
4. Save the workflow.
5. Activate it.
6. Open the production webhook URL from the **Webhook** node in a browser.

The browser should show the finished HTML trading report. No credentials are needed for the prototype because the sample exports are embedded in the first Code node.

## Production version

In a real deployment, the first node would be replaced with direct connections or scheduled imports from the cloud till, rota, purchasing spreadsheet, reservation system and Google review source. A schedule trigger would run the workflow every Monday morning, and the final node would email the report before 8am instead of returning it in the browser. Marta would also receive a short WhatsApp summary.

The business runs on Google Workspace, so email delivery and spreadsheet imports fit the client's existing environment. Because the purchase sheet is incomplete on Monday, the production food-cost line should be labelled as a week-in-arrears figure or an estimate.

The calculation and warning logic would stay the same. Because the client exports do not include prior weeks, the production version would also store each week's output so week-on-week and later year-on-year comparisons are based on real history.

## Assumptions, architecture and production review

See `docs/assumptions.md` for the working assumptions, `docs/architecture.md` for the workflow shape, and `docs/production-impact-review.md` for what I would change before a real rollout.
