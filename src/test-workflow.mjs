import fs from 'node:fs';
import path from 'node:path';
import { parseCsv, calculateReport } from './report.js';

const workflow = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'workflow', 'saltmarrow-weekly-report.json'), 'utf8'));
const order = ['Load sample exports', 'Validate source data', 'Build weekly report'];
let items = [{ json: { test: true } }];

for (const name of order) {
  const node = workflow.nodes.find(candidate => candidate.name === name);
  if (!node) throw new Error(`Missing workflow node: ${name}`);
  const input = {
    first: () => items[0],
    all: () => items
  };
  items = new Function('$input', node.parameters.jsCode)(input);
}

const result = items[0].json;
if (!result.html.includes('Saltmarrow Kitchens')) throw new Error('HTML report title missing');
if (result.report.sites.length !== 6) throw new Error('Expected six sites');
if (result.summary.warnings < 1) throw new Error('Expected warnings to be calculated');

const readCsv = name => parseCsv(fs.readFileSync(path.join(process.cwd(), 'data', name), 'utf8'));
const localData = {
  mapping: readCsv('site_mapping.csv'),
  sales: readCsv('till_sales.csv'),
  rota: readCsv('rota_hours.csv'),
  purchases: readCsv('food_purchases.csv'),
  bookings: readCsv('bookings.csv'),
  reviews: readCsv('review_scores.csv')
};
localData.sales = localData.sales.filter(row => !(row.till_id === '105' && row.date === '2026-12-08'));
const missingDayReport = calculateReport(localData);
const widcombe = missingDayReport.sites.find(site => site.site_id === 'BAT-WID');
if (widcombe.current.missingSalesDays !== 1) throw new Error('Expected one missing till day to be detected');
if (!widcombe.warnings.some(warning => warning.message.includes('missing from the till export'))) throw new Error('Missing till day warning not generated');

fs.writeFileSync(path.join(process.cwd(), 'dist', 'n8n-simulated-report.html'), result.html);
console.log(`Workflow simulation passed for week ${result.summary.currentWeek}`);
console.log(`${result.summary.warnings} focus points, ${result.summary.highPriorityCount} high priority`);
