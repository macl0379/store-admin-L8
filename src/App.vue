<template>
  <div class="shop">
    <a class="skip" href="#main-content" @click.prevent="focusMain">Skip to content</a>
    <div class="utility-bar"><div class="shell utility-content"><span>BEST BUY <span class="utility-divider">/</span> ELECTRONICS PROTOTYPE</span><span>Staff workspace · CAD</span></div></div>
    <header class="header">
      <div class="shell masthead">
        <button class="brand" @click="openView('orders')" aria-label="Best Buy staff home">
          <span class="wordmark">Best <span>Buy</span><i></i></span><span class="brand-caption">ELECTRONICS</span>
        </button>
        <div class="staff-heading"><strong>Store management</strong><small>Orders &amp; business insights</small></div>
        <div class="staff-badge"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></svg><span>Staff prototype</span></div>
      </div>
      <nav class="department-bar" aria-label="Staff navigation">
        <div class="shell departments">
          <button :class="{selected:view==='orders'}" :aria-current="view==='orders' ? 'page' : null" @click="openView('orders')">Order fulfilment</button>
          <button :class="{selected:view==='dashboard'}" :aria-current="view==='dashboard' ? 'page' : null" @click="openView('dashboard')">Manager dashboard</button>
          <span class="nav-caption">STORE OPERATIONS</span>
        </div>
      </nav>
    </header>
    <main id="main-content" ref="main" class="shell main" tabindex="-1">
      <div class="breadcrumb">Staff <span aria-hidden="true">/</span> {{ view==='orders' ? 'Order fulfilment' : 'Manager dashboard' }}</div>
      <div v-if="error" role="alert" class="notice notice-error">{{ error }}</div>
      <template v-if="view==='orders'">
        <section class="page-banner">
          <div><div class="eyebrow">STORE OPERATIONS</div><h1>Order fulfilment</h1><p>Review customer orders, process requests and track fulfilment.</p></div>
          <button class="button light" :disabled="ordersLoading || busy" @click="loadOrders">{{ ordersLoading ? 'Refreshing…' : 'Refresh orders' }}</button>
        </section>
        <div v-if="ordersLoaded" class="status-overview">
          <button v-for="s in statuses" :key="s" class="status-card" :class="{active:statusFilter===s}" :aria-pressed="statusFilter===s" @click="statusFilter = statusFilter===s ? 'all' : s"><span class="status-dot" :class="s"></span><span>{{ statusName(s) }}</span><strong>{{ metrics.statuses[s] }}</strong></button>
        </div>
        <section class="panel order-panel" aria-labelledby="orders-title">
          <div class="panel-heading"><div><div class="eyebrow dark">ORDER QUEUE</div><h2 id="orders-title">Recent orders</h2><p>Up to 200 most recent persisted orders</p></div><div class="controls"><label><span>Filter status</span><select v-model="statusFilter"><option value="all">All statuses</option><option v-for="s in statuses" :key="s" :value="s">{{ statusName(s) }}</option></select></label><label><span>Search orders</span><input v-model.trim="search" type="search" placeholder="Order ID or item"></label></div></div>
          <p v-if="ordersLoading && !ordersLoaded" class="empty" role="status">Loading orders…</p>
          <p v-else-if="!ordersLoaded" class="empty">Order data is unavailable.</p>
          <p v-else-if="!filteredOrders.length" class="empty">No matching orders.</p>
          <article v-for="o in filteredOrders" :key="o.id" class="order-card">
            <div class="order-top"><div><span class="eyebrow dark">ORDER REFERENCE</span><h3>{{ o.id }}</h3><p>{{ dateLabel(o.createdAt) }}</p></div><span class="status-pill" :class="o.status">{{ statusName(o.status) }}</span><strong class="order-price">{{ money(o.subtotalCents) }}</strong></div>
            <div class="order-lines">
              <div v-for="i in o.items" :key="i.lineItemId || i.productId" class="order-line"><span>{{ i.name }} <small>× {{ i.quantity }}</small></span><strong>{{ money(i.lineTotalCents) }}</strong></div>
            </div>
            <div class="order-bottom"><div class="order-times"><span v-if="o.processingAt">Processing: {{ dateLabel(o.processingAt) }}</span><span v-if="o.fulfilledAt">Fulfilled: {{ dateLabel(o.fulfilledAt) }}</span><span v-if="o.cancelledAt">Cancelled: {{ dateLabel(o.cancelledAt) }}</span></div><div class="actions">
              <button v-if="o.status==='pending'" class="button primary" :disabled="busy" @click="change(o,'processing')">Start processing</button>
              <button v-if="o.status==='processing'" class="button primary" :disabled="busy" @click="change(o,'fulfilled')">Fulfil order</button>
              <button v-if="['pending','processing'].includes(o.status)" class="button secondary" :disabled="busy" @click="change(o,'cancelled')">Cancel order</button>
            </div></div>
          </article>
        </section>
      </template>
      <template v-else>
        <section class="page-banner">
          <div><div class="eyebrow">BUSINESS INTELLIGENCE</div><h1>Manager dashboard</h1><p>Monitor sales performance, fulfilment and product demand.</p></div>
          <div class="banner-controls"><span v-if="lastRefreshed" class="refresh-time">Order data: {{ dateLabel(lastRefreshed) }}</span><button class="button light" :disabled="ordersLoading || analyticsLoading" @click="refreshDashboard">{{ ordersLoading || analyticsLoading ? 'Refreshing…' : 'Refresh dashboard' }}</button></div>
        </section>

        <section class="dashboard-section" aria-labelledby="managed-title">
          <div class="section-heading"><div><div class="eyebrow dark">MANAGED ANALYTICS</div><h2 id="managed-title">Revenue &amp; category performance</h2></div><span class="source-tag"><i></i> Azure Stream Analytics</span></div>
          <p class="section-note">Completed analytics windows in Blob storage. Fulfilled order items only; pending and cancelled orders are excluded. Results can lag behind order fulfilment.</p>
          <p v-if="analyticsError" class="notice notice-error" role="alert">{{ analyticsError }}</p>
          <p v-if="analyticsLoading && !analytics" class="empty">Loading analytics…</p>
          <p v-else-if="!analytics" class="empty">Managed analytics data is unavailable.</p>
          <template v-else>
            <div class="kpi-grid managed-grid">
              <article class="kpi"><span class="kpi-label">Total fulfilled revenue</span><strong>{{ money(analytics.totalRevenueCents) }}</strong><small>CAD · processed windows</small></article>
              <article class="kpi"><span class="kpi-label">Units fulfilled</span><strong>{{ managedUnits }}</strong><small>Across all categories</small></article>
              <article class="kpi"><span class="kpi-label">Highest-grossing category</span><strong class="kpi-name">{{ managedLeader ? categoryName(managedLeader.category_id) : '—' }}</strong><small>{{ managedLeader ? money(managedLeader.revenueCents) : 'No fulfilled items yet' }}</small></article>
            </div>
            <div class="panel chart-panel">
              <div class="panel-heading"><div><h3>Revenue by category</h3><p>Ranked by fulfilled revenue</p></div><span class="micro-label">CAD</span></div>
              <div v-if="!managedCategories.length" class="empty">No completed category results yet.</div>
              <div v-else class="bar-list">
                <div v-for="r in managedCategories" :key="r.category_id" class="bar-entry">
                  <div class="bar-label"><strong>{{ categoryName(r.category_id) }}</strong><span>{{ money(r.revenueCents) }} <small>· {{ r.unitsSold }} units</small></span></div>
                  <div class="bar-track" aria-hidden="true"><span :style="{width:percentWidth(r.revenueCents,managedMax)}"></span></div>
                </div>
              </div>
              <div class="table-scroll"><table><thead><tr><th scope="col">Category</th><th scope="col" class="numeric">Revenue (CAD)</th><th scope="col" class="numeric">Units fulfilled</th></tr></thead><tbody><tr v-for="r in managedCategories" :key="r.category_id"><td>{{ categoryName(r.category_id) }}</td><td class="numeric">{{ money(r.revenueCents) }}</td><td class="numeric">{{ r.unitsSold }}</td></tr></tbody></table></div>
            </div>
          </template>
        </section>

        <section class="dashboard-section" aria-labelledby="operations-title">
          <div class="section-heading"><div><div class="eyebrow dark">OPERATIONAL INSIGHTS</div><h2 id="operations-title">Order activity &amp; demand</h2></div><span class="source-tag"><i></i> Cosmos DB orders</span></div>
          <p class="section-note">Calculated from the {{ orders.length }} most recent persisted orders returned by Makeline (maximum 200). These metrics are not historical Azure Stream Analytics totals. All times below use UTC.</p>
          <p v-if="orders.length >= 200" class="notice notice-warning">Order list reached its 200-record limit. Operational metrics may omit older orders; use a full export for complete historical reporting.</p>
          <p v-if="ordersLoading && !ordersLoaded" class="empty">Loading order activity…</p>
          <p v-else-if="!ordersLoaded" class="empty">Order data is unavailable.</p>
          <template v-else>
            <div class="kpi-grid operations-grid">
              <article class="kpi"><span class="kpi-label">Total orders</span><strong>{{ metrics.totalOrders }}</strong><small>{{ metrics.statuses.pending + metrics.statuses.processing }} awaiting fulfilment</small></article>
              <article class="kpi"><span class="kpi-label">Fulfilled orders</span><strong>{{ metrics.statuses.fulfilled }}</strong><small>{{ formatRate(metrics.fulfilmentRate) }} of returned orders</small></article>
              <article class="kpi"><span class="kpi-label">Average order value</span><strong>{{ metrics.averageOrderValue === null ? '—' : money(metrics.averageOrderValue) }}</strong><small>Fulfilled orders only</small></article>
              <article class="kpi"><span class="kpi-label">Most popular item</span><strong class="kpi-name">{{ metrics.products.length ? metrics.products[0].name : '—' }}</strong><small>{{ metrics.products.length ? metrics.products[0].units + ' units fulfilled' : 'No fulfilled items yet' }}</small></article>
              <article class="kpi"><span class="kpi-label">Average fulfilment time</span><strong>{{ durationLabel(metrics.averageFulfilmentMinutes) }}</strong><small>Creation to fulfilment · {{ metrics.timedOrders }} measured</small></article>
              <article class="kpi"><span class="kpi-label">High-value orders</span><strong>{{ metrics.highValueCount }}</strong><small>Fulfilled · CAD $1,000 or more</small></article>
              <article class="kpi"><span class="kpi-label">Unique ordering guests</span><strong>{{ metrics.uniqueGuests }}</strong><small>Guest IDs across returned orders, not active visitors</small></article>
              <article class="kpi"><span class="kpi-label">Cancellation rate</span><strong>{{ formatRate(metrics.cancellationRate) }}</strong><small>{{ metrics.statuses.cancelled }} cancelled orders</small></article>
            </div>
            <div class="dashboard-grid">
              <section class="panel" aria-labelledby="status-title">
                <div class="panel-heading"><div><h3 id="status-title">Order status breakdown</h3><p>All returned orders</p></div></div>
                <div class="status-breakdown">
                  <div v-for="s in statuses" :key="s" class="bar-entry">
                    <div class="bar-label"><span><i class="status-dot" :class="s"></i> {{ statusName(s) }}</span><strong>{{ metrics.statuses[s] }}</strong></div><div class="bar-track" aria-hidden="true"><span :class="s" :style="{width:percentWidth(metrics.statuses[s],metrics.totalOrders)}"></span></div>
                  </div>
                </div>
              </section>
              <section class="panel" aria-labelledby="activity-title">
                <div class="panel-heading"><div><h3 id="activity-title">Order activity · 7 days</h3><p>Created and fulfilled by UTC calendar day</p></div></div>
                <div class="chart-legend"><span><i></i> Created</span><span><i></i> Fulfilled</span></div>
                <div class="chart-scroll"><div class="day-chart">
                  <div v-for="day in metrics.days" :key="day.date" class="day-column"><div class="day-bars"><div class="day-bar created" :style="{height:percentWidth(day.created,metrics.dailyMax)}" :title="day.created+' created'"><span>{{ day.created }}</span></div><div class="day-bar fulfilled" :style="{height:percentWidth(day.fulfilled,metrics.dailyMax)}" :title="day.fulfilled+' fulfilled'"><span>{{ day.fulfilled }}</span></div></div><span class="day-label">{{ day.date.slice(5) }}</span></div>
                </div></div>
                <div class="table-scroll"><table class="compact-table"><thead><tr><th scope="col">UTC date</th><th scope="col" class="numeric">Created</th><th scope="col" class="numeric">Fulfilled</th></tr></thead><tbody><tr v-for="day in metrics.days" :key="day.date"><td>{{ day.date }}</td><td class="numeric">{{ day.created }}</td><td class="numeric">{{ day.fulfilled }}</td></tr></tbody></table></div>
              </section>
              <section class="panel" aria-labelledby="products-title">
                <div class="panel-heading"><div><h3 id="products-title">Top 5 products</h3><p>Ranked by fulfilled units; ties by revenue, then product ID</p></div></div>
                <div v-if="!metrics.products.length" class="empty">No fulfilled products yet.</div>
                <div v-else class="table-scroll"><table><thead><tr><th scope="col">Item</th><th scope="col" class="numeric">Units</th><th scope="col" class="numeric">Revenue (CAD)</th></tr></thead><tbody><tr v-for="(p,i) in metrics.products.slice(0,5)" :key="p.id"><td><span class="rank">{{ i+1 }}</span><strong>{{ p.name }}</strong></td><td class="numeric">{{ p.units }}</td><td class="numeric">{{ money(p.revenueCents) }}</td></tr></tbody></table></div>
              </section>
              <section class="panel" aria-labelledby="recent-title">
                <div class="panel-heading"><div><h3 id="recent-title">Recent order activity</h3><p>From persisted order timestamps, not live website events</p></div></div>
                <div v-if="!metrics.activity.length" class="empty">No recorded order activity yet.</div>
                <ul v-else class="activity-list"><li v-for="a in metrics.activity.slice(0,8)" :key="a.id+':'+a.type"><span class="activity-marker" :class="a.type"></span><div><strong>{{ statusName(a.type) }}</strong><small>Order {{ a.id }}</small></div><time :datetime="a.at">{{ dateLabel(a.at) }}</time></li></ul>
              </section>
            </div>
          </template>
        </section>
      </template>
    </main>
    <footer class="footer"><div class="shell footer-inner"><div><strong>Best Buy <span>Electronics</span></strong><p>CST8915 · Student retail prototype</p></div><span>Staff workspace · All prices in CAD</span></div></footer>
  </div>
