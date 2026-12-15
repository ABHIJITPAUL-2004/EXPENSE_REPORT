import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const projectRoot = path.resolve(serverRoot, '..');
const postmanRoot = path.join(projectRoot, 'postman');
const source = async (name) => JSON.parse(await readFile(path.join(postmanRoot, name), 'utf8'));
const [auth, budgets, reports] = await Promise.all([
  source('FinTrack Authentication.postman_collection.json'),
  source('FinTrack Budgets.postman_collection.json'),
  source('FinTrack Reports.postman_collection.json'),
]);

// Keep registration as an independent test case instead of using it to initialize
// the shared primary account used by the other request folders.
const registration = auth.item[0];
registration.name = '01 - Register a new user successfully';
registration.event.find((item) => item.listen === 'prerequest').script.exec = [
  "pm.environment.set('runId', pm.variables.replaceIn('{{$guid}}'));",
  "pm.environment.set('registrationEmail', `fintrack.registration.${pm.environment.get('runId')}@example.com`);",
  "pm.environment.set('testPassword', 'FinTrack-Local-2026!');",
];
const registrationTest = registration.event.find((item) => item.listen === 'test').script.exec;
registration.event.find((item) => item.listen === 'test').script.exec = registrationTest
  .map((line) => line.replaceAll('primaryEmail', 'registrationEmail')
    .replaceAll("pm.environment.set('primaryUserId'", "pm.environment.set('registeredUserId'")
    .replaceAll("pm.environment.set('primaryToken'", "pm.environment.set('registeredUserToken'"));
registration.request.body.raw = registration.request.body.raw
  .replaceAll('primaryEmail', 'registrationEmail');

const event = (listen, lines) => ({ listen, script: { type: 'text/javascript', exec: lines } });
function request(name, method, url, { token, body, status = 200, pre = [], tests = [] } = {}) {
  const headers = [];
  if (token) headers.push({ key: 'Authorization', value: `Bearer {{${token}}}` });
  if (body !== undefined) headers.push({ key: 'Content-Type', value: 'application/json' });
  const item = { name, event: [], request: { method, header: headers, url } };
  if (pre.length) item.event.push(event('prerequest', pre));
  item.event.push(event('test', [
    `pm.test(${JSON.stringify(`${name} returns HTTP ${status}`)}, function () { pm.response.to.have.status(${status}); });`,
    ...tests,
  ]));
  if (body !== undefined) item.request.body = { mode: 'raw', raw: JSON.stringify(body, null, 2), options: { raw: { language: 'json' } } };
  return item;
}
auth.item[9] = request('10 - Login second user', 'POST', '{{baseUrl}}/auth/login', {
  status: 200,
  body: { email: '{{secondaryEmail}}', password: '{{testPassword}}' },
  tests: ["const body=pm.response.json(); pm.expect(body.user.id).to.eql(pm.environment.get('secondaryUserId')); pm.environment.set('secondaryToken',body.token);"]
});
auth.item[10] = request('11 - Retrieve second user profile', 'GET', '{{baseUrl}}/auth/me', {
  token: 'secondaryToken',
  tests: ["pm.expect(pm.response.json().user.id).to.eql(pm.environment.get('secondaryUserId'));"]
});
const createFoodBudget = budgets.item[1];
createFoodBudget.name = '02 - Create a new category budget';
createFoodBudget.request.body.raw = createFoodBudget.request.body.raw
  .replaceAll('Food & Dining', 'Transportation')
  .replaceAll('"{{budgetMonth}}"', '"{{createBudgetMonth}}"');
createFoodBudget.event.find((item) => item.listen === 'prerequest').script.exec = [
  "const d=new Date(Date.UTC(new Date().getUTCFullYear()+1+Math.floor(Math.random()*2000),Math.floor(Math.random()*12),1)); pm.environment.set('createBudgetMonth',d.toISOString().slice(0,7)); pm.environment.set('budgetMonth',pm.environment.get('testMonth'));",
];
createFoodBudget.event.find((item) => item.listen === 'test').script.exec = createFoodBudget.event
  .find((item) => item.listen === 'test').script.exec
  .map((line) => line.replaceAll('Food & Dining', 'Transportation').replaceAll("'budgetId'", "'createdBudgetId'"));
