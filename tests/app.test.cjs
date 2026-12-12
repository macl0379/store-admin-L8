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
  for (const [k, fn] of Object.entries(app.computed)) Object.defineProperty(vm,k,{get:fn.bind(vm)});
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
  assert.match(vm.analyticsError, /503/);
});

const first = {
  id:'a', customerId:'guest-1', status:'fulfilled',
  createdAt:'2026-12-10T10:00:00Z', processingAt:'2026-12-10T10:05:00Z',
  fulfilledAt:'2026-12-10T10:30:00Z', subtotalCents:130000,
  items:[{productId:1,name:'Laptop',quantity:2,lineTotalCents:100000},{productId:2,name:'Headphones',quantity:3,lineTotalCents:30000}]
};
const second = {
  id:'b',customerId:'guest-1',status:'fulfilled',createdAt:'2026-12-11T10:00:00Z',
  fulfilledAt:'2026-12-11T10:10:00Z',subtotalCents:60000,
  items:[{productId:1,name:'Laptop',quantity:2,lineTotalCents:60000}]
};
const cancelled = {id:'c',customerId:'guest-2',status:'cancelled',createdAt:'2026-12-11T11:00:00Z',
  cancelledAt:'2026-12-11T11:01:00Z',subtotalCents:999999,items:[{productId:3,name:'Phone',quantity:20,lineTotalCents:999999}]};

test('ranks popular products by fulfilled units and excludes cancelled/pending', () => {
  const vm = component();
  const result = vm.summarizeOrders([first,second,cancelled,{...cancelled,id:'d',status:'pending'}],new Date('2026-12-11T12:00:00Z'));
  assert.deepEqual(result.products.map(p=>[p.name,p.units,p.revenueCents]),[['Laptop',4,160000],['Headphones',3,30000]]);
  assert.equal(result.averageOrderValue,95000);
  assert.equal(result.highValueCount,1);
  assert.equal(result.fulfilmentRate,.5);
  assert.equal(result.cancellationRate,.25);
  assert.equal(result.uniqueGuests,2);
  assert.equal(result.averageFulfilmentMinutes,20);
});

test('daily activity groups orders by UTC creation and fulfilment time',()=>{
  const vm=component();
  const result=vm.summarizeOrders([first,second,cancelled],new Date('2026-12-11T12:00:00Z'));
  assert.deepEqual(result.days.slice(-2),[
    {date:'2026-12-10',created:1,fulfilled:1},
    {date:'2026-12-11',created:2,fulfilled:1}
  ]);
  assert.equal(result.activity[0].type,'cancelled');
  assert.equal(result.activity[0].id,'c');
});

test('empty orders return unknown averages rather than invented values',()=>{
  const vm=component();
  const result=vm.summarizeOrders([]);
  assert.equal(result.totalOrders,0);
  assert.equal(result.averageOrderValue,null);
  assert.equal(result.averageFulfilmentMinutes,null);
  assert.equal(result.fulfilmentRate,null);
  assert.deepEqual(result.products,[]);
});

test('duplicate persisted records and invalid timestamps do not inflate metrics',()=>{
  const vm=component();
  const result=vm.summarizeOrders([first,first,{...second,fulfilledAt:'invalid'}]);
  assert.equal(result.totalOrders,2);
  assert.equal(result.timedOrders,1);
  assert.equal(result.averageFulfilmentMinutes,30);
  assert.equal(result.products[0].units,4);
});

test('managed Azure metrics remain separate from sample order metrics',async()=>{
  const vm=component(async url=>{
    if(url==='/api/orders') return reply([first]);
    if(url==='/api/categories') return reply([{id:1,name:'Computers'},{id:9,name:'Audio'}]);
    if(url==='/api/analytics/revenue') return reply({totalRevenueCents:190000,categories:[
      {category_id:9,revenueCents:30000,unitsSold:3},{category_id:1,revenueCents:160000,unitsSold:4}]});
    throw new Error('Unexpected request');
  });
  await vm.refreshDashboard();
  assert.equal(vm.managedUnits,7);
  assert.equal(vm.managedLeader.category_id,1);
  assert.equal(vm.metrics.totalOrders,1);
  assert.equal(vm.metrics.averageOrderValue,130000);
  assert.equal(vm.analytics.totalRevenueCents,190000);
});

test('unavailable analytics does not prevent operational metrics',async()=>{
  const vm=component(async url=>url==='/api/orders'?reply([first]):url==='/api/categories'?reply([]):reply({},503));
  await vm.refreshDashboard();
  assert.equal(vm.ordersLoaded,true);
  assert.equal(vm.metrics.totalOrders,1);
  assert.equal(vm.analytics,null);
  assert.match(vm.analyticsError,/503/);
});

test('order filters can find product names and statuses',()=>{
  const vm=component();
  vm.orders=[first,second,cancelled];
  vm.statusFilter='fulfilled';vm.search='headphones';
  assert.deepEqual(vm.filteredOrders.map(o=>o.id),['a']);
});
