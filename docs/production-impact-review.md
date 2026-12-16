# Production impact review — Saltmarrow Kitchens

This note separates what the client actually provided, what the prototype already proves, and what I would change before calling it production ready.

## 1. What data and access the client described

| Source | What is known | Practical consequence |
|---|---|---|
| Till | Cloud-based, can be connected to directly, and emails a daily gross sales CSV at 4am. Uses site numbers 101–106. Figures include VAT and optional service charge. | The automation can use either a direct connector or the 4am email as a fallback. Net sales must be calculated rather than copied directly. |
| Rota | Can be connected to directly. Uses scheduled hours. Cost includes gross pay plus employer NI and pension, but excludes salaried managers. | Hourly labour can be automated, but manager cost needs either a finance input or a clearly labelled allocation. |
| Food purchases | Kept in a Google Sheet by the finance lead and updated on Thursdays. | On Monday the current week is incomplete, so food cost should be labelled as a week-in-arrears figure or an estimate. |
| Reservations | Manual CSV download only. | This is the weakest input operationally. Someone still has to export it unless another access method appears. |
| Reviews | Google profiles, currently tracked through screenshots. Roughly 15 new reviews per site each week. No export or summary email was identified. | For production, the simplest reliable option may be a small structured weekly input sheet unless a review API or scraping method is approved. |
| Site identifiers | Different systems use different spellings and short codes. | A mapping table is required. It also prevents arguments caused by mismatched restaurant names. |
| Budget | Already kept in a Google Sheet by the finance lead. Exact structure was not specified. | Budget comparison is feasible later, but should not block the first Monday report. |
| Delivery environment | The business runs on Google Workspace. Managers read mostly on phones. | Email and Google Sheet imports fit the client's existing tools. The report should be concise and mobile friendly. |
| Time and budget | Report needed by 8am Monday. Current manual work is about six hours. Target is closer to 30 minutes of checking. Budget is roughly £8,000–£12,000 and they want it running before Christmas trading. | The first production version should stay narrow and reliable rather than turning into a large reporting platform. |

## 2. What the prototype already proves

The current workflow proves the core automation path:

1. receive a trigger through n8n;
2. load weekly source exports;
3. validate that required sources are present;
4. join sites through a mapping table;
5. calculate net sales, net food sales, staff-cost percentage and food-cost percentage;
6. compare current and previous week;
7. flag client-defined problems;
8. return a mobile-friendly HTML report.

That is the risky logic. The remaining production work is mostly integration, storage and delivery.

## 3. What I would change first for production

| Change | Why it matters | Impact |
|---|---|---|
| Replace embedded sample exports with real till and rota connectors | Removes manual handling for the two most important inputs. | Higher implementation effort, but the biggest reduction in Dev's Monday work. |
| Store weekly snapshots of raw row counts and calculated metrics | Current exports do not contain history, so real week-on-week and later year-on-year comparisons need stored data. | Adds a small database or structured sheet. Makes the report more trustworthy over time. |
| Treat food cost as week-in-arrears or clearly labelled estimate | The purchase sheet is incomplete on Monday because it is updated on Thursdays. | Slightly less current, but much more honest and less likely to be challenged. |
| Send the report through Google Workspace email before 8am | Managers already read there. The report needs to arrive, not wait for someone to open a webhook. | Adds email permissions and delivery testing. Necessary for real adoption. |
| Add Marta's short WhatsApp summary | Marta asked for a short summary as well as the report. | Small feature, but useful only after the main email path is stable. |
| Move thresholds and mapping into a controlled reference table | Site codes and thresholds will change eventually. | Easier maintenance, but someone must own changes. Operations should own mapping; Marta/Dev should approve threshold changes. |
| Validate against one real anonymised week | Sample data can prove logic, but not real column names, missing rows or export quirks. | Best way to avoid a failed first Monday. Requires Dev to supply real exports. |
| Split output into a short group summary plus one-page site sections | This matches what Marta and Dev described and how managers read on phones. | The current HTML already moves in that direction. Production may need separate emails or anchored sections rather than one long page. |

## 4. What I would not change yet

I would not replace n8n for the first production version. The workflow is simple enough to inspect, the client problem is orchestration rather than heavy computation, and the prototype already runs end to end. Rewriting it as a custom service would add cost without solving the client's main problem sooner.

I also would not add labour forecasting, supplier variance analysis, review-theme tagging or a midweek flash report yet. They may be useful later, but the client's immediate pain is the Monday report. Extra features before the numbers are trusted would make adoption harder.

## 5. Biggest delivery risks

- The reservations export is still manual.
- Review scores currently depend on screenshots.
- Manager cost is not fully represented in the rota export.
- The exact food purchase sheet structure is unknown.
- The client has not said who owns failed runs, corrections or threshold changes.
- If managers see individual pay or unreliable numbers once, trust in the report may drop quickly.

## 6. Recommended production slice

The smallest useful production version would be:

1. Monday 4am–7am scheduled run;
2. direct till and rota imports where possible;
3. purchase and reservation files read from controlled Google Drive locations;
4. review scores entered into a structured weekly sheet;
5. stored weekly snapshots;
6. one email to managers with the group summary and site sections;
7. one short WhatsApp summary to Marta;
8. a simple run log showing whether each source loaded and how many rows were read.

That version is narrow enough to fit the stated budget and important enough to reduce Dev's Monday work from hours of assembly to a checking task.
