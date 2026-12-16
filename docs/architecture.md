# Architecture — Saltmarrow Kitchens automation

## Current assessment prototype

```mermaid
flowchart LR
    A[GET webhook trigger] --> B[Load sample exports]
    B --> C[Validate source data]
    C --> D[Build weekly report]
    D --> E[Respond with HTML report]

    F[site_mapping.csv] --> D
    G[till_sales.csv] --> B
    H[rota_hours.csv] --> B
    I[food_purchases.csv] --> B
    J[bookings.csv] --> B
    K[review_scores.csv] --> B
```

The webhook is used as the assessment trigger so the workflow can be demonstrated live in a browser. In a production Monday workflow, the webhook would be replaced or complemented by a schedule trigger.

## What each workflow node does

| Node | Responsibility |
|---|---|
| Webhook | Starts the live demo run. |
| Load sample exports | Embeds realistic source data because the client systems are fictional. In production this becomes direct connectors or controlled file imports. |
| Validate source data | Parses the CSV inputs, checks required sources, counts rows and passes data issues forward instead of hiding them. |
| Build weekly report | Normalizes site identifiers, calculates net sales, cost percentages, week-on-week movement, warnings, site summaries and the WhatsApp-summary preview. |
| Respond with HTML report | Returns the finished mobile-friendly report to the browser. |

## Calculation flow inside the report node

```mermaid
flowchart TD
    A[Raw source rows] --> B[Normalize identifiers through mapping table]
    B --> C[Aggregate daily till rows into Monday-Sunday weeks]
    C --> D[Remove service charge and VAT from gross sales]
    D --> E[Calculate net food sales]
    E --> F[Calculate staff cost and food cost percentages]
    F --> G[Compare current week with previous week]
    G --> H[Apply client alert thresholds]
    H --> I[Render group summary, site summaries and data warnings]
```

## Client rules implemented

- sales drop warning when movement is more than 8% down week on week;
- staff-cost warning above 32% of net sales;
- review warning below 4.3;
- zero-sales or missing till-day warning;
- staff-cost target shown against 30%;
- food-cost target measured against net food sales;
- site totals only, with no individual pay or employee breakdown.

`src/validate-client-rules.mjs` turns these rules into executable checks.

## Production target shape

```mermaid
flowchart LR
    A[Monday schedule trigger] --> B[Till connector or 4am CSV email]
    C[Rota connector] --> F[Validate and normalize]
    D[Google Drive purchase sheet] --> F
    E[Manual reservations CSV location] --> F
    G[Structured review input] --> F
    B --> F
    F --> H[Calculate report]
    H --> I[Store weekly snapshot]
    H --> J[Render report]
    J --> K[Email managers through Google Workspace]
    J --> L[Short WhatsApp summary for Marta]
```

The production shape intentionally stays narrow. The first rollout should make the Monday report reliable and easy for Dev to check, rather than adding labour forecasting or a larger BI build before the numbers are trusted.

For the stakeholder-facing visual version, including the client context behind the flow, see [schemes/README.md](schemes/README.md).
