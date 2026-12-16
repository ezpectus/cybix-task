# Submission notes — Saltmarrow Kitchens

I chose the Saltmarrow Kitchens Monday trading report issue.

I built a working n8n Cloud prototype. Opening the live webhook runs the workflow and returns a mobile-friendly HTML trading report. The workflow loads realistic sample exports, validates the inputs, joins restaurant identifiers through a mapping table, calculates the weekly movement and produces warnings for the client thresholds.

Live demo:
https://ezpectus-cybix.app.n8n.cloud/webhook/saltmarrow-weekly-report

GitHub repository:
https://github.com/ezpectus/cybix-task

What is included in the repository:
- the importable n8n workflow JSON;
- the report calculation logic;
- realistic sample exports for all six sites;
- local build and workflow simulation tests;
- the assumptions and a production impact review;
- the demo script and submission notes.

The main client requirements are implemented in the calculation. Restaurant names are joined through a mapping table. Sales are measured net of VAT and service charge. Food cost is measured against net food sales, not total sales. Staff cost uses scheduled hours plus a clearly labelled salaried-manager allocation. The report flags sales down more than 8%, staff cost above 32%, review scores below 4.3, zero-sales days and missing till days. Individual pay is not shown.

The client systems are fictional, so I used realistic sample data. The main assumptions are written in docs/assumptions.md. Important ones: VAT is 20%, the sample service charge is an effective 8%, hourly staff cost is £14.50 fully loaded, and salaried manager cost is £750 per site per week because no amount was provided.

To run locally:

npm run build
npm test

No external dependencies are needed. The test simulates the n8n Code nodes in order, checks that the workflow produces the report, and validates the main client rules: net-sales calculation, food-cost basis, alert thresholds, mapping and missing till days.

The packaged HTML report includes one-page summary sections for each site and a preview of Marta's short WhatsApp summary. The current live webhook proves the end-to-end n8n automation path with the same core calculation and warnings.

What I would do next: connect the real till and rota systems, read the purchase and reservation files from controlled Google Drive locations, add a Monday schedule, store weekly snapshots for real history, email the report through Google Workspace before 8am and send Marta's WhatsApp summary. Because food purchases are updated on Thursdays, the production food-cost line should be labelled as a week-in-arrears figure or an estimate.

The client budget is roughly £8,000 to £12,000. For that budget I would not start with labour forecasting, supplier analytics or a large BI build. I would first make the Monday report reliable, trusted and easy for Dev to check in about 30 minutes.
