# Assumptions — Saltmarrow Kitchens

The client and systems are fictional, so the prototype uses realistic weekly exports in `data/` instead of live integrations.

Working assumptions:

- Each restaurant has a stable `site_id` shared across the source systems.
- The report compares the latest completed week with the previous week.
- Food purchases are used as a proxy for food cost because stock-count data is not available in the brief.
- Review screenshots are represented as a weekly average score and review count.
- The automation should still produce a report if one source is missing, but flag the data issue clearly.
- In production, the same workflow would pull exports directly from the till, rota, purchasing, reservation and review systems, then email the report on Monday morning.
