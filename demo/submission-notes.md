# Submission notes — Saltmarrow Kitchens

I chose the Saltmarrow Kitchens Monday trading report issue.

I built a working n8n Cloud prototype. Opening the live webhook runs the workflow and returns a mobile-friendly HTML trading report. The workflow loads realistic sample exports, validates the inputs, joins the different restaurant identifiers through a mapping table, calculates the weekly movement and produces warnings for the client thresholds.

Live demo:

```text
https://ezpectus-cybix.app.n8n.cloud/webhook/saltmarrow-weekly-report
```

GitHub repository:

```text
https://github.com/ezpectus/cybix-task
```

The client systems are fictional, so I used realistic sample data. The main assumptions are written in `docs/assumptions.md`, and `docs/production-impact-review.md` explains what I would change before a real rollout.

Important assumptions: VAT is assumed at 20%, the sample service charge is an effective 8%, hourly staff cost is assumed at £14.50 fully loaded, and salaried manager cost is assumed at £750 per site per week because no amount was provided.

The calculation follows the client answers where possible. Targets are measured against net sales, food cost is measured against net food sales, zero-sales or missing till days are flagged, and individual pay is not shown. The packaged HTML report includes one-page summary sections for each site and a preview of Marta's short WhatsApp summary.

To run locally:

```bash
npm run build
npm test
```

No external dependencies are needed.

What I would do next: connect the real exports, add a Monday schedule, store weekly snapshots for real history, email the report through Google Workspace before 8am, send Marta's WhatsApp summary, and connect the finance budget Google Sheet for budget comparison. The client budget is roughly £8,000 to £12,000, so I would keep the first production version simple and reliable rather than adding extra reporting features before the Monday report is trusted.
