import fs from 'node:fs';
import path from 'node:path';
import { parseCsv, calculateReport, renderHtml } from './report.js';

const root = process.cwd();
const readCsv = name => parseCsv(fs.readFileSync(path.join(root, 'data', name), 'utf8'));

const data = {
  mapping: readCsv('site_mapping.csv'),
  sales: readCsv('till_sales.csv'),
  rota: readCsv('rota_hours.csv'),
  purchases: readCsv('food_purchases.csv'),
  bookings: readCsv('bookings.csv'),
  reviews: readCsv('review_scores.csv')
};

const report = calculateReport(data);
const outDir = path.join(root, 'dist');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'saltmarrow-weekly-report.html'), renderHtml(report));
fs.writeFileSync(path.join(outDir, 'saltmarrow-report-data.json'), JSON.stringify(report, null, 2));

console.log(`Built report for week ${report.currentWeek}`);
console.log(`${report.warnings.length} focus points, ${report.highPriorityCount} high priority`);
console.log('Output: dist/saltmarrow-weekly-report.html');