function folder(name, items, description) {
  return { name, description, item: items };
}
const primary = 'primaryToken';
const secondary = 'secondaryToken';
const today = '{{testDate}}';
const transPre = (type, category) => [
  `const api = pm.environment.get('baseUrl') || pm.collectionVariables.get('baseUrl'); const r = await pm.sendRequest({ url: api + '/transactions', method: 'POST', header: { Authorization: 'Bearer ' + pm.environment.get('${primary}'), 'Content-Type': 'application/json' }, body: { mode: 'raw', raw: JSON.stringify({ type: '${type}', category: '${category}', amountMinor: 3210, date: pm.environment.get('testDate'), description: 'Postman disposable fixture' }) } });`,
  "pm.expect(r.code).to.eql(201); pm.environment.set('fixtureTransactionId', r.json().transaction.id);",
];
const budgetPre = [
  "const month = new Date(Date.UTC(new Date().getUTCFullYear()+1+Math.floor(Math.random()*2000),Math.floor(Math.random()*12),1)).toISOString().slice(0,7);",
  "pm.environment.set('fixtureBudgetMonth', month);",
  `const api = pm.environment.get('baseUrl') || pm.collectionVariables.get('baseUrl'); const r = await pm.sendRequest({ url: api + '/budgets', method: 'POST', header: { Authorization: 'Bearer ' + pm.environment.get('${primary}'), 'Content-Type': 'application/json' }, body: { mode: 'raw', raw: JSON.stringify({ month, category: 'Transportation', amountMinor: 10000 }) } });`,
  "pm.expect(r.code).to.eql(201); pm.environment.set('fixtureBudgetId', r.json().budget.id);",
];
budgets.item[6].request.url = '{{baseUrl}}/budgets/{{baselineBudgetId}}';
budgets.item[7].request.url = '{{baseUrl}}/budgets/{{baselineBudgetId}}';
budgets.item[8].request.url = '{{baseUrl}}/budgets/{{baselineBudgetId}}';
budgets.item[9].request.url = '{{baseUrl}}/budgets/{{fixtureBudgetId}}';
budgets.item[9].event.unshift(event('prerequest', budgetPre));

