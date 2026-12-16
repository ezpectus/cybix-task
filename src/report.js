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

function metricsFor(records) {
  const revenue = num(records.sales?.revenue_gbp);
  const covers = num(records.sales?.covers);
  const purchases = num(records.purchases?.purchases_gbp);
  const hours = num(records.rota?.staff_hours);
  const bookings = num(records.bookings?.bookings);
  const noShows = num(records.bookings?.no_shows);
  const reviewScore = num(records.reviews?.avg_score);
  const reviewCount = num(records.reviews?.reviews_count);

  return {
    revenue,
    covers,
    purchases,
    hours,
    bookings,
    noShows,
    reviewScore,
    reviewCount,
    avgSpend: covers ? revenue / covers : 0,
    foodCostPct: revenue ? (purchases / revenue) * 100 : 0,
    hoursPerCover: covers ? hours / covers : 0,
    noShowPct: bookings ? (noShows / bookings) * 100 : 0
  };
}

function combineMetrics(siteMetrics) {
  const totals = siteMetrics.reduce((acc, metrics) => {
    for (const field of ['revenue', 'covers', 'purchases', 'hours', 'bookings', 'noShows', 'reviewCount']) {
      acc[field] += metrics[field];
    }
    acc.reviewScoreTotal += metrics.reviewScore * metrics.reviewCount;
    return acc;
  }, { revenue: 0, covers: 0, purchases: 0, hours: 0, bookings: 0, noShows: 0, reviewCount: 0, reviewScoreTotal: 0 });

  return {
    revenue: totals.revenue,
    covers: totals.covers,
    purchases: totals.purchases,
    hours: totals.hours,
    bookings: totals.bookings,
    noShows: totals.noShows,
    reviewCount: totals.reviewCount,
    reviewScore: totals.reviewCount ? totals.reviewScoreTotal / totals.reviewCount : 0,
    avgSpend: totals.covers ? totals.revenue / totals.covers : 0,
    foodCostPct: totals.revenue ? (totals.purchases / totals.revenue) * 100 : 0,
    hoursPerCover: totals.covers ? totals.hours / totals.covers : 0,
    noShowPct: totals.bookings ? (totals.noShows / totals.bookings) * 100 : 0
  };
}

function deltasFor(current, previous) {
  return {
    revenuePct: pctChange(current.revenue, previous.revenue),
    coversPct: pctChange(current.covers, previous.covers),
    foodCostPp: current.foodCostPct - previous.foodCostPct,
    hoursPerCoverPct: pctChange(current.hoursPerCover, previous.hoursPerCover),
    noShowPp: current.noShowPct - previous.noShowPct,
    reviewScore: current.reviewScore - previous.reviewScore
  };
}

function buildWarnings(siteName, current, deltas) {
  const warnings = [];
  const add = (level, metric, message, action) => warnings.push({ level, metric, message, action });

  if (deltas.revenuePct <= -5) {
    add('high', 'Sales', `Sales down ${Math.abs(deltas.revenuePct).toFixed(1)}% week on week`, 'Check local trading, weather impact and whether promotions or staffing affected conversion.');
  }
  if (current.foodCostPct >= 33 || deltas.foodCostPp >= 1.5) {
    add('high', 'Food cost', `Food purchases at ${oneDecimal(current.foodCostPct)}% of sales (${signedPp(deltas.foodCostPp)})`, 'Review supplier pricing, waste, portion control and any one-off stock build.');
  }
  if (deltas.hoursPerCoverPct >= 8) {
    add('medium', 'Labour', `Labour hours per cover up ${oneDecimal(deltas.hoursPerCoverPct)}%`, 'Check rota efficiency against actual covers, especially quieter shifts.');
  }
  if (current.noShowPct >= 6 || deltas.noShowPp >= 2) {
    add('medium', 'Bookings', `No-show rate at ${oneDecimal(current.noShowPct)}% (${signedPp(deltas.noShowPp)})`, 'Review confirmation reminders and consider deposits for peak slots.');
  }
  if (current.reviewScore < 4.2 || deltas.reviewScore <= -0.2) {
    add('high', 'Reviews', `Review score ${oneDecimal(current.reviewScore)} (${deltas.reviewScore >= 0 ? '+' : ''}${deltas.reviewScore.toFixed(1)})`, 'Read the newest reviews and separate service issues from food or wait-time issues.');
  }

  return warnings.map(warning => ({ ...warning, message: `${siteName}: ${warning.message}` }));
}

