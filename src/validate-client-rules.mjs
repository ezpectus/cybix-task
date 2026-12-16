import fs from 'node:fs';
import path from 'node:path';
import { parseCsv, calculateReport, renderHtml } from './report.js';

const root = process.cwd();
const readCsv = name => parseCsv(fs.readFileSync(path.join(root, 'data', name), 'utf8'));
const almostEqual = (a, b, tolerance = 0.01) => Math.abs(a - b) <= tolerance;

const data = {
  mapping: readCsv('site_mapping.csv'),
  sales: readCsv('till_sales.csv'),
  rota: readCsv('rota_hours.csv'),
  purchases: readCsv('food_purchases.csv'),
  bookings: readCsv('bookings.csv'),
  reviews: readCsv('review_scores.csv')
};

const report = calculateReport(data);
const html = renderHtml(report);
const failures = [];
const check = (condition, message) => {
  if (!condition) failures.push(message);
};

check(data.mapping.length === 6, 'expected six mapped restaurants');
check(data.mapping.map(row => row.till_id).join(',') === '101,102,103,104,105,106', 'till IDs should be 101 to 106');
check(new Date(`${report.currentWeek}T00:00:00Z`).getUTCDay() === 1, 'current week should start on Monday');
check((new Date(report.currentWeek) - new Date(report.previousWeek)) / 86400000 === 7, 'week-on-week comparison should be seven days apart');
check(report.dataIssues.length === 0, `baseline sample data should not have data issues: ${report.dataIssues.join('; ')}`);

for (const site of report.sites) {
  const expectedNetSales = (site.current.grossRevenue - site.current.serviceCharge) / 1.2;
  check(almostEqual(site.current.revenue, expectedNetSales, 0.02), `${site.site_name}: net sales should remove service charge and VAT`);
  check(site.current.foodRevenue < site.current.revenue, `${site.site_name}: food revenue should be a subset of net sales`);
  check(almostEqual(site.current.foodCostPct, (site.current.purchases / site.current.foodRevenue) * 100, 0.02), `${site.site_name}: food cost should use net food sales`);
}

check(report.sites.some(site => site.deltas.revenuePct < -8 && site.warnings.some(warning => warning.metric === 'Sales')), 'expected a sales warning when sales fall more than 8%');
check(report.warnings.some(warning => warning.metric === 'Staff cost' && warning.message.includes('32%')), 'expected a staff-cost warning above 32%');
check(report.warnings.some(warning => warning.metric === 'Reviews' && warning.message.includes('4.3')), 'expected a review warning below 4.3');
check(report.warnings.some(warning => warning.metric === 'Till data' && warning.message.includes('zero sales')), 'expected a zero-sales till warning');
check(report.warnings.every(warning => warning.action && warning.action.length > 20), 'every warning should include a useful action');

const missingDayData = {
  ...data,
  sales: data.sales.filter(row => !(row.till_id === '105' && row.date === '2026-12-08'))
};
const missingDayReport = calculateReport(missingDayData);
const widcombe = missingDayReport.sites.find(site => site.site_id === 'BAT-WID');
check(widcombe.current.missingSalesDays === 1, 'expected one missing till day to be counted');
check(widcombe.warnings.some(warning => warning.message.includes('missing from the till export')), 'expected a missing till day warning');

check(html.includes('name="viewport"'), 'HTML should be mobile friendly');
check((html.match(/One-page site summary/g) || []).length === 6, 'expected six one-page site summary sections');
check(html.includes('Marta WhatsApp summary preview'), 'expected Marta WhatsApp summary preview');
check(!/employee|hourly pay per person|individual pay/i.test(html), 'HTML should not expose individual pay or employee breakdowns');

if (failures.length) {
  console.error('Client-rule validation failed:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(`Client-rule validation passed for week ${report.currentWeek}`);
console.log(`${report.sites.length} sites, ${report.warnings.length} focus points, ${report.highPriorityCount} high priority`);