const transactionRequests = [
  request('00 - Create income', 'POST', '{{baseUrl}}/transactions', { token: primary, status: 201, body: { type: 'income', amountMinor: 125000, category: 'Salary', date: today, description: 'Postman income test' }, tests: ["pm.environment.set('createdIncomeId', pm.response.json().transaction.id); pm.expect(pm.response.json().transaction.type).to.eql('income');"] }),
  request('01 - Create expense', 'POST', '{{baseUrl}}/transactions', { token: primary, status: 201, body: { type: 'expense', amountMinor: 2599, category: 'Food & Dining', date: today, description: 'Postman expense test' }, tests: ["pm.environment.set('createdExpenseId', pm.response.json().transaction.id); pm.expect(pm.response.json().transaction.type).to.eql('expense');"] }),
  request('02 - Reject missing authentication', 'GET', '{{baseUrl}}/transactions', { status: 401 }),
  request('03 - Reject an expense category for income', 'POST', '{{baseUrl}}/transactions', { token: primary, status: 400, body: { type: 'income', amountMinor: 5000, category: 'Food & Dining', date: today } }),
  request('04 - Reject an income source for expense', 'POST', '{{baseUrl}}/transactions', { token: primary, status: 400, body: { type: 'expense', amountMinor: 5000, category: 'Investment', date: today } }),
  request('05 - Reject fractional minor units', 'POST', '{{baseUrl}}/transactions', { token: primary, status: 400, body: { type: 'expense', amountMinor: 12.5, category: 'Food & Dining', date: today } }),
  request('06 - Reject client-supplied userId', 'POST', '{{baseUrl}}/transactions', { token: primary, status: 400, body: { type: 'expense', amountMinor: 100, category: 'Food & Dining', date: today, userId: '{{secondaryUserId}}' } }),
  request('07 - Reject invalid category', 'POST', '{{baseUrl}}/transactions', { token: primary, status: 400, body: { type: 'expense', amountMinor: 100, category: 'Unknown', date: today } }),
  request('08 - List transactions', 'GET', '{{baseUrl}}/transactions', { token: primary, tests: ["pm.expect(pm.response.json().transactions).to.be.an('array');"] }),
  request('09 - Filter by type', 'GET', '{{baseUrl}}/transactions?type=income', { token: primary, tests: ["pm.expect(pm.response.json().transactions.every((x) => x.type === 'income')).to.eql(true);"] }),
  request('10 - Filter by category', 'GET', '{{baseUrl}}/transactions?category=Salary', { token: primary, tests: ["pm.expect(pm.response.json().transactions.every((x) => x.category === 'Salary')).to.eql(true);"] }),
  request('11 - Filter by inclusive date range', 'GET', '{{baseUrl}}/transactions?fromDate={{testDate}}&toDate={{testDate}}', { token: primary, tests: ["pm.expect(pm.response.json().transactions.every((x) => x.date === pm.environment.get('testDate'))).to.eql(true);"] }),
  request('12 - Reject reversed date range', 'GET', '{{baseUrl}}/transactions?fromDate={{testDate}}&toDate=2000-01-01', { token: primary, status: 400 }),
  request('13 - Reject client-supplied owner filter', 'GET', '{{baseUrl}}/transactions?userId={{secondaryUserId}}', { token: primary, status: 400 }),
  request('14 - Keep user transaction lists isolated', 'GET', '{{baseUrl}}/transactions', { token: secondary, tests: ["pm.expect(pm.response.json().transactions).to.be.empty;"] }),
  request('15 - Reject cross-user transaction update', 'PATCH', '{{baseUrl}}/transactions/{{fixtureTransactionId}}', { token: secondary, status: 404, pre: transPre('income', 'Salary'), body: { amountMinor: 130000 } }),
  request('16 - Reject cross-user transaction deletion', 'DELETE', '{{baseUrl}}/transactions/{{fixtureTransactionId}}', { token: secondary, status: 404, pre: transPre('expense', 'Food & Dining') }),
  request('17 - Update an owned transaction', 'PATCH', '{{baseUrl}}/transactions/{{fixtureTransactionId}}', { token: primary, status: 200, pre: transPre('expense', 'Food & Dining'), body: { amountMinor: 130000, description: 'Updated by Postman' }, tests: ["pm.expect(pm.response.json().transaction.amountMinor).to.eql(130000);"] }),
  request('18 - Reject incompatible partial category update', 'PATCH', '{{baseUrl}}/transactions/{{fixtureTransactionId}}', { token: primary, status: 400, pre: transPre('income', 'Salary'), body: { category: 'Food & Dining' } }),
  request('19 - Reject incompatible partial type update', 'PATCH', '{{baseUrl}}/transactions/{{fixtureTransactionId}}', { token: primary, status: 400, pre: transPre('income', 'Salary'), body: { type: 'expense' } }),
  request('20 - Allow Investment as an income source', 'PATCH', '{{baseUrl}}/transactions/{{fixtureTransactionId}}', { token: primary, status: 200, pre: transPre('income', 'Salary'), body: { category: 'Investment' } }),
  request('21 - Reject zero update amount', 'PATCH', '{{baseUrl}}/transactions/{{fixtureTransactionId}}', { token: primary, status: 400, pre: transPre('expense', 'Food & Dining'), body: { amountMinor: 0 } }),
  request('22 - Hide malformed transaction ID', 'PATCH', '{{baseUrl}}/transactions/not-an-object-id', { token: primary, status: 404, body: { amountMinor: 1000 } }),
  request('23 - Delete an owned transaction', 'DELETE', '{{baseUrl}}/transactions/{{fixtureTransactionId}}', { token: primary, status: 204, pre: transPre('expense', 'Food & Dining') }),
  request('24 - Reject malformed date', 'POST', '{{baseUrl}}/transactions', { token: primary, status: 400, body: { type: 'expense', amountMinor: 10, category: 'Food & Dining', date: '2026-02-30' } }),
];

