const ASSUMED_HOURLY_COST_GBP = 14.5;
const ASSUMED_MANAGER_COST_PER_SITE_WEEK_GBP = 750;
const VAT_RATE = 0.20;

const money = value => `£${Math.round(value).toLocaleString('en-GB')}`;
const oneDecimal = value => value.toFixed(1);
const signedPct = value => `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`;
const signedPp = value => `${value >= 0 ? '+' : ''}${value.toFixed(1)}pp`;
const escapeHtml = value => String(value).replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[char]));

export function parseCsv(text) {
  const [headerLine, ...lines] = text.trim().split(/\r?\n/);
  const headers = headerLine.split(',');
  return lines.filter(Boolean).map(line => {
    const values = line.split(',');
    return Object.fromEntries(headers.map((header, index) => [header, values[index]]));
  });
}

const key = row => `${row.site_id}|${row.week_start}`;
const indexRows = rows => new Map(rows.map(row => [key(row), row]));
const num = value => Number(value ?? 0);
const pctChange = (current, previous) => previous ? ((current - previous) / previous) * 100 : 0;

function weekStart(dateString) {
  const date = new Date(`${dateString}T00:00:00Z`);
  const day = date.getUTCDay();
  const diff = (day + 6) % 7;
  date.setUTCDate(date.getUTCDate() - diff);
  return date.toISOString().slice(0, 10);
}

function aggregateSales(rows) {
  const grouped = new Map();
  for (const row of rows) {
    const groupKey = key(row);
    const current = grouped.get(groupKey) || {
      site_id: row.site_id,
      week_start: row.week_start,
      revenue_gbp: 0,
      food_revenue_gbp: 0,
      drink_revenue_gbp: 0,
      service_charge_gbp: 0,
      covers: 0,
      zeroSalesDays: 0,
      daysReported: 0
    };
    const revenue = num(row.revenue_gbp);
    current.revenue_gbp += revenue;
    current.food_revenue_gbp += num(row.food_revenue_gbp);
    current.drink_revenue_gbp += num(row.drink_revenue_gbp);
    current.service_charge_gbp += num(row.service_charge_gbp);
    current.covers += num(row.covers);
    current.daysReported += 1;
    if (revenue === 0) current.zeroSalesDays += 1;
    grouped.set(groupKey, current);
  }
  return [...grouped.values()].map(row => ({
    ...row,
    missingSalesDays: Math.max(0, 7 - row.daysReported)
  }));
}

function metricsFor(records) {
  const grossRevenue = num(records.sales?.revenue_gbp);
  const serviceCharge = num(records.sales?.service_charge_gbp);
  const foodRevenue = num(records.sales?.food_revenue_gbp) / (1 + VAT_RATE);
  const drinkRevenue = num(records.sales?.drink_revenue_gbp) / (1 + VAT_RATE);
  const revenue = (grossRevenue - serviceCharge) / (1 + VAT_RATE);
  const covers = num(records.sales?.covers);
  const zeroSalesDays = num(records.sales?.zeroSalesDays);
  const missingSalesDays = num(records.sales?.missingSalesDays);
  const purchases = num(records.purchases?.purchases_gbp);
  const hours = num(records.rota?.staff_hours);
  const bookings = num(records.bookings?.bookings);
  const noShows = num(records.bookings?.no_shows);
  const reviewScore = num(records.reviews?.avg_score);
  const reviewCount = num(records.reviews?.reviews_count);
  const hourlyStaffCost = hours * ASSUMED_HOURLY_COST_GBP;
  const managerCost = ASSUMED_MANAGER_COST_PER_SITE_WEEK_GBP;
  const staffCost = hourlyStaffCost + managerCost;

  return {
    revenue,
    grossRevenue,
    serviceCharge,
    foodRevenue,
    drinkRevenue,
    covers,
    zeroSalesDays,
    missingSalesDays,
    tillGapDays: zeroSalesDays + missingSalesDays,
    purchases,
    hours,
    hourlyStaffCost,
    managerCost,
    staffCost,
    bookings,
    noShows,
    reviewScore,
    reviewCount,
    avgSpend: covers ? revenue / covers : 0,
    foodCostPct: foodRevenue ? (purchases / foodRevenue) * 100 : 0,
    staffCostPct: revenue ? (staffCost / revenue) * 100 : 0,
    noShowPct: bookings ? (noShows / bookings) * 100 : 0
  };
}

