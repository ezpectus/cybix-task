import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

const csvs = {
  mapping: read('data/site_mapping.csv'),
  sales: read('data/till_sales.csv'),
  rota: read('data/rota_hours.csv'),
  purchases: read('data/food_purchases.csv'),
  bookings: read('data/bookings.csv'),
  reviews: read('data/review_scores.csv')
};

const csvLiterals = Object.entries(csvs)
  .map(([name, text]) => `  ${name}: ${JSON.stringify(text)}`)
  .join(',\n');

const loadCode = `const csvs = {
${csvLiterals}
};

return [{ json: { csvs, sourceNames: Object.keys(csvs) } }];`;

const validateCode = `const input = $input.first().json;
const csvs = input.csvs;

function parseCsv(text) {
  const parts = text.trim().split(/\\r?\\n/);
  const headers = parts.shift().split(',');
  return parts.filter(Boolean).map(line => {
    const values = line.split(',');
    return Object.fromEntries(headers.map((header, index) => [header, values[index]]));
  });
}

const required = ['mapping', 'sales', 'rota', 'purchases', 'bookings', 'reviews'];
const data = {};
const dataIssues = [];
const sourceRowCounts = {};

for (const name of required) {
  if (!csvs[name]) {
    dataIssues.push('Missing source: ' + name);
    data[name] = [];
    continue;
  }
  data[name] = parseCsv(csvs[name]);
  sourceRowCounts[name] = data[name].length;
  if (data[name].length === 0) dataIssues.push('Empty source: ' + name);
}

function weekStart(dateString) {
  const date = new Date(dateString + 'T00:00:00Z');
  const day = date.getUTCDay();
  const diff = (day + 6) % 7;
  date.setUTCDate(date.getUTCDate() - diff);
  return date.toISOString().slice(0, 10);
}

const weeks = [...new Set(data.sales.map(row => row.week_start || (row.date ? weekStart(row.date) : null)).filter(Boolean))].sort();
if (weeks.length < 2) dataIssues.push('At least two weekly snapshots are required');

return [{
  json: {
    data,
    dataIssues,
    sourceRowCounts,
    previousWeek: weeks[weeks.length - 2],
    currentWeek: weeks[weeks.length - 1]
  }
}];`;

const reportLogic = read('src/report.js')
  .replaceAll('export function parseCsv', 'function parseCsv')
  .replaceAll('export function calculateReport', 'function calculateReport')
  .replaceAll('export function renderHtml', 'function renderHtml');

const buildCode = `const input = $input.first().json;

${reportLogic}

const report = calculateReport(input.data);
report.dataIssues = [...new Set([...input.dataIssues, ...report.dataIssues])];
const html = renderHtml(report);

return [{
  json: {
    html,
    report,
    summary: {
      currentWeek: report.currentWeek,
      previousWeek: report.previousWeek,
      warnings: report.warnings.length,
      highPriorityCount: report.highPriorityCount,
      dataIssues: report.dataIssues
    }
  }
}];`;

for (const [name, code] of Object.entries({ loadCode, validateCode, buildCode })) {
  new Function(code);
  console.log(`Compiled ${name}`);
}

const workflow = {
  name: 'Saltmarrow weekly trading report',
  nodes: [
    {
      parameters: {
        httpMethod: 'GET',
        path: 'saltmarrow-weekly-report',
        responseMode: 'responseNode',
        options: {}
      },
      id: '2f44d8f8-58e7-4c91-a968-326a2b8a9a01',
      name: 'Webhook',
      type: 'n8n-nodes-base.webhook',
      typeVersion: 2,
      position: [-620, 300],
      webhookId: '3a61e936-00cf-43f0-9149-32b01f2f1ac1'
    },
    {
      parameters: { jsCode: loadCode },
      id: 'ea2965ba-5d2c-4554-90a3-a17b6af03202',
      name: 'Load sample exports',
      type: 'n8n-nodes-base.code',
      typeVersion: 2,
      position: [-380, 300]
    },
    {
      parameters: { jsCode: validateCode },
      id: '9e9a9d3c-14cf-4c61-9b7e-bb48bcbb9403',
      name: 'Validate source data',
      type: 'n8n-nodes-base.code',
      typeVersion: 2,
      position: [-140, 300]
    },
    {
      parameters: { jsCode: buildCode },
      id: 'a433fb63-d3f0-4b26-9db5-d4b68c1a1204',
      name: 'Build weekly report',
      type: 'n8n-nodes-base.code',
      typeVersion: 2,
      position: [100, 300]
    },
    {
      parameters: {
        respondWith: 'text',
        responseBody: '={{ $json.html }}',
        options: {}
      },
      id: '30169835-d86b-4b4b-8ca9-6ec2344d9b05',
      name: 'Respond with HTML report',
      type: 'n8n-nodes-base.respondToWebhook',
      typeVersion: 1.5,
      position: [360, 300]
    }
  ],
  connections: {
    Webhook: {
      main: [[{ node: 'Load sample exports', type: 'main', index: 0 }]]
    },
    'Load sample exports': {
      main: [[{ node: 'Validate source data', type: 'main', index: 0 }]]
    },
    'Validate source data': {
      main: [[{ node: 'Build weekly report', type: 'main', index: 0 }]]
    },
    'Build weekly report': {
      main: [[{ node: 'Respond with HTML report', type: 'main', index: 0 }]]
    }
  },
  settings: { executionOrder: 'v1' },
  staticData: null,
  pinData: {}
};

const outPath = path.join(root, 'workflow', 'saltmarrow-weekly-report.json');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(workflow, null, 2));
console.log(`Wrote ${path.relative(root, outPath)}`);