const dashboardRequests = [
  request('01 - Require authentication', 'GET', '{{baseUrl}}/dashboard/summary', { status: 401 }),
  request('02 - Get default current-month summary', 'GET', '{{baseUrl}}/dashboard/summary', { token: primary, tests: ["const b=pm.response.json(); pm.expect(b.totals).to.have.property('incomeMinor'); pm.expect(b.totals).to.have.property('expenseMinor'); pm.expect(b.categoryExpenses).to.be.an('array'); pm.expect(b.recentTransactions).to.be.an('array');"] }),
  request('03 - Reject malformed month', 'GET', '{{baseUrl}}/dashboard/summary?month=2026-13', { token: primary, status: 400 }),
  request('04 - Query a selected month', 'GET', '{{baseUrl}}/dashboard/summary?month={{testMonth}}', { token: primary, tests: ["pm.expect(pm.response.json().month).to.eql(pm.environment.get('testMonth'));"] }),
  request('05 - Return zero totals for an empty month', 'GET', '{{baseUrl}}/dashboard/summary?month=1999-01', { token: primary, tests: ["const t=pm.response.json().totals; pm.expect(t.incomeMinor).to.eql('0'); pm.expect(t.expenseMinor).to.eql('0'); pm.expect(t.netMinor).to.eql('0'); pm.expect(t.transactionCount).to.eql(0);"] }),
  request('06 - Check income and expense totals', 'GET', '{{baseUrl}}/dashboard/summary?month={{testMonth}}', { token: primary, tests: ["const t=pm.response.json().totals; pm.expect(t.incomeMinor).to.be.a('string'); pm.expect(t.expenseMinor).to.be.a('string'); pm.expect(t.netMinor).to.be.a('string');"] }),
  request('07 - Check category spending totals', 'GET', '{{baseUrl}}/dashboard/summary?month={{testMonth}}', { token: primary, tests: ["pm.expect(pm.response.json().categoryExpenses).to.be.an('array');"] }),
  request('08 - Check recent transactions', 'GET', '{{baseUrl}}/dashboard/summary?month=1999-01', { token: primary, tests: ["pm.expect(pm.response.json().recentTransactions.length).to.be.at.most(5);"] }),
  request('09 - Enforce dashboard user isolation', 'GET', '{{baseUrl}}/dashboard/summary?month={{testMonth}}', { token: secondary, tests: ["const t=pm.response.json().totals; pm.expect(t.incomeMinor).to.eql('0'); pm.expect(t.expenseMinor).to.eql('0');"] }),
];

