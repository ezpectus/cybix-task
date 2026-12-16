# Assumptions — Saltmarrow Kitchens

The client and systems are fictional, so the prototype uses realistic exports in `data/` instead of live integrations.

What the client confirmed through the portal assistant:

- each system uses different restaurant spellings or short codes;
- the till uses site numbers 101 to 106;
- the automation needs a mapping table;
- Marta wants alerts when sales fall more than 8% week on week, staff cost is above 32%, review rating is below 4.3, or any day has zero sales;
- staff cost target is under 30% and food cost target is under 28%;
- the trading week runs Monday to Sunday;
- the till system is cloud based, can be connected to directly, and also emails a daily sales CSV at 4am; those figures are gross;
- targets are measured against net sales after removing VAT and the optional 10% service charge;
- the till can split food and drink sales, and food cost is measured against food sales;
- an absent day in the till export usually means a closure or a till fault, and Marta wants that flagged;
- the rota software can be connected to directly; its export uses scheduled hours, and its cost figure includes gross pay plus employer NI and pension;
- the rota software cost figure leaves out salaried managers, and Dev currently splits that cost evenly across the six sites by hand;
- the finance lead updates the food purchase spreadsheet on Thursdays, so the latest week is incomplete on Monday;
- the reservations system offers a manual CSV download;
- review scores come from each site's Google profile, with no export or summary email, and roughly 15 new reviews arrive per site each week;
- none of the exports include previous-week figures, so a production version needs to store past results;
- the budget is already held in a Google Sheet by the finance lead;
- the report should go to the managers and Marta by 8am UK local time on Monday, with a short WhatsApp summary for Marta;
- Dev currently spends about six hours building the report, and the desired end state is closer to 30 minutes of checking;
- managers currently receive a nine-tab spreadsheet that most of them do not open;
- managers read almost everything on their phones, so the report should be concise and mobile friendly;
- individual pay must not be visible to site managers, so only site totals should be shown;
- the business runs on Google Workspace, and managers read reports on their phones through that environment;
- Marta Lindqvist and Dev Okafor want a one-page summary for each site plus a short group summary;
- the implementation budget is roughly £8,000 to £12,000, and they want the report running before Christmas trading;
- the client eventually wants comparisons against last week, the same week last year, and budget.

Working assumptions in this prototype:

- Operations owns the mapping table in `data/site_mapping.csv`.
- The sample till export contains gross sales, food sales, drink sales and service charge. Because the exact service-charge application was not specified, the sample data assumes an effective 8% service charge across sales.
- VAT is calculated at 20%. If the client uses a different treatment for some items, that rate belongs in configuration.
- Net sales are calculated as gross sales minus service charge, then VAT removed. Food cost is compared with net food sales only.
- The rota export contains scheduled hourly staff hours, not a separate cost extract. Hourly staff cost is calculated at an assumed fully loaded £14.50 per hour, representing gross pay plus employer NI and pension.
- Salaried manager cost is split evenly across sites, as the client described. Because no amount was given, the prototype assumes £750 per site per week and states it openly in the report.
- Food purchases are used as a proxy for food cost because stock-count data is not available in the brief. In production the food-cost line should be labelled as a week-in-arrears figure or an estimate because the purchase sheet is incomplete on Monday. This prototype uses complete sample purchase rows so the calculation can be demonstrated end to end.
- Review screenshots are represented as a weekly average score and review count.
- Bookings are used only as an operational signal through the no-show rate, because the client did not define whether a booking means a table, a cover or a reservation record. The prototype uses 6% no-shows, or a two-percentage-point week-on-week rise, as a medium-priority caution rather than a client-confirmed alert threshold.
- The sample data contains two weeks so week-on-week movement can be demonstrated. In production, the workflow would store each week's result and use that stored history instead.
- The prototype implements the last-week comparison. Same-week-last-year and budget comparison are marked as next steps because no budget or prior-year data was provided.
- The automation should still produce a report if one source is missing, but flag the data issue clearly.
- In production, the same workflow would pull exports directly from the till, rota, purchasing, reservation and Google review sources, then email the report and send Marta's short summary before 8am on Monday.

Delivery assumptions where the client did not specify:

- Marta's WhatsApp summary should include the headline figures plus red flags, because a warning without the underlying numbers is hard to act on.
- Managers should receive the report by email, with a browser link or attachment depending on the client's normal setup.
- The prototype does not restrict group numbers by site because the client already expects one shared group summary.
- Reports should be archived by week so later comparisons can use real history.
- An on-time report with one clearly marked data gap is better than a late report, as long as the gap is visible.
- Positive sales movements can be shown in the table, but only the client's agreed problem thresholds create warnings.
- Low review volume should make the review score less prominent, because a small sample can move sharply.