</template>

<script>
const money = n => new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD'}).format(n/100);
const STATUS = ['pending','processing','fulfilled','cancelled'];
const HIGH_VALUE_CENTS = 100000;
const validTime = value => {
  if (!value) return null;
  const t = Date.parse(value);
  return Number.isFinite(t) ? t : null;
};
async function json(path,opts) {
  const r=await fetch(path,opts);
  if(!r.ok) throw new Error('Request failed: '+r.status);
  return r.json();
}

// Pure calculation over the returned Cosmos DB order snapshot. No fabricated traffic events.
function summarizeOrders(orders, now = new Date()) {
  const statuses = Object.fromEntries(STATUS.map(s=>[s,0]));
  const products = new Map();
  const guestIds = new Set();
  const activity = [];
  let fulfilledRevenue = 0, highValueCount = 0, timedOrders = 0, totalMinutes = 0;
  // Repeated API records must not increase totals.
  const records = [...new Map(orders.filter(o=>o && o.id).map(o=>[o.id,o])).values()];
  const days = Array.from({length:7},(_,i)=>{
    const date = new Date(now);
    date.setUTCDate(date.getUTCDate() - (6-i));
    return {date:date.toISOString().slice(0,10),created:0,fulfilled:0};
  });
  const byDate = new Map(days.map(d=>[d.date,d]));
  function addEvent(order,type,value) {
    const t=validTime(value);
    if(t===null) return;
    const at=new Date(t).toISOString();
    activity.push({id:order.id,type,at});
    const day=byDate.get(at.slice(0,10));
    if(day && type==='created') day.created++;
    if(day && type==='fulfilled') day.fulfilled++;
  }
  for (const o of records) {
    if (Object.prototype.hasOwnProperty.call(statuses,o.status)) statuses[o.status]++;
    if (o.customerId) guestIds.add(o.customerId);
    addEvent(o,'created',o.createdAt);
    addEvent(o,'processing',o.processingAt);
    if (o.status==='cancelled') addEvent(o,'cancelled',o.cancelledAt);
    if (o.status!=='fulfilled') continue;
    addEvent(o,'fulfilled',o.fulfilledAt);
    const subtotal=Number(o.subtotalCents);
    if(Number.isFinite(subtotal)) {
      fulfilledRevenue += subtotal;
      if(subtotal>=HIGH_VALUE_CENTS) highValueCount++;
    }
    const start=validTime(o.createdAt), finish=validTime(o.fulfilledAt);
    if(start!==null && finish!==null && finish>=start) {
      totalMinutes += (finish-start)/60000; timedOrders++;
    }
    for (const i of (o.items || [])) {
      if (!Number.isInteger(i.productId) || !Number.isInteger(i.quantity) || i.quantity<=0 ||
          !Number.isFinite(i.lineTotalCents)) continue;
      const p=products.get(i.productId) || {id:i.productId,name:i.name || 'Product '+i.productId,units:0,revenueCents:0};
      p.units+=i.quantity; p.revenueCents+=i.lineTotalCents; products.set(p.id,p);
    }
  }
  const totalOrders=records.length;
  return {
    totalOrders,statuses,
    fulfilmentRate:totalOrders ? statuses.fulfilled/totalOrders : null,
    cancellationRate:totalOrders ? statuses.cancelled/totalOrders : null,
    averageOrderValue:statuses.fulfilled ? fulfilledRevenue/statuses.fulfilled : null,
    averageFulfilmentMinutes:timedOrders ? totalMinutes/timedOrders : null,
    timedOrders,highValueCount,uniqueGuests:guestIds.size,
    products:[...products.values()].sort((a,b)=>b.units-a.units || b.revenueCents-a.revenueCents || a.id-b.id),
    days,dailyMax:Math.max(1,...days.flatMap(d=>[d.created,d.fulfilled])),
    activity:activity.sort((a,b)=>b.at.localeCompare(a.at) || a.id.localeCompare(b.id))
  };
}
export default {
  name:'App',
  data() { return {
    view:'orders',orders:[],analytics:null,names:{},error:'',analyticsError:'',busy:false,
    ordersLoading:false,analyticsLoading:false,ordersLoaded:false,lastRefreshed:null,
    statusFilter:'all',search:'',statuses:STATUS
  }; },
  computed:{
    metrics(){ return summarizeOrders(this.orders,this.lastRefreshed ? new Date(this.lastRefreshed) : new Date()); },
    filteredOrders(){
      const term=this.search.toLowerCase();
      return this.orders.filter(o=>(this.statusFilter==='all' || o.status===this.statusFilter) &&
        (!term || String(o.id).toLowerCase().includes(term) || (o.items || []).some(i=>String(i.name).toLowerCase().includes(term))));
    },
    managedCategories(){return [...(this.analytics?.categories || [])].sort((a,b)=>b.revenueCents-a.revenueCents || a.category_id-b.category_id);},
    managedUnits(){return this.managedCategories.reduce((sum,r)=>sum+r.unitsSold,0);},
    managedMax(){return Math.max(1,...this.managedCategories.map(r=>r.revenueCents));},
    managedLeader(){return this.managedCategories[0] || null;}
  },
  mounted(){this.loadOrders();},
  methods:{
    money,summarizeOrders,
    statusName(s){return ({created:'Order created',pending:'Pending',processing:'Processing',fulfilled:'Fulfilled',cancelled:'Cancelled'})[s] || s;},
    categoryName(id){return this.names[id] || 'Category '+id;},
    percentWidth(value,max){return (max>0 ? Math.max(0,Math.min(100,value/max*100)) : 0)+'%';},
    formatRate(value){return value===null ? '—' : (value*100).toFixed(1)+'%';},
    durationLabel(value){if(value===null) return '—'; if(value<1) return Math.round(value*60)+' sec'; if(value<60) return value.toFixed(1)+' min'; return (value/60).toFixed(1)+' hr';},
    dateLabel(value){const t=validTime(value);return t===null ? '—' : new Date(t).toISOString().replace('T',' ').slice(0,19)+' UTC';},
    focusMain(){this.$nextTick(()=>this.$refs.main?.focus({preventScroll:true}));},
    openView(view){this.view=view;this.focusMain();if(view==='dashboard') return this.refreshDashboard();return this.loadOrders();},
    async loadOrders(){
      this.error='';this.ordersLoading=true;
      try {
        const orders=await json('/api/orders');
        if(!Array.isArray(orders)) throw new Error('Unexpected order response');
        this.orders=orders;this.ordersLoaded=true;this.lastRefreshed=new Date().toISOString();
      } catch(e){this.error=e.message+(this.ordersLoaded?' — showing previously loaded orders.':'');}
      finally{this.ordersLoading=false;}
    },
    async loadAnalytics(){
      this.analyticsError='';this.analyticsLoading=true;
      // A failed category-name lookup must not suppress the Azure results.
      const [a,c]=await Promise.allSettled([json('/api/analytics/revenue'),json('/api/categories')]);
      if(a.status==='fulfilled' && a.value && Array.isArray(a.value.categories)) this.analytics=a.value;
      else this.analyticsError=(a.status==='rejected' ? a.reason.message : 'Unexpected analytics response')+(this.analytics?' — showing previously loaded analytics.':'');
      if(c.status==='fulfilled' && Array.isArray(c.value)) this.names=Object.fromEntries(c.value.map(i=>[i.id,i.name]));
      else this.analyticsError+=(this.analyticsError?' ':'')+'Category names unavailable; IDs are shown when no cached names exist.';
      this.analyticsLoading=false;
    },
    async refreshDashboard(){await Promise.all([this.loadOrders(),this.loadAnalytics()]);},
    async change(o,status){
      this.busy=true;this.error='';
      try {
        await json('/api/orders/'+encodeURIComponent(o.id)+'/status',
          {method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({status,version:o.version})});
        await this.loadOrders();
      } catch(e){this.error=e.message+' — refresh orders before retrying.';} finally{this.busy=false;}
    }
  }
};
</script>

