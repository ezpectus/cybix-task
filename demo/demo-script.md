# Demo script — Saltmarrow Kitchens

This is the short script used for the walkthrough recording. It is included so the demo narrative can be checked against the actual implementation.

## Opening

Hi. I chose the Saltmarrow Kitchens issue.

They have six restaurants. Every Monday, Dev spends about six hours making the weekly report by hand. The report goes into a big spreadsheet, and most managers do not open it. So problems are found too late.

I built a working automation for this.

## Live report

This is the live automation link. When I open it, the workflow runs and returns the report.

At the top, we can see net sales, staff cost, food cost and review score. The numbers use net sales, not gross sales. The workflow removes service charge and VAT first. Food cost is checked against food sales only.

## Warnings

This part is the most useful. It tells managers what to look at first.

Clifton sales are down eight point eight percent, which is worse than the eight percent alert line. Widcombe staff cost is thirty two point six percent, which is above the alert line. Widcombe also has one day with zero sales. That may be a closed day, but it may also be a till problem, so the report flags it.

## Workflow structure

The webhook starts the workflow. The first code node loads the sample exports. In a real version, it would connect to the till and rota systems, and read the purchase sheet and booking export.

The validation node checks the input data. The report node builds the report. It uses a mapping table because every system names the restaurants differently. The final node returns the HTML report.

## Assumptions and next steps

The client systems are fictional, so the prototype uses realistic sample data. The assumptions are written down in the repository. For example, staff cost uses £14.50 per hour as a fully loaded hourly cost. Manager cost is added separately because the rota export does not include salaried managers.

Next, I would connect the real exports, add the Monday schedule, email the report before 8am and send Marta the short WhatsApp summary. The goal is to reduce Dev's work from six hours to about thirty minutes of checking.
