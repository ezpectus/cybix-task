# Assumptions — Saltmarrow Kitchens

The client and systems are fictional, so the prototype uses realistic exports in `data/` instead of live integrations.

What the client did confirm through the portal assistant:

- each system uses different restaurant spellings or short codes;
- the till uses site numbers 101 to 106;
- the automation needs a mapping table;
- Marta wants alerts when sales fall more than 8% week on week, staff cost is above 32%, review rating is below 4.3, or any day has zero sales;
- staff cost target is under 30% and food cost target is under 28%.

Working assumptions:

- Operations owns the mapping table in `data/site_mapping.csv`.
- The till export is daily. The automation groups those rows into weekly trading numbers.
- The report compares the latest completed week with the previous week.
- The rota export contains staff hours, not pay cost. Staff cost is calculated at an assumed £14.50 per hour.
- Food purchases are used as a proxy for food cost because stock-count data is not available in the brief.
- Review screenshots are represented as a weekly average score and review count.
- The automation should still produce a report if one source is missing, but flag the data issue clearly.
- In production, the same workflow would pull exports directly from the till, rota, purchasing, reservation and review systems, then email the report on Monday morning.
