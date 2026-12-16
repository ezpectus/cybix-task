# Client context behind the automation scheme

This note explains the automation diagrams in plain English. It is the bridge between the client conversation and the technical workflow. Read it together with the overview first; use the detailed appendix only when checking specifics.

## What the client actually wants

Saltmarrow Kitchens runs six restaurants around Bristol and Bath. The weekly trading numbers exist, but they are scattered across systems and use different identifiers. Dev currently spends about six hours every Monday turning them into a report. Managers then receive a nine-tab spreadsheet that most of them do not open.

The useful outcome is not “more data”. It is a short report that a site manager can read on a phone before trading starts on Monday:

- one-page summary per site;
- a short group summary;
- clear warnings where something needs attention;
- no employee-level pay detail;
- little enough manual work that Dev can check it in about 30 minutes.

That is why the prototype optimises for clarity and trust rather than for a large BI surface.

## What data is confirmed

| Source | What is known | Design consequence |
|---|---|---|
| Cloud till | Gross food and drink sales are available. A daily CSV is emailed at 4am Monday, and direct connection is also possible. | The prototype uses till rows as the sales source. Production can use the CSV first or direct connector later. |
| Till export timing | A missing day usually means a closure or till fault. | Missing days are treated as visible data gaps, not silently skipped. |
| Rota software | Scheduled hours are available and direct connection is possible. Salaried manager cost is not included. | Staff cost uses scheduled hours plus a clearly labelled manager-cost allocation. |
| Food purchases | Finance owns a Google Sheet and updates it on Thursdays. | Monday food cost for the latest week is incomplete, so production should label it as week-in-arrears or an estimate. |
| Reservations | Reservations require manual CSV download. | Production needs a controlled file location or manual upload step. |
| Google reviews | There is no export; Dev tracks screenshots, roughly 15 reviews per site per week. | The prototype uses a structured sample feed. Production needs a manual score input or a separate review collection process. |
| Site identifiers | The same restaurant appears under different identifiers across systems. | A mapping table is a required part of the automation, not an implementation detail. |

## Calculation decisions shown in the scheme

The report uses Monday-Sunday trading weeks. Week-on-week comparison means the current seven-day trading week against the previous seven-day trading week.

Sales are measured net. The calculation removes the optional service charge first and then removes VAT. In the sample data VAT is 20% and the effective service charge is 8%, because those values were not provided by the client systems.

Food cost is measured against net food sales, not total sales. Staff cost is measured against net sales. Because the rota export does not include salaried manager cost, the prototype allocates an assumed £750 per site per week and labels that assumption openly.

The implemented alert rules are the client thresholds:

- sales down more than 8% week on week;
- staff cost above 32%;
- review score below 4.3;
- any zero-sales day;
- any missing till day.

The target lines shown to managers are staff cost under 30% and food cost under 28%.

## What the prototype proves

The prototype proves the important part of the automation: source rows can be validated, joined through the mapping table, turned into net weekly movement and rendered as a mobile-friendly report with warnings. It also shows the intended output shape: group summary, one-page site sections and a short WhatsApp-style summary for Marta.

`npm test` does more than render the page. It simulates the workflow nodes and validates the calculation against these client rules.

## What is still prototype scope

The live assessment version still uses realistic embedded sample exports because the client systems are fictional. It does not yet connect to the real till, rota, Google Sheet or reservation system. It does not yet store weekly snapshots, send email through Google Workspace or send WhatsApp messages.

Those are production steps, not missing calculation logic. The production rollout should first make the Monday report reliable and easy for Dev to check. Given the client's roughly £8,000-£12,000 budget, that is more valuable than starting with labour forecasting, supplier analytics or a wider BI build.

## Related documents

- [assumptions.md](../assumptions.md) — exact working assumptions.
- [architecture.md](../architecture.md) — technical node-level architecture.
- [production-impact-review.md](../production-impact-review.md) — what should change before a real rollout and why.