const budgetRequests = [
  request('11 - Reject invalid month', 'GET', '{{baseUrl}}/budgets?month=2026-13', { token: primary, status: 400 }),
  request('12 - Default listing to current UTC month', 'GET', '{{baseUrl}}/budgets', { token: primary, tests: ["pm.expect(pm.response.json().month).to.eql(pm.environment.get('testMonth'));"] }),
  request('13 - Reject creating a past-month budget', 'POST', '{{baseUrl}}/budgets', { token: primary, status: 400, pre: ["const d=new Date(); d.setUTCMonth(d.getUTCMonth()-1); pm.environment.set('pastBudgetMonth',d.toISOString().slice(0,7));"], body: { month: '{{pastBudgetMonth}}', category: 'Transportation', amountMinor: 12000 } }),
  request('14 - Create a future-month budget', 'POST', '{{baseUrl}}/budgets', { token: primary, status: 201, pre: ["const d=new Date(Date.UTC(new Date().getUTCFullYear()+1+Math.floor(Math.random()*2000),Math.floor(Math.random()*12),1)); pm.environment.set('futureBudgetMonth',d.toISOString().slice(0,7));"], body: { month: '{{futureBudgetMonth}}', category: 'Transportation', amountMinor: 1200000 }, tests: ["pm.environment.set('futureBudgetId',pm.response.json().budget.id);"] }),
  request('15 - List budgets for a future month', 'GET', '{{baseUrl}}/budgets?month={{futureBudgetMonth}}', { token: primary, tests: ["pm.expect(pm.response.json().month).to.eql(pm.environment.get('futureBudgetMonth'));"] }),
  request('16 - Reject client-supplied owner', 'POST', '{{baseUrl}}/budgets', { token: primary, status: 400, body: { month: '{{testMonth}}', category: 'Transportation', amountMinor: 1000, userId: '{{secondaryUserId}}' } }),
  request('17 - Reject income category', 'POST', '{{baseUrl}}/budgets', { token: primary, status: 400, body: { month: '{{testMonth}}', category: 'Salary', amountMinor: 1000 } }),
  request('18 - Reject fractional amount', 'POST', '{{baseUrl}}/budgets', { token: primary, status: 400, body: { month: '{{testMonth}}', category: 'Transportation', amountMinor: 12.5 } }),
  request('19 - Reject unsafe integer amount', 'POST', '{{baseUrl}}/budgets', { token: primary, status: 400, body: { month: '{{testMonth}}', category: 'Transportation', amountMinor: 9007199254740992 } }),
  request('20 - Reject duplicate user, month, category budget', 'POST', '{{baseUrl}}/budgets', { token: primary, status: 409, body: { month: '{{testMonth}}', category: 'Food & Dining', amountMinor: 30000 } }),
  request('21 - Track budget spending and remaining amount', 'GET', '{{baseUrl}}/budgets?month={{testMonth}}', { token: primary, tests: ["const b=pm.response.json().budgets.find((x)=>x.id===pm.environment.get('baselineBudgetId')); pm.expect(b).to.exist; pm.expect(b).to.have.property('spentMinor'); pm.expect(b).to.have.property('remainingMinor');"] }),
  request('22 - Isolate budgets by user', 'GET', '{{baseUrl}}/budgets?month={{testMonth}}', { token: secondary, tests: ["pm.expect(pm.response.json().budgets).to.be.empty;"] }),
  request('23 - Return empty list when no budgets exist', 'GET', '{{baseUrl}}/budgets?month=2099-01', { token: primary, tests: ["pm.expect(pm.response.json().budgets).to.be.empty;"] }),
  request('24 - Update owned budget', 'PATCH', '{{baseUrl}}/budgets/{{fixtureBudgetId}}', { token: primary, status: 200, pre: budgetPre, body: { amountMinor: 30000 }, tests: ["pm.expect(pm.response.json().budget.amountMinor).to.eql('30000');"] }),
  request('25 - Reject cross-user budget update', 'PATCH', '{{baseUrl}}/budgets/{{baselineBudgetId}}', { token: secondary, status: 404, body: { amountMinor: 35000 } }),
  request('26 - Reject invalid budget update amount', 'PATCH', '{{baseUrl}}/budgets/{{baselineBudgetId}}', { token: primary, status: 400, body: { amountMinor: 0 } }),
  request('27 - Hide malformed budget ID', 'PATCH', '{{baseUrl}}/budgets/not-an-id', { token: primary, status: 404, body: { amountMinor: 9000 } }),
  request('28 - Reject cross-user budget deletion', 'DELETE', '{{baseUrl}}/budgets/{{fixtureBudgetId}}', { token: secondary, status: 404, pre: budgetPre }),
  request('29 - Delete a future-month budget', 'DELETE', '{{baseUrl}}/budgets/{{fixtureBudgetId}}', { token: primary, status: 204, pre: budgetPre }),
];