function combineMetrics(siteMetrics) {
  const sumFields = ['revenue', 'grossRevenue', 'serviceCharge', 'foodRevenue', 'drinkRevenue', 'covers', 'zeroSalesDays', 'missingSalesDays', 'tillGapDays', 'purchases', 'hours', 'hourlyStaffCost', 'managerCost', 'staffCost', 'bookings', 'noShows', 'reviewCount'];
  const totals = siteMetrics.reduce((acc, metrics) => {
    for (const field of sumFields) acc[field] += metrics[field];
    acc.reviewScoreTotal += metrics.reviewScore * metrics.reviewCount;
    return acc;
  }, Object.fromEntries([...sumFields, 'reviewScoreTotal'].map(field => [field, 0])));

  return {
    ...totals,
    reviewScore: totals.reviewCount ? totals.reviewScoreTotal / totals.reviewCount : 0,
    avgSpend: totals.covers ? totals.revenue / totals.covers : 0,
    foodCostPct: totals.foodRevenue ? (totals.purchases / totals.foodRevenue) * 100 : 0,
    staffCostPct: totals.revenue ? (totals.staffCost / totals.revenue) * 100 : 0,
    noShowPct: totals.bookings ? (totals.noShows / totals.bookings) * 100 : 0
  };
}

function deltasFor(current, previous) {
  return {
    revenuePct: pctChange(current.revenue, previous.revenue),
    coversPct: pctChange(current.covers, previous.covers),
    foodCostPp: current.foodCostPct - previous.foodCostPct,
    staffCostPp: current.staffCostPct - previous.staffCostPct,
    noShowPp: current.noShowPct - previous.noShowPct,
    reviewScore: current.reviewScore - previous.reviewScore,
    zeroSalesDays: current.zeroSalesDays - previous.zeroSalesDays
  };
}

function buildWarnings(siteName, current, deltas) {
  const warnings = [];
  const add = (level, metric, message, action) => warnings.push({ level, metric, message, action });

  if (deltas.revenuePct <= -8) {
    add('high', 'Sales', `Sales down ${Math.abs(deltas.revenuePct).toFixed(1)}% week on week`, 'Check local trading, weather impact and whether promotions or staffing affected conversion.');
  }
  if (current.foodCostPct > 28) {
    add('high', 'Food cost', `Food purchases at ${oneDecimal(current.foodCostPct)}% of net food sales against a 28% target`, 'Review supplier pricing, waste, portion control and any one-off stock build.');
  }
  if (current.staffCostPct > 32) {
    add('high', 'Staff cost', `Staff cost at ${oneDecimal(current.staffCostPct)}% of net sales, above the 32% alert line`, 'Check rota coverage against actual sales and look for overstaffed shifts.');
  } else if (current.staffCostPct >= 30) {
    add('medium', 'Staff cost', `Staff cost at ${oneDecimal(current.staffCostPct)}% of net sales, above the 30% target`, 'Watch this next week and compare the rota with expected covers.');
  }
  if (current.tillGapDays > 0) {
    const dayWord = count => `${count} day${count === 1 ? '' : 's'}`;
    const parts = [];
    if (current.zeroSalesDays > 0) parts.push(`${dayWord(current.zeroSalesDays)} with zero sales`);
    if (current.missingSalesDays > 0) parts.push(`${dayWord(current.missingSalesDays)} missing from the till export`);
    add('high', 'Till data', parts.join(' and '), 'Check whether the restaurant was closed or whether the till export failed for that day.');
  }
  if (current.reviewScore < 4.3) {
    add('high', 'Reviews', `Review score ${oneDecimal(current.reviewScore)} is below the 4.3 alert line`, 'Read the newest reviews and separate service issues from food or wait-time issues.');
  }
  if (current.noShowPct >= 6 || deltas.noShowPp >= 2) {
    add('medium', 'Bookings', `No-show rate at ${oneDecimal(current.noShowPct)}% (${signedPp(deltas.noShowPp)})`, 'Review confirmation reminders and consider deposits for peak slots.');
  }

  return warnings.map(warning => ({ ...warning, message: `${siteName}: ${warning.message}` }));
}

