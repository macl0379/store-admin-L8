const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function component(fetch) {
  const source = fs.readFileSync(path.join(__dirname, '../src/App.vue'), 'utf8')
    .match(/<script\b[^>]*>([\s\S]*?)<\/script>/)[1];
  const app = new Function('fetch', source.replace(/export\s+default/, 'return'))(fetch);
  const vm = app.data();
  for (const [k, fn] of Object.entries(app.methods)) vm[k] = fn.bind(vm);
  return vm;
}
const reply = (body, code=200) => ({
  ok:code>=200 && code<300, status:code, json:async () => body
});
const order = {id:'demo-order', status:'pending', version:1, subtotalCents:89999};

test('loads orders from makeline proxy', async () => {
  const vm = component(async url => {
    assert.equal(url, '/api/orders');
    return reply([order]);
  });
  await vm.loadOrders();
  assert.deepEqual(vm.orders, [order]);
  assert.equal(vm.error, '');
});

test('status update sends current version and refreshes orders', async () => {
  const calls = [];
  const updated = {...order, status:'processing', version:2};
  const vm = component(async (url, opts) => {
    calls.push({url, opts});
    return opts ? reply(updated) : reply([updated]);
  });
  await vm.change(order, 'processing');
  assert.equal(calls[0].url, '/api/orders/demo-order/status');
  assert.equal(calls[0].opts.method, 'PATCH');
  assert.deepEqual(JSON.parse(calls[0].opts.body), {status:'processing', version:1});
  assert.equal(calls[1].url, '/api/orders');
  assert.equal(vm.orders[0].status, 'processing');
  assert.equal(vm.busy, false);
});

test('version conflict displays warning and clears busy state', async () => {
  const vm = component(async () => reply({error:'Conflict'}, 409));
  await vm.change(order, 'processing');
  assert.match(vm.error, /409/);
  assert.equal(vm.busy, false);
});

test('dashboard loads analytics and maps integer category IDs', async () => {
  const result = {totalRevenueCents:89999,
    categories:[{category_id:1, revenueCents:89999, unitsSold:1}]};
  const vm = component(async url => {
    if (url === '/api/analytics/revenue') return reply(result);
    if (url === '/api/categories') return reply([{id:1, name:'Computers'}]);
    throw Error('Unexpected request');
  });
  await vm.loadAnalytics();
  assert.deepEqual(vm.analytics, result);
  assert.equal(vm.names[1], 'Computers');
  assert.equal(vm.error, '');
});

test('analytics failure is reported', async () => {
  const vm = component(async url => url === '/api/categories' ? reply([]) : reply({}, 503));
  await vm.loadAnalytics();
  assert.match(vm.error, /503/);
});