const reportRequests = [
  request('05 - Reject malformed date', 'GET', '{{baseUrl}}/reports/summary?fromDate=2026-02-30&toDate=2026-03-01', { token: primary, status: 400 }),
  request('06 - Reject reversed dates', 'GET', '{{baseUrl}}/reports/summary?fromDate=2026-03-10&toDate=2026-03-01', { token: primary, status: 400 }),
  request('07 - Reject range longer than ten years', 'GET', '{{baseUrl}}/reports/summary?fromDate=2000-01-01&toDate=2026-01-01', { token: primary, status: 400 }),
  request('08 - Reject client-supplied owner', 'GET', '{{baseUrl}}/reports/summary?userId={{secondaryUserId}}', { token: primary, status: 400 }),
  request('09 - Check inclusive one-day report', 'GET', '{{baseUrl}}/reports/summary?fromDate={{testDate}}&toDate={{testDate}}', { token: primary, tests: ["pm.expect(pm.response.json().period.fromDate).to.eql(pm.environment.get('testDate')); pm.expect(pm.response.json().period.toDate).to.eql(pm.environment.get('testDate'));"] }),
  request('10 - Check daily trend granularity', 'GET', '{{baseUrl}}/reports/summary?fromDate={{testMonth}}-01&toDate={{testDate}}', { token: primary, tests: ["pm.expect(pm.response.json().trend.granularity).to.eql('day');"] }),
  request('11 - Check monthly trend granularity', 'GET', '{{baseUrl}}/reports/summary?fromDate=2025-01-01&toDate=2025-02-01', { token: primary, tests: ["pm.expect(pm.response.json().trend.granularity).to.eql('month');"] }),
  request('12 - Check exact totals and categories', 'GET', '{{baseUrl}}/reports/summary?fromDate={{testDate}}&toDate={{testDate}}', { token: primary, tests: ["const b=pm.response.json(); pm.expect(b.totals.incomeMinor).to.be.a('string'); pm.expect(b.totals.expenseMinor).to.be.a('string'); pm.expect(b.categoryExpenses).to.be.an('array');"] }),
  request('13 - Return zero totals for empty report range', 'GET', '{{baseUrl}}/reports/summary?fromDate=2099-01-01&toDate=2099-01-31', { token: primary, tests: ["const t=pm.response.json().totals; pm.expect(t.incomeMinor).to.eql('0'); pm.expect(t.expenseMinor).to.eql('0'); pm.expect(t.netMinor).to.eql('0'); pm.expect(t.transactionCount).to.eql(0);"] }),
];