<style>

:root {
  color-scheme: light;
  --bone: #f5f1e7;
  --paper: #fffdf8;
  --green: #203f31;
  --deep-green: #172e24;
  --green-soft: #e4ece2;
  --gold: #b59858;
  --gold-light: #e2d0a5;
  --ink: #232b25;
  --muted: #626c61;
  --line: #ded9ca;
  --white: #fff;
  font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 15px;
  color: var(--ink);
  background: var(--bone);
}
* { box-sizing: border-box; }
body { margin: 0; min-width: 320px; }
button,input,select { font: inherit; }
button,a,input,select { -webkit-tap-highlight-color: transparent; }
button { cursor: pointer; }
button:disabled { cursor: not-allowed; opacity: .58; }
a { color: inherit; text-decoration: none; }
a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible { outline: 3px solid #96691b; outline-offset: 3px; }
h1,h2,h3,p { margin: 0; }
.shell { max-width: 1480px; margin: 0 auto; padding-inline: clamp(16px,3.4vw,56px); }
.shop { min-height: 100vh; display: flex; flex-direction: column; }
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.skip { position: fixed; z-index: 100; transform: translateY(-110%); left: 12px; top: 12px; padding: 12px 20px; background: var(--paper); border: 2px solid var(--green); }
.skip:focus { transform: translateY(0); }
.utility-bar { background: var(--deep-green); color: #ecdfbb; font-size: 10px; letter-spacing: 1.5px; font-weight: 650; }
.utility-content { display: flex; justify-content: space-between; gap: 15px; align-items: center; min-height: 32px; }
.utility-divider { color: var(--gold); padding: 0 5px; }
.header { background: var(--paper); }
.masthead { display: grid; grid-template-columns: 213px minmax(200px,1fr) auto; align-items: center; gap: 32px; min-height: 105px; }
.brand { display: inline-flex; flex-direction: column; width: fit-content; color: var(--green); }
.wordmark { font-family: Georgia, "Times New Roman", serif; font-size: 38px; font-weight: bold; line-height: 1; letter-spacing: -2.2px; position: relative; }
.wordmark span { font-weight: 400; }
.wordmark i { display: inline-block; margin-left: 6px; width: 8px; height: 8px; background: var(--gold); transform: rotate(45deg); vertical-align: 4px; }
.brand-caption { margin-top: 6px; font-size: 10px; letter-spacing: 4.5px; font-weight: 750; }
.brand { padding:0; border:0; background:transparent; text-align:left; }
.masthead { grid-template-columns:213px 1fr auto; }
.staff-heading { border-left:1px solid var(--line); padding-left:28px; }
.staff-heading strong,.staff-heading small { display:block; }
.staff-heading strong { color:var(--green); font-size:18px; font-weight:650; }
.staff-heading small { color:var(--muted); font-size:12px; margin-top:5px; }
.staff-badge { color:var(--green); display:flex; align-items:center; gap:10px; font-size:13px; font-weight:650; }
.staff-badge svg { width:25px; height:25px; }
.department-bar { background:var(--green); color:#fff; border-bottom:3px solid var(--gold); }
.departments { display:flex; align-items:stretch; gap:4px; min-height:51px; }
.departments button { border:0; border-bottom:3px solid transparent; background:transparent; color:#fff; padding:0 22px; min-height:51px; white-space:nowrap; font-size:14px; font-weight:600; }
.departments button:hover,.departments button.selected { background:#335644; border-bottom-color:var(--gold-light); }
.nav-caption { margin-left:auto; align-self:center; color:#e2d0a5; font-size:10px; letter-spacing:1.5px; font-weight:700; }
.main { width:100%; flex:1; padding-bottom:58px; outline:none; }
.breadcrumb { display:flex; align-items:center; gap:10px; min-height:51px; font-size:12px; color:var(--muted); }
.notice { border:1px solid; border-radius:5px; line-height:1.5; padding:13px 16px; margin:12px 0; overflow-wrap:anywhere; }
.notice-error { background:#f8e7df; border-color:#c58772; color:#782d26; }
.notice-warning { background:#f6ecd1; border-color:#c9a85c; color:#62491d; }
.page-banner { display:flex; justify-content:space-between; align-items:center; gap:25px; padding:30px 36px; border:1px solid #9f8956; border-radius:7px; background:linear-gradient(115deg,#193b2d,#294b3a 75%,#344e3c); color:#fffdf5; box-shadow:0 3px 12px #283c2412; }
.eyebrow { color:#e3cf9e; font-size:10px; letter-spacing:2px; font-weight:750; }
.eyebrow.dark { color:#6f592d; }
.page-banner h1 { font-family:Georgia,serif; font-size:clamp(29px,3.7vw,45px); font-weight:400; letter-spacing:-.6px; margin:9px 0; }
.page-banner p { color:#e5e8dc; line-height:1.55; font-size:14px; }
.button { display:inline-flex; align-items:center; justify-content:center; border:1px solid; border-radius:4px; padding:11px 16px; font-size:13px; font-weight:650; white-space:nowrap; line-height:1.3; }
.primary { background:var(--green); border-color:var(--green); color:#fff; border-bottom-color:var(--gold); }
.primary:not(:disabled):hover { background:#345844; }
.secondary { background:var(--paper); color:var(--green); border-color:var(--gold); }
.secondary:not(:disabled):hover { background:#f5eed9; }
.light { background:var(--gold-light); color:var(--deep-green); border-color:#c9ad70; }
.light:not(:disabled):hover { background:#f2e4c2; }
.banner-controls { display:flex; align-items:flex-end; flex-direction:column; gap:10px; }
.refresh-time { font-size:11px; color:#e4e9da; }
.status-overview { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:14px; margin:25px 0; }
.status-card { display:flex; align-items:center; gap:9px; text-align:left; background:var(--paper); color:var(--green); border:1px solid var(--line); border-bottom:2px solid var(--gold); border-radius:5px; padding:18px 16px; font-size:13px; }
.status-card.active { background:var(--green-soft); border-color:var(--green); }
.status-card strong { font-size:25px; margin-left:auto; }
.status-dot { display:inline-block; width:9px; height:9px; border-radius:50%; background:#889386; flex-shrink:0; }
.status-dot.pending,.bar-track .pending,.activity-marker.pending,.activity-marker.created { background:#bd9a50; }
.status-dot.processing,.bar-track .processing,.activity-marker.processing { background:#6c91a1; }
.status-dot.fulfilled,.bar-track .fulfilled,.activity-marker.fulfilled { background:#527a50; }
.status-dot.cancelled,.bar-track .cancelled,.activity-marker.cancelled { background:#b97866; }
.panel { background:var(--paper); border:1px solid var(--line); border-top:3px solid var(--gold); border-radius:5px; min-width:0; overflow:hidden; }
.order-panel { margin-top:25px; }
.panel-heading { display:flex; justify-content:space-between; align-items:flex-start; gap:15px; padding:21px; border-bottom:1px solid var(--line); }
.panel-heading h2,.panel-heading h3 { color:var(--green); font:400 24px Georgia,serif; margin:5px 0; }
.panel-heading h3 { font-size:21px; }
.panel-heading p { color:var(--muted); font-size:12px; line-height:1.5; }
.controls { display:flex; flex-wrap:wrap; gap:12px; align-items:flex-end; }
.controls label { display:flex; flex-direction:column; gap:5px; color:var(--muted); font-size:11px; }
.controls input,.controls select { border:1px solid #cfc7b6; border-radius:3px; padding:9px 12px; background:#faf8f2; color:var(--ink); font-size:13px; max-width:100%; }
.order-card { padding:20px; border-bottom:1px solid var(--line); }
.order-card:last-child { border-bottom:0; }
.order-top { display:grid; grid-template-columns:minmax(0,1fr) auto auto; align-items:center; gap:20px; }
.order-top h3 { font-size:15px; color:var(--green); overflow-wrap:anywhere; margin:5px 0; }
.order-top p { color:var(--muted); font-size:12px; }
.order-price { font-size:21px; color:var(--green); white-space:nowrap; }
.status-pill { font-size:11px; padding:6px 10px; color:#4b4c3e; background:#efeee4; border-radius:20px; font-weight:700; }
.status-pill.pending { background:#f3e8cf; color:#70521e; }
.status-pill.processing { background:#e1ecf1; color:#355b6a; }
.status-pill.fulfilled { background:#e4ece2; color:#355631; }
.status-pill.cancelled { background:#f5e1d8; color:#783e30; }
.order-lines { background:#f7f4eb; border:1px solid #e8e1d1; border-radius:4px; margin:16px 0; padding:3px 14px; }
.order-line { display:flex; justify-content:space-between; gap:12px; padding:10px 0; font-size:13px; border-bottom:1px solid #e8e1d1; }
.order-line:last-child { border:0; }
.order-line small { color:var(--muted); }
.order-line strong { white-space:nowrap; }
.order-bottom { display:flex; align-items:center; justify-content:space-between; gap:15px; }
.order-times { display:flex; flex-wrap:wrap; gap:7px 15px; font-size:11px; color:var(--muted); }
.actions { display:flex; gap:7px; flex-wrap:wrap; }
.empty { text-align:center; color:var(--muted); padding:32px 20px; line-height:1.5; }
.dashboard-section { margin-top:32px; }
.section-heading { display:flex; justify-content:space-between; align-items:center; gap:15px; margin-bottom:7px; }
.section-heading h2 { color:var(--green); font:400 28px Georgia,serif; margin-top:6px; }
.source-tag { display:inline-flex; align-items:center; gap:7px; background:#e5ece2; color:var(--green); border:1px solid #cad6c5; border-radius:20px; padding:7px 11px; font-size:11px; white-space:nowrap; }
.source-tag i { width:7px; height:7px; border-radius:50%; background:#527a50; }
.section-note { color:var(--muted); font-size:13px; line-height:1.6; margin:10px 0 16px; }
.kpi-grid { display:grid; gap:13px; margin-bottom:18px; }
.managed-grid { grid-template-columns:repeat(3,minmax(0,1fr)); }
.operations-grid { grid-template-columns:repeat(4,minmax(0,1fr)); }
.kpi { display:flex; flex-direction:column; align-items:flex-start; gap:9px; min-height:126px; padding:19px; border:1px solid var(--line); border-bottom:2px solid var(--gold); border-radius:5px; background:var(--paper); min-width:0; }
.kpi-label { color:var(--muted); font-size:12px; font-weight:650; }
.kpi strong { color:var(--green); font-size:clamp(23px,2.2vw,32px); font-weight:760; font-variant-numeric:tabular-nums; overflow-wrap:anywhere; letter-spacing:-.6px; }
.kpi strong.kpi-name { font-size:clamp(18px,1.9vw,27px); line-height:1.2; }
.kpi small { color:var(--muted); font-size:11px; line-height:1.45; margin-top:auto; }
.micro-label { color:var(--muted); font-size:11px; }
.bar-list,.status-breakdown { display:grid; gap:19px; padding:22px; }
.bar-entry { min-width:0; }
.bar-label { display:flex; justify-content:space-between; gap:10px; align-items:center; margin-bottom:7px; font-size:13px; }
.bar-label small { color:var(--muted); font-size:11px; }
.bar-track { height:10px; border-radius:4px; background:#eae6dc; overflow:hidden; }
.bar-track > span { display:block; height:100%; border-radius:4px; background:var(--green); }
.table-scroll { overflow:auto; }
table { width:100%; border-collapse:collapse; font-size:13px; }
th,td { padding:13px 18px; border-top:1px solid var(--line); text-align:left; }
th { color:var(--green); font-size:11px; font-weight:750; background:#f0ede2; white-space:nowrap; }
td { line-height:1.45; }
.numeric { text-align:right; font-variant-numeric:tabular-nums; white-space:nowrap; }
.dashboard-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); align-items:start; gap:17px; }
.chart-legend { display:flex; gap:15px; padding:14px 20px 0; font-size:11px; color:var(--muted); }
.chart-legend i { display:inline-block; width:10px; height:10px; background:var(--gold); border-radius:2px; margin-right:4px; }
.chart-legend span:nth-child(2) i { background:var(--green); }
.chart-scroll { overflow:auto; }
.day-chart { display:flex; justify-content:space-around; gap:8px; padding:14px 16px; min-width:300px; }
.day-column { flex:1; min-width:0; display:flex; flex-direction:column; align-items:center; gap:6px; }
.day-bars { height:135px; display:flex; align-items:flex-end; gap:4px; justify-content:center; width:100%; border-bottom:1px solid #cfc8b8; padding-top:20px; }
.day-bar { width:min(21px,35%); position:relative; border-radius:3px 3px 0 0; min-height:1px; }
.day-bar.created { background:var(--gold); }
.day-bar.fulfilled { background:var(--green); }
.day-bar span { position:absolute; top:-16px; left:50%; transform:translateX(-50%); font-size:10px; color:var(--ink); }
.day-label { font-size:10px; color:var(--muted); white-space:nowrap; }
.compact-table td,.compact-table th { padding:7px 15px; font-size:11px; }
.rank { display:inline-grid; place-items:center; width:22px; height:22px; background:#ece5cf; color:#6f592d; border-radius:50%; font-size:11px; margin:0 9px 4px 0; }
.activity-list { list-style:none; margin:0; padding:0 20px; }
.activity-list li { display:flex; align-items:center; gap:12px; min-height:65px; padding:12px 0; border-bottom:1px solid var(--line); }
.activity-list li:last-child { border-bottom:0; }
.activity-marker { width:10px; height:10px; background:#889386; border-radius:50%; flex-shrink:0; }
.activity-list div { min-width:0; flex:1; }
.activity-list strong,.activity-list small { display:block; }
.activity-list strong { font-size:13px; color:var(--green); }
.activity-list small { margin-top:4px; font-size:11px; color:var(--muted); overflow-wrap:anywhere; }
.activity-list time { font-size:11px; color:var(--muted); text-align:right; max-width:42%; }
.footer { background:var(--deep-green); border-top:3px solid var(--gold); color:#dce3d7; }
.footer-inner { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; min-height:100px; gap:20px; padding-block:21px; font-size:12px; }
.footer strong { font:400 22px Georgia,serif; color:#fff; }
.footer strong span { color:var(--gold-light); }
.footer p { margin-top:6px; color:#b9c6b9; }
@media(max-width:1040px) {
  .masthead { grid-template-columns:170px 1fr auto; gap:20px; }
  .operations-grid { grid-template-columns:repeat(2,minmax(0,1fr)); }
}
@media(max-width:760px) {
  .masthead { grid-template-columns:1fr auto; gap:15px; min-height:auto; padding-block:18px; }
  .wordmark { font-size:32px; }
  .staff-heading { display:none; }
  .nav-caption { display:none; }
  .departments button { padding:0 15px; font-size:13px; }
  .page-banner { flex-direction:column; align-items:flex-start; padding:23px; gap:18px; }
  .banner-controls { align-items:flex-start; }
  .status-overview { grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; }
  .status-card { padding:12px; }
  .status-card strong { font-size:21px; }
  .panel-heading { flex-direction:column; padding:16px; }
  .order-card { padding:16px; }
  .order-top { grid-template-columns:1fr auto; gap:10px; }
  .order-top>div { grid-column:1/-1; }
  .order-bottom { flex-direction:column; align-items:flex-start; }
  .section-heading { flex-direction:column; align-items:flex-start; }
  .managed-grid { grid-template-columns:repeat(2,minmax(0,1fr)); }
  .managed-grid .kpi:first-child { grid-column:1/-1; }
  .kpi { padding:14px; min-height:108px; }
  .dashboard-grid { grid-template-columns:1fr; }
  th,td { padding:11px 12px; }
}
@media(max-width:420px) {
  .utility-content { font-size:9px; letter-spacing:.6px; }
  .staff-badge { font-size:11px; gap:5px; }
  .staff-badge svg { width:20px; }
  .department-bar .shell { padding-inline:8px; }
  .departments button { padding:0 11px; }
  .kpi strong { font-size:22px; }
  .kpi strong.kpi-name { font-size:18px; }
  .bar-list,.status-breakdown { padding:16px; }
}
@media(prefers-reduced-motion:reduce) { *,*::before,*::after { scroll-behavior:auto!important; transition:none!important; } }
</style>