function normalizeRows(rows, sourceName, mapping, dataIssues) {
  const aliasField = {
    sales: 'till_id',
    rota: 'rota_id',
    purchases: 'purchase_id',
    bookings: 'booking_id',
    reviews: 'review_id'
  }[sourceName];
  const aliases = new Map(mapping.map(row => [row[aliasField], row.site_id]));

  return rows.map(row => {
    const alias = row[aliasField];
    const siteId = aliases.get(alias);
    if (!siteId) dataIssues.push(`Unmapped ${sourceName} identifier: ${alias}`);
    return {
      ...row,
      site_id: siteId || `UNMAPPED-${alias}`,
      week_start: row.week_start || weekStart(row.date)
    };
  });
}

export function calculateReport(data, generatedAt = new Date()) {
  const dataIssues = [];
  const normalized = {
    sales: aggregateSales(normalizeRows(data.sales, 'sales', data.mapping, dataIssues)),
    rota: normalizeRows(data.rota, 'rota', data.mapping, dataIssues),
    purchases: normalizeRows(data.purchases, 'purchases', data.mapping, dataIssues),
    bookings: normalizeRows(data.bookings, 'bookings', data.mapping, dataIssues),
    reviews: normalizeRows(data.reviews, 'reviews', data.mapping, dataIssues)
  };
  const weeks = [...new Set(normalized.sales.map(row => row.week_start))].sort();
  if (weeks.length < 2) throw new Error('At least two weeks of sales data are required');

  const previousWeek = weeks[weeks.length - 2];
  const currentWeek = weeks[weeks.length - 1];
  const indexes = {
    sales: indexRows(normalized.sales),
    rota: indexRows(normalized.rota),
    purchases: indexRows(normalized.purchases),
    bookings: indexRows(normalized.bookings),
    reviews: indexRows(normalized.reviews)
  };

  const recordsFor = (siteId, week) => Object.fromEntries(Object.entries(indexes).map(([name, index]) => {
    const row = index.get(`${siteId}|${week}`);
    if (!row) dataIssues.push(`${siteId} is missing ${name} for ${week}`);
    return [name, row];
  }));

  const sites = data.mapping.map(site => {
    const currentRecords = recordsFor(site.site_id, currentWeek);
    const previousRecords = recordsFor(site.site_id, previousWeek);
    const current = metricsFor(currentRecords);
    const previous = metricsFor(previousRecords);
    const deltas = deltasFor(current, previous);
    const warnings = buildWarnings(site.site_name, current, deltas);
    return { ...site, current, previous, deltas, warnings };
  }).sort((a, b) => b.warnings.length - a.warnings.length || b.deltas.foodCostPp - a.deltas.foodCostPp);

  const totals = {
    current: combineMetrics(sites.map(site => site.current)),
    previous: combineMetrics(sites.map(site => site.previous))
  };
  totals.deltas = deltasFor(totals.current, totals.previous);

  const warnings = sites.flatMap(site => site.warnings);
  return {
    client: 'Saltmarrow Kitchens',
    currentWeek,
    previousWeek,
    generatedAt: generatedAt.toISOString(),
    assumedHourlyCostGbp: ASSUMED_HOURLY_COST_GBP,
    assumedManagerCostPerSiteWeekGbp: ASSUMED_MANAGER_COST_PER_SITE_WEEK_GBP,
    vatRate: VAT_RATE,
    sites,
    totals,
    warnings,
    highPriorityCount: warnings.filter(warning => warning.level === 'high').length,
    dataIssues: [...new Set(dataIssues)]
  };
}