export function calculateReport(data, generatedAt = new Date()) {
  const weeks = [...new Set(data.sales.map(row => row.week_start))].sort();
  if (weeks.length < 2) throw new Error('At least two weeks of sales data are required');

  const previousWeek = weeks[weeks.length - 2];
  const currentWeek = weeks[weeks.length - 1];
  const indexes = {
    sales: indexRows(data.sales),
    rota: indexRows(data.rota),
    purchases: indexRows(data.purchases),
    bookings: indexRows(data.bookings),
    reviews: indexRows(data.reviews)
  };
  const dataIssues = [];

  const recordsFor = (siteId, week) => Object.fromEntries(Object.entries(indexes).map(([name, index]) => {
    const row = index.get(`${siteId}|${week}`);
    if (!row) dataIssues.push(`${siteId} is missing ${name} for ${week}`);
    return [name, row];
  }));

  const sites = data.sites.map(site => {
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
    <td>${site.current.hoursPerCover.toFixed(2)}<small class="${deltaClass(site.deltas.hoursPerCoverPct, true)}">${signedPct(site.deltas.hoursPerCoverPct)}</small></td>
    <td>${oneDecimal(site.current.noShowPct)}%<small class="${deltaClass(site.deltas.noShowPp, true)}">${signedPp(site.deltas.noShowPp)}</small></td>
    <td>${site.current.reviewScore.toFixed(1)}<small class="${deltaClass(site.deltas.reviewScore)}">${site.deltas.reviewScore >= 0 ? '+' : ''}${site.deltas.reviewScore.toFixed(1)}</small></td>
    <td>${site.warnings.length ? `<span class="flag">${site.warnings.length} focus point${site.warnings.length === 1 ? '' : 's'}</span>` : '<span class="ok">On track</span>'}</td>
  </tr>`).join('');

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
  @media (max-width: 850px) { .grid { grid-template-columns:repeat(2,minmax(0,1fr)); } header { display:block; } .week { text-align:left; margin-top:8px; } table { display:block; overflow-x:auto; } }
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
    <div class="card"><span>Total sales</span><strong>${money(total.revenue)}</strong><small class="${deltaClass(deltas.revenuePct)}">${signedPct(deltas.revenuePct)} week on week</small></div>
    <div class="card"><span>Covers</span><strong>${total.covers.toLocaleString('en-GB')}</strong><small class="${deltaClass(deltas.coversPct)}">${signedPct(deltas.coversPct)} week on week</small></div>
    <div class="card"><span>Food purchases</span><strong>${oneDecimal(total.foodCostPct)}%</strong><small class="${deltaClass(deltas.foodCostPp, true)}">${signedPp(deltas.foodCostPp)} of sales</small></div>
    <div class="card"><span>Review score</span><strong>${total.reviewScore.toFixed(1)} / 5</strong><small class="${deltaClass(deltas.reviewScore)}">${deltas.reviewScore >= 0 ? '+' : ''}${deltas.reviewScore.toFixed(1)} week on week</small></div>
  </div>

  <section>
    <h2>What needs attention</h2>
    <ul class="warnings">${priorityWarnings.map(renderWarning).join('')}</ul>
  </section>

  <section>
    <h2>Site performance</h2>
    <table>
      <thead><tr><th>Site</th><th>Sales</th><th>Food cost</th><th>Hours / cover</th><th>No-shows</th><th>Reviews</th><th>Status</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </section>

  ${dataIssuesHtml}

  <section>
    <h2>Automation notes</h2>
    <p class="note">This report is generated from weekly exports for sales, rota hours, food purchases, bookings and review scores. In production the same automation would pull those exports directly from the till, rota, purchasing, reservation and review systems. Food purchases are used as a proxy for food cost because stock-count data is not available in the brief.</p>
  </section>
</main>
</body>
</html>`;
}