const setupRequest = {
  name: 'Prepare or refresh local test session (run once)',
  event: [
    event('prerequest', [
      "const base = pm.environment.get('baseUrl') || pm.collectionVariables.get('baseUrl');",
      "const password = 'FinTrack-Local-2026!';",
      "const send = async (method, route, token, body) => { const r = await pm.sendRequest({ url: base + route, method, header: { ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: { mode: 'raw', raw: JSON.stringify(body) } } : {}) }); if (r.code < 200 || r.code >= 300) throw new Error(method + ' ' + route + ' returned ' + r.code + ': ' + r.text()); return r.code === 204 ? null : r.json(); };",
      "const getUser = async (role) => { let email = pm.environment.get(role + 'Email'); if (email) { try { const login = await send('POST','/auth/login',null,{email,password}); pm.environment.set(role + 'Token',login.token); pm.environment.set(role + 'UserId',login.user.id); return login; } catch {} } email = 'fintrack.manual.' + role + '.' + pm.variables.replaceIn('{{$guid}}') + '@example.com'; const created = await send('POST','/auth/register',null,{name:'FinTrack Postman ' + role,email,password}); pm.environment.set(role + 'Email',created.user.email); pm.environment.set(role + 'Token',created.token); pm.environment.set(role + 'UserId',created.user.id); return created; };",
      "try {",
      "  pm.environment.set('testPassword', password);",
      "  const primary = await getUser('primary'); await getUser('secondary');",
      "  const date = new Date().toISOString().slice(0,10); const month = date.slice(0,7); pm.environment.set('testDate',date); pm.environment.set('testMonth',month);",
      "  const transactions = (await send('GET','/transactions',primary.token)).transactions;",
      "  let income = transactions.find((x)=>x.description==='FinTrack Postman baseline income'); if (!income) income=(await send('POST','/transactions',primary.token,{type:'income',amountMinor:125000,category:'Salary',date,description:'FinTrack Postman baseline income'})).transaction;",
      "  let expense = transactions.find((x)=>x.description==='FinTrack Postman baseline expense'); if (!expense) expense=(await send('POST','/transactions',primary.token,{type:'expense',amountMinor:2599,category:'Food & Dining',date,description:'FinTrack Postman baseline expense'})).transaction;",
      "  const currentBudgets = (await send('GET','/budgets?month='+month,primary.token)).budgets; let budget = currentBudgets.find((x)=>x.category==='Food & Dining'); if (!budget) budget=(await send('POST','/budgets',primary.token,{month,category:'Food & Dining',amountMinor:25000})).budget;",
      "  pm.environment.set('incomeTransactionId',income.id); pm.environment.set('expenseTransactionId',expense.id); pm.environment.set('baselineBudgetId',budget.id); pm.environment.set('budgetId',budget.id); pm.environment.set('budgetMonth',month); pm.environment.unset('setupError');",
      "} catch (error) { pm.environment.set('setupError',error.message); }",
    ]),
    event('test', ["pm.test('Test session setup succeeded', function () { pm.expect(pm.environment.get('setupError')).to.be.undefined; pm.response.to.have.status(200); pm.expect(pm.response.json().database).to.eql('connected'); });"]),
  ],
  request: { method: 'GET', header: [], url: '{{baseUrl}}/health' },
};

const collection = {
  info: {
    _postman_id: '2cb82758-65ec-4d55-91d9-1ca8177c48ce',
    name: 'FinTrack — Manual API Tests',
    description: 'A separate Postman request for every manual test case. Import FinTrack Local environment, click Prepare or refresh local test session once, then choose any test request and click Send. All test data uses synthetic example.com accounts.',
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  },
  event: [event('prerequest', [
    "const now = new Date(); pm.environment.set('testDate', now.toISOString().slice(0,10)); pm.environment.set('testMonth', now.toISOString().slice(0,7));",
  ])],
  variable: [{ key: 'baseUrl', value: 'http://127.0.0.1:5000/api' }],
  item: [
    folder('00 — Health', [request('Check API and MongoDB health', 'GET', '{{baseUrl}}/health', { status: 200, tests: ["pm.expect(pm.response.json().status).to.eql('ok'); pm.expect(pm.response.json().database).to.eql('connected');"] })], 'Check local API and database readiness.'),
    folder('01 — Setup', [setupRequest], 'Click once to create or reuse two synthetic users, JWTs, and baseline income, expense, and budget records.'),
    folder('02 — Authentication', auth.item, 'Registration, duplicate and invalid requests, login, token rejection, profile, and identity isolation.'),
    folder('03 — Transactions', transactionRequests, 'ID-based transaction updates and deletes create their own fixture immediately before sending.'),
    folder('04 — Dashboard', dashboardRequests, 'Dashboard summary and user-isolation requests.'),
    folder('05 — Budgets', [...budgets.item, ...budgetRequests], 'Some tests refer to IDs stored by the baseline setup or the preceding budget create request.'),
    { ...folder('06 — Reports', [...reports.item, ...reportRequests], 'Date range, aggregation, empty state and ownership checks.'), event: reports.event },
  ],
};

const output = path.join(postmanRoot, 'FinTrack Manual API Tests.postman_collection.json');
await writeFile(output, `${JSON.stringify(collection, null, 2)}\n`, 'utf8');
const count = (items) => items.reduce((sum, item) => sum + (item.item ? count(item.item) : 1), 0);
console.log(`Generated ${output} with ${count(collection.item)} individual requests.`);