function deltaClass(value, invert = false) {
  const good = invert ? value <= 0 : value >= 0;
  return good ? 'good' : 'bad';
}

function renderWarning(warning) {
  return `<li class="warning ${warning.level}"><strong>${escapeHtml(warning.metric)}</strong><span>${escapeHtml(warning.message)}</span><em>${escapeHtml(warning.action)}</em></li>`;
}

function buildMartaSummary(report) {
  const total = report.totals.current;
  const deltas = report.totals.deltas;
  const highWarnings = report.warnings.filter(warning => warning.level === 'high').slice(0, 4);
  const lines = [
    `Saltmarrow trading report — week beginning ${report.currentWeek}`,
    `Net sales ${money(total.revenue)} (${signedPct(deltas.revenuePct)} WoW). Staff cost ${oneDecimal(total.staffCostPct)}% of net sales. Food cost ${oneDecimal(total.foodCostPct)}% of net food sales.`,
    `${report.highPriorityCount} high-priority issue${report.highPriorityCount === 1 ? '' : 's'} this week.`
  ];
  if (highWarnings.length) {
    lines.push('Main flags:');
    for (const warning of highWarnings) lines.push(`- ${warning.message}`);
  } else {
    lines.push('No high-priority flags this week.');
  }
  return lines.join('\n');
}

function renderSiteSummary(site) {
  const warnings = site.warnings.length
    ? `<ul class="warnings">${site.warnings.map(renderWarning).join('')}</ul>`
    : '<p class="ok-block">On track against the agreed alert lines.</p>';
  return `<section class="site-page">
    <p class="eyebrow">One-page site summary</p>
    <h2>${escapeHtml(site.site_name)} <span class="city">${escapeHtml(site.city)}</span></h2>
    <div class="site-grid">
      <div><span>Net sales</span><strong>${money(site.current.revenue)}</strong><small class="${deltaClass(site.deltas.revenuePct)}">${signedPct(site.deltas.revenuePct)} WoW</small></div>
      <div><span>Staff cost</span><strong>${oneDecimal(site.current.staffCostPct)}%</strong><small class="${deltaClass(site.deltas.staffCostPp, true)}">${signedPp(site.deltas.staffCostPp)} WoW</small></div>
      <div><span>Food cost</span><strong>${oneDecimal(site.current.foodCostPct)}%</strong><small class="${deltaClass(site.deltas.foodCostPp, true)}">${signedPp(site.deltas.foodCostPp)} WoW</small></div>
      <div><span>Reviews</span><strong>${site.current.reviewScore.toFixed(1)}</strong><small class="${deltaClass(site.deltas.reviewScore)}">${site.current.reviewCount} reviews</small></div>
    </div>
    ${warnings}
  </section>`;
}

