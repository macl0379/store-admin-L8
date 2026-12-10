<template>
  <main>
    <header><h1>Best Buy — Staff prototype</h1><nav>
      <button @click="view='orders'; loadOrders()">Orders</button>
      <button @click="view='dashboard'; loadAnalytics()">Manager dashboard</button>
    </nav></header>
    <p v-if="error" role="alert">{{ error }}</p>
    <section v-if="view==='orders'">
      <h2>Order fulfilment</h2><button @click="loadOrders">Refresh orders</button>
      <p v-if="!orders.length">No orders to display.</p>
      <article v-for="o in orders" :key="o.id">
        <h3>{{ o.id }}</h3><p>Status: <strong>{{ o.status }}</strong> · {{ money(o.subtotalCents) }}</p>
        <p>Created: {{ o.createdAt }} · Fulfilled: {{ o.fulfilledAt || 'Not yet' }}</p>
        <ul><li v-for="i in o.items" :key="i.lineItemId">{{ i.name }} × {{ i.quantity }} — {{ money(i.lineTotalCents) }}</li></ul>
        <button v-if="o.status==='pending'" :disabled="busy" @click="change(o,'processing')">Start processing</button>
        <button v-if="o.status==='processing'" :disabled="busy" @click="change(o,'fulfilled')">Fulfil</button>
        <button v-if="['pending','processing'].includes(o.status)" :disabled="busy" @click="change(o,'cancelled')">Cancel order</button>
      </article>
    </section>
    <section v-else>
      <h2>Fulfilled revenue by category</h2>
      <p>Managed analytics results, excluding pending and cancelled orders. It may take several minutes for completed windows to appear.</p>
      <button @click="loadAnalytics">Refresh dashboard</button>
      <p v-if="analytics">Total: <strong>{{ money(analytics.totalRevenueCents) }}</strong></p>
      <table v-if="analytics"><thead><tr><th>Category</th><th>Revenue (CAD)</th><th>Units fulfilled</th></tr></thead>
        <tbody><tr v-for="r in analytics.categories" :key="r.category_id">
          <td>{{ names[r.category_id] || r.category_id }}</td><td>{{ money(r.revenueCents) }}</td><td>{{ r.unitsSold }}</td>
        </tr></tbody>
      </table>
    </section>
  </main>
</template>
<script>
const money = n => new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD'}).format(n/100);
async function json(path,opts){ const r=await fetch(path,opts); if(!r.ok) throw new Error('Request failed: '+r.status); return r.json(); }
export default {
  name:'App',
  data(){return {view:'orders',orders:[],analytics:null,names:{},error:'',busy:false};},
  mounted(){ this.loadOrders(); },
  methods:{
    money,
    async loadOrders(){this.error='';try{this.orders=await json('/api/orders');}catch(e){this.error=e.message;}},
    async loadAnalytics(){
      this.error='';try{
        const [a,c]=await Promise.all([json('/api/analytics/revenue'),json('/api/categories')]);
        this.analytics=a;this.names=Object.fromEntries(c.map(i=>[i.id,i.name]));
      }catch(e){this.error=e.message;}
    },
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
body{margin:0;background:#f5f6f8;color:#172438;font-family:system-ui,sans-serif}main{max-width:1000px;margin:auto;padding:24px}
header{border-bottom:2px solid #163c72}article{background:white;border:1px solid #ddd;padding:14px;margin:12px 0;border-radius:8px}
button{margin:4px;padding:8px;font:inherit;cursor:pointer}table{border-collapse:collapse;background:white;width:100%;margin-top:14px}
th,td{padding:12px;text-align:left;border-bottom:1px solid #ddd}
</style>