export function renderHtml(report) {
  const total = report.totals.current;
  const deltas = report.totals.deltas;
  const priorityWarnings = report.warnings.slice(0, 8);
  const dataIssuesHtml = report.dataIssues.length ? `<section>
    <h2>Data issues</h2>
    <ul class="warnings">${report.dataIssues.map(issue => `<li class="warning"><strong>Input</strong><span>${escapeHtml(issue)}</span><em>The report is still generated, but this source needs checking before managers rely on it.</em></li>`).join('')}</ul>
  </section>` : '';
  const rows = report.sites.map(site => `<tr>
    <td><strong>${escapeHtml(site.site_name)}</strong><span>${escapeHtml(site.city)}</span></td>
    <td>${money(site.current.revenue)}<small class="${deltaClass(site.deltas.revenuePct)}">${signedPct(site.deltas.revenuePct)}</small></td>
    <td>${oneDecimal(site.current.foodCostPct)}%<small class="${deltaClass(site.deltas.foodCostPp, true)}">${signedPp(site.deltas.foodCostPp)}</small></td>
    <td>${oneDecimal(site.current.staffCostPct)}%<small class="${deltaClass(site.deltas.staffCostPp, true)}">${signedPp(site.deltas.staffCostPp)}</small></td>
    <td>${site.current.tillGapDays}<small class="${site.current.tillGapDays === 0 ? 'good' : 'bad'}">${site.current.tillGapDays === 0 ? 'none' : 'check'}</small></td>
    <td>${oneDecimal(site.current.noShowPct)}%<small class="${deltaClass(site.deltas.noShowPp, true)}">${signedPp(site.deltas.noShowPp)}</small></td>
    <td>${site.current.reviewScore.toFixed(1)}<small class="${deltaClass(site.deltas.reviewScore)}">${site.deltas.reviewScore >= 0 ? '+' : ''}${site.deltas.reviewScore.toFixed(1)}</small></td>
    <td>${site.warnings.length ? `<span class="flag">${site.warnings.length} focus point${site.warnings.length === 1 ? '' : 's'}</span>` : '<span class="ok">On track</span>'}</td>
  </tr>`).join('');
  const siteSummaries = report.sites.map(renderSiteSummary).join('');
  const martaSummary = buildMartaSummary(report);

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Saltmarrow Kitchens — Weekly Trading Report</title>
<style>
  :root { color-scheme: light; --ink:#17211b; --muted:#68746d; --line:#dce4de; --green:#147a4d; --red:#b42318; --amber:#9a6700; --paper:#f7f8f4; --card:#ffffff; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: var(--paper); color: var(--ink); }
  main { max-width: 1180px; margin: 0 auto; padding: 36px 28px 56px; }
  header { display:flex; justify-content:space-between; gap:24px; align-items:flex-end; border-bottom:1px solid var(--line); padding-bottom:22px; margin-bottom:24px; }
  .eyebrow { margin:0 0 8px; color:var(--green); font-weight:700; letter-spacing:.12em; text-transform:uppercase; font-size:12px; }
  h1 { margin:0; font-size:36px; line-height:1.05; }
  h2 { margin:0 0 14px; font-size:20px; }
  .week { text-align:right; color:var(--muted); font-size:14px; }
  .grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:14px; margin-bottom:28px; }
  .card, section { background:var(--card); border:1px solid var(--line); border-radius:18px; box-shadow:0 8px 24px rgba(23,33,27,.05); }
  .card { padding:18px; }
  .card span { display:block; color:var(--muted); font-size:13px; margin-bottom:8px; }
  .card strong { font-size:25px; }
  .card small { display:block; margin-top:6px; font-weight:700; }
  section { padding:20px; margin-bottom:20px; }
  ul.warnings { list-style:none; margin:0; padding:0; display:grid; gap:10px; }
  li.warning { display:grid; grid-template-columns:110px 1fr; gap:6px 14px; padding:13px 14px; border-radius:14px; background:#f8faf8; border-left:5px solid var(--amber); }
  li.warning.high { border-left-color:var(--red); }
  li.warning strong { text-transform:uppercase; font-size:12px; letter-spacing:.06em; }
  li.warning span { font-weight:650; }
  li.warning em { grid-column:2; color:var(--muted); font-style:normal; font-size:14px; }
  table { width:100%; border-collapse:collapse; font-size:14px; }
  th { text-align:left; color:var(--muted); font-size:12px; text-transform:uppercase; letter-spacing:.06em; padding:10px 8px; border-bottom:1px solid var(--line); }
  td { padding:13px 8px; border-bottom:1px solid var(--line); vertical-align:top; }
  td span, td small { display:block; margin-top:3px; }
  td span { color:var(--muted); font-size:12px; }
  td small { font-weight:750; font-size:12px; }
  .good { color:var(--green); } .bad { color:var(--red); }
  .flag { display:inline-block; color:#8a4b00; background:#fff4d6; border-radius:999px; padding:4px 8px; font-weight:700; }
  .ok { display:inline-block; color:var(--green); background:#e5f5ec; border-radius:999px; padding:4px 8px; font-weight:700; }
  .note { color:var(--muted); font-size:13px; line-height:1.55; }
  .whatsapp { white-space:pre-wrap; margin:0; padding:14px; border-radius:14px; background:#eef7f0; border:1px solid #cde5d4; font:inherit; line-height:1.45; }
  .site-page { page-break-before:always; }
  .site-page .city { color:var(--muted); font-size:15px; font-weight:500; }
  .site-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:10px; margin-bottom:16px; }
  .site-grid div { border:1px solid var(--line); border-radius:14px; padding:12px; background:#fbfdfb; }
  .site-grid span, .site-grid small { display:block; }
  .site-grid span { color:var(--muted); font-size:12px; margin-bottom:5px; }
  .site-grid strong { font-size:20px; }
  .site-grid small { margin-top:4px; font-weight:700; font-size:12px; }
  .ok-block { display:inline-block; margin:0; color:var(--green); background:#e5f5ec; border-radius:999px; padding:7px 10px; font-weight:700; }
  @media (max-width: 850px) { .grid { grid-template-columns:repeat(2,minmax(0,1fr)); } .site-grid { grid-template-columns:repeat(2,minmax(0,1fr)); } header { display:block; } .week { text-align:left; margin-top:8px; } table { display:block; overflow-x:auto; } }
  @media print { body { background:#fff; } main { max-width:none; padding:0; } section, .card { box-shadow:none; } .site-page { page-break-before:always; } }
</style>
</head>
<body>
<main>
  <header>
    <div>
      <p class="eyebrow">Weekly trading report</p>
      <h1>Saltmarrow Kitchens</h1>
    </div>
    <div class="week">Week beginning <strong>${report.currentWeek}</strong><br>Compared with ${report.previousWeek}</div>
  </header>

  <div class="grid">
    <div class="card"><span>Net sales</span><strong>${money(total.revenue)}</strong><small class="${deltaClass(deltas.revenuePct)}">${signedPct(deltas.revenuePct)} week on week</small></div>
    <div class="card"><span>Staff cost / net sales</span><strong>${oneDecimal(total.staffCostPct)}%</strong><small class="${deltaClass(total.staffCostPct - 30, true)}">target under 30%</small></div>
    <div class="card"><span>Food cost / food sales</span><strong>${oneDecimal(total.foodCostPct)}%</strong><small class="${deltaClass(total.foodCostPct - 28, true)}">target under 28%</small></div>
    <div class="card"><span>Review score</span><strong>${total.reviewScore.toFixed(1)} / 5</strong><small class="${deltaClass(deltas.reviewScore)}">${deltas.reviewScore >= 0 ? '+' : ''}${deltas.reviewScore.toFixed(1)} week on week</small></div>
  </div>

  <section>
    <h2>What needs attention</h2>
    <ul class="warnings">${priorityWarnings.map(renderWarning).join('')}</ul>
  </section>

  <section>
    <h2>Marta WhatsApp summary preview</h2>
    <pre class="whatsapp">${escapeHtml(martaSummary)}</pre>
    <p class="note">In production the workflow would send this short summary to Marta and email the full report before 8am on Monday.</p>
  </section>

  <section>
    <h2>Site performance</h2>
    <table>
      <thead><tr><th>Site</th><th>Net sales</th><th>Food cost</th><th>Staff cost</th><th>Till gaps</th><th>No-shows</th><th>Reviews</th><th>Status</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </section>

  ${siteSummaries}

  ${dataIssuesHtml}

  <section>
    <h2>Automation notes</h2>
    <p class="note">This report is generated from daily till sales, rota hours, food purchases, bookings and review scores. A mapping table joins the different restaurant identifiers used by each system. Net sales are calculated from gross till sales by removing the service charge and then VAT at ${(report.vatRate * 100).toFixed(0)}%. Staff cost uses £${report.assumedHourlyCostGbp.toFixed(2)} per hour plus an assumed salaried-manager allocation of £${report.assumedManagerCostPerSiteWeekGbp.toLocaleString('en-GB')} per site per week. Food purchases are compared with net food sales because that is how the client measures food cost. Days with zero sales or days missing from the till export are flagged because they may indicate a closure or till fault.</p>
  </section>
</main>
</body>
</html>`;
}
