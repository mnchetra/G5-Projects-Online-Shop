<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  Activity, ArrowDownRight, ArrowRight, ArrowUpRight, BadgePercent, Banknote, BarChart3,
  Bell, Boxes, CalendarDays, Check, CheckCircle2, Clock, Clock3, CreditCard, Download, ExternalLink, FileText,
  Filter, Lock, Package, PackageCheck, Plus, RefreshCw, Scale, Search, Send, ShieldCheck, ShoppingBag, Star, Tag, TrendingUp,
  Truck, Users, Wallet, X
} from 'lucide-vue-next';
import { api, apiErrorMessage } from '../services/api';
import {
  demoCategoryRevenue, demoCommerceNotifications, demoCoupons, demoCustomerGrowth,
  demoInventoryMovements, demoPaymentMethods, demoRevenueBreakdown, demoReviews,
  demoSalesTrend, demoShipping, demoTopProducts, type CommerceNoticeKind
} from '../data/adminCommerceDemo';
import type { Product } from '../data/products';

export type CommerceWorkspaceSection = 'dashboard' | 'inventory' | 'payments' | 'discounts' | 'shipping' | 'reviews' | 'notifications' | 'reports' | 'settings';

type EscrowRecordItem = {
  id: string;
  orderId: string;
  amount: number | string;
  status: 'INITIATED' | 'FUNDS_LOCKED' | 'DISPATCHED' | 'RELEASED' | 'DISPUTED' | 'REFUNDED';
  bakongMd5?: string | null;
  inspectionDays?: number;
  autoReleaseAt?: string | null;
  dispatchedAt?: string | null;
  releasedAt?: string | null;
  createdAt: string;
  order: {
    orderNumber: string;
    customerName: string;
    customerPhone: string;
    total: number | string;
    paymentMethod: string;
    status: string;
    createdAt: string;
    items?: { productNameEn: string; productNameKm: string; quantity: number }[];
  };
};

type WorkspaceStats = {
  orders: number;
  customers: number;
  products: number;
  revenue: number;
  escrowStats?: {
    total: number;
    fundsLocked: number;
    dispatched: number;
    released: number;
    disputed: number;
    totalVolume: number | string;
  };
  recentEscrows?: EscrowRecordItem[];
};
type WorkspaceProduct = Product & { isActive?: boolean };
type WorkspaceOrder = { id: string; orderNumber: string; customerName: string; total: number; status: string; createdAt: string; payment?: { status: string; method: string; providerRef?: string | null } | null };
type WorkspaceCustomer = { id: string; createdAt?: string };

const props = defineProps<{ section: CommerceWorkspaceSection; locale: string; lightMode: boolean; stats: WorkspaceStats; products: WorkspaceProduct[]; orders: WorkspaceOrder[]; customers: WorkspaceCustomer[] }>();
const emit = defineEmits<{ navigate: [section: 'products' | 'orders' | 'customers']; refresh: [] }>();
const search = ref('');
const range = ref('7 days');
const inventoryFilter = ref('all');
const paymentFilter = ref('all');
const salesCategoryFilter = ref('all');
const salesPaymentFilter = ref('all');
const reviewFilter = ref('all');
const reviewRating = ref('all');
const notifications = ref(demoCommerceNotifications.map((item) => ({ ...item })));
const reviews = ref(demoReviews.map((item) => ({ ...item })));
const coupons = ref(demoCoupons.map((item) => ({ ...item })));
const showCouponForm = ref(false);
const couponCode = ref('');
const couponValue = ref('10');
const couponType = ref('percent');
const toastMessage = ref('');
const minStock = ref(5);
const storeNotifications = ref(true);
const autoArchive = ref(false);

const isKhmer = computed(() => props.locale === 'km');
const sectionCopy = computed(() => {
  const copy: Record<CommerceWorkspaceSection, { enTitle: string; kmTitle: string; enDescription: string; kmDescription: string; badge: string }> = {
    dashboard: { enTitle: 'Store dashboard', kmTitle: 'ផ្ទាំងគ្រប់គ្រងហាង', enDescription: 'A live view of store operations with clearly marked sample analytics.', kmDescription: 'ទិដ្ឋភាពប្រតិបត្តិការហាង និងទិន្នន័យវិភាគសាកល្បងដែលបានសម្គាល់ច្បាស់។', badge: 'LIVE TOTALS · SAMPLE TRENDS' },
    inventory: { enTitle: 'Inventory', kmTitle: 'សារពើភ័ណ្ឌ', enDescription: 'Current catalog stock is live. Movement history below is sample data.', kmDescription: 'ស្តុកទំនិញបច្ចុប្បន្នជាទិន្នន័យផ្ទាល់។ ប្រវត្តិចលនាស្តុកជាទិន្នន័យសាកល្បង។', badge: 'LIVE CATALOG · SAMPLE HISTORY' },
    payments: { enTitle: 'Payments', kmTitle: 'ការទូទាត់', enDescription: 'Order payment status from the store API. COD and dynamic Bakong KHQR are supported.', kmDescription: 'ស្ថានភាពទូទាត់តាម API ហាង។ គាំទ្រ COD និង Bakong KHQR ថ្មីតាមការបញ្ជាទិញ។', badge: 'LIVE ORDERS · COD + KHQR' },
    discounts: { enTitle: 'Discounts & coupons', kmTitle: 'ការបញ្ចុះតម្លៃ និងគូប៉ុង', enDescription: 'Coupon examples and changes are stored in this page only.', kmDescription: 'គូប៉ុង និងការកែប្រែត្រូវបានរក្សាទុកតែក្នុងទំព័រនេះប៉ុណ្ណោះ។', badge: 'SAMPLE DATA' },
    shipping: { enTitle: 'Shipping', kmTitle: 'ការដឹកជញ្ជូន', enDescription: 'Carrier names and tracking records are sample fulfillment data.', kmDescription: 'ឈ្មោះក្រុមហ៊ុនដឹកជញ្ជូន និងលេខតាមដានជាទិន្នន័យសាកល្បង។', badge: 'SAMPLE DATA' },
    reviews: { enTitle: 'Reviews', kmTitle: 'ការវាយតម្លៃ', enDescription: 'Moderation actions below change sample records only.', kmDescription: 'សកម្មភាពត្រួតពិនិត្យខាងក្រោមកែប្រែកំណត់ត្រាសាកល្បងប៉ុណ្ណោះ។', badge: 'SAMPLE DATA' },
    notifications: { enTitle: 'Notifications', kmTitle: 'ការជូនដំណឹង', enDescription: 'Example store and security events for the notification center.', kmDescription: 'ឧទាហរណ៍ព្រឹត្តិការណ៍ហាង និងសុវត្ថិភាពសម្រាប់មជ្ឈមណ្ឌលជូនដំណឹង។', badge: 'SAMPLE DATA' },
    reports: { enTitle: 'Reports', kmTitle: 'របាយការណ៍', enDescription: 'Exports contain sample figures and are not production reports.', kmDescription: 'ឯកសារនាំចេញមានតួលេខសាកល្បង មិនមែនជារបាយការណ៍ផលិតកម្មទេ។', badge: 'SAMPLE EXPORTS' },
    settings: { enTitle: 'Store settings', kmTitle: 'ការកំណត់ហាង', enDescription: 'These preferences are local previews and do not update the server.', kmDescription: 'ចំណូលចិត្តទាំងនេះជាការមើលសាកល្បង មិនធ្វើបច្ចុប្បន្នភាពម៉ាស៊ីនមេទេ។', badge: 'LOCAL PREVIEW' }
  };
  return copy[props.section];
});
const title = computed(() => isKhmer.value ? sectionCopy.value.kmTitle : sectionCopy.value.enTitle);
const description = computed(() => isKhmer.value ? sectionCopy.value.kmDescription : sectionCopy.value.enDescription);
const money = (value: number) => new Intl.NumberFormat(isKhmer.value ? 'km-KH' : 'en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value);
const statusCount = (status: string) => props.orders.filter((order) => order.status === status).length;
const lowStockProducts = computed(() => props.products.filter((product) => product.stock > 0 && product.stock <= minStock.value));
const outOfStockProducts = computed(() => props.products.filter((product) => product.stock <= 0));
const filteredInventory = computed(() => props.products.filter((product) => {
  const matchesSearch = `${product.nameEn} ${product.nameKm} ${product.sku}`.toLowerCase().includes(search.value.toLowerCase());
  const matchesFilter = inventoryFilter.value === 'all' || (inventoryFilter.value === 'low' && product.stock > 0 && product.stock <= minStock.value) || (inventoryFilter.value === 'out' && product.stock <= 0) || (inventoryFilter.value === 'healthy' && product.stock > minStock.value);
  return matchesSearch && matchesFilter;
}));
const filteredPayments = computed(() => props.orders.filter((order) => paymentFilter.value === 'all' || (order.payment?.status ?? 'PENDING') === paymentFilter.value));
const filteredReviews = computed(() => reviews.value.filter((review) => (reviewFilter.value === 'all' || review.status === reviewFilter.value) && (reviewRating.value === 'all' || review.rating === Number(reviewRating.value))));
const unreadCount = computed(() => notifications.value.filter((item) => !item.read).length);
const maxSales = Math.max(...demoSalesTrend.map((item) => item.sales));
const maxGrowth = Math.max(...demoCustomerGrowth.map((item) => item.customers));
const metricCards = computed(() => [
  { label: isKhmer.value ? 'សរុបការលក់' : 'Total sales', value: money(Number(props.stats.revenue)), detail: isKhmer.value ? 'សរុបពី API ហាង' : 'Live store API', icon: Wallet, tone: 'green', live: true },
  { label: isKhmer.value ? 'ការលក់ថ្ងៃនេះ' : "Today's sales", value: '$1,284', detail: isKhmer.value ? 'ទិន្នន័យសាកល្បង' : 'Sample estimate', icon: TrendingUp, tone: 'blue', live: false },
  { label: isKhmer.value ? 'ចំណូលប្រចាំខែ' : 'Monthly revenue', value: '$43,690', detail: isKhmer.value ? 'ទិន្នន័យសាកល្បង' : 'Sample analytics', icon: BarChart3, tone: 'gold', live: false },
  { label: isKhmer.value ? 'ការបញ្ជាទិញសរុប' : 'Total orders', value: String(props.stats.orders), detail: isKhmer.value ? 'គ្រប់ការបញ្ជាទិញ' : 'All-time live count', icon: ShoppingBag, tone: 'blue', live: true },
  { label: isKhmer.value ? 'កំពុងរង់ចាំ' : 'Pending orders', value: String(statusCount('PENDING')), detail: isKhmer.value ? 'ក្នុង ១០០ ចុងក្រោយ' : 'Latest 100 orders', icon: Clock3, tone: 'gold', live: true },
  { label: isKhmer.value ? 'បានបញ្ចប់' : 'Completed orders', value: String(statusCount('DELIVERED')), detail: isKhmer.value ? 'ក្នុង ១០០ ចុងក្រោយ' : 'Latest 100 orders', icon: CheckCircle2, tone: 'green', live: true },
  { label: isKhmer.value ? 'បានលុបចោល' : 'Cancelled orders', value: String(statusCount('CANCELLED')), detail: isKhmer.value ? 'ក្នុង ១០០ ចុងក្រោយ' : 'Latest 100 orders', icon: X, tone: 'red', live: true },
  { label: isKhmer.value ? 'អតិថិជនសរុប' : 'Total customers', value: String(props.stats.customers), detail: isKhmer.value ? 'គ្រប់គណនីអតិថិជន' : 'Live store API', icon: Users, tone: 'blue', live: true },
  { label: isKhmer.value ? 'អតិថិជនថ្មី' : 'New customers', value: '641', detail: isKhmer.value ? 'ខែនេះ · សាកល្បង' : 'This month · sample', icon: Users, tone: 'gold', live: false },
  { label: isKhmer.value ? 'ទំនិញ' : 'Products', value: String(props.stats.products), detail: isKhmer.value ? 'ក្នុងកាតាឡុក' : 'Live catalog count', icon: Boxes, tone: 'blue', live: true },
  { label: isKhmer.value ? 'ស្តុកទាប' : 'Low stock', value: String(lowStockProducts.value.length), detail: isKhmer.value ? `ក្រោម ${minStock.value} ឯកតា` : `At or below ${minStock.value} units`, icon: Package, tone: lowStockProducts.value.length ? 'gold' : 'green', live: true },
  { label: isKhmer.value ? 'អស់ស្តុក' : 'Out of stock', value: String(outOfStockProducts.value.length), detail: isKhmer.value ? 'សូមពិនិត្យសារពើភ័ណ្ឌ' : 'Review inventory', icon: PackageCheck, tone: outOfStockProducts.value.length ? 'red' : 'green', live: true }
]);

const escrowSummary = computed(() => {
  const stats = props.stats.escrowStats;
  return [
    {
      label: isKhmer.value ? 'ទំហំប្រាក់ ESCROW' : 'TOTAL ESCROW VOLUME',
      value: stats?.total ?? 0,
      sub: stats?.totalVolume ? money(Number(stats.totalVolume)) : money(0),
      detail: isKhmer.value ? 'កិច្ចសន្យាទាំងអស់' : 'All time agreements',
      icon: ShieldCheck,
      tone: 'gold'
    },
    {
      label: isKhmer.value ? 'ប្រាក់បានទប់ទុក' : 'FUNDS LOCKED',
      value: stats?.fundsLocked ?? 0,
      sub: isKhmer.value ? 'រង់ចាំដឹកជញ្ជូន' : 'Awaiting dispatch',
      detail: isKhmer.value ? 'បានទប់ក្នុងប្រព័ន្ធ' : 'Marked held in database',
      icon: Lock,
      tone: 'green'
    },
    {
      label: isKhmer.value ? 'កំពុងត្រួតពិនិត្យ' : 'IN INSPECTION',
      value: stats?.dispatched ?? 0,
      sub: isKhmer.value ? 'កំពុងដឹកជញ្ជូន' : 'Out for delivery',
      detail: isKhmer.value ? 'រង់ចាំអ្នកទិញបញ្ជាក់' : 'Awaiting buyer release',
      icon: Clock,
      tone: 'blue'
    },
    {
      label: isKhmer.value ? 'មានទំនាស់' : 'IN DISPUTE',
      value: stats?.disputed ?? 0,
      sub: isKhmer.value ? 'ត្រូវការដោះស្រាយ' : 'Dispute filed',
      detail: isKhmer.value ? 'ត្រូវការចំណាត់ការ' : 'Action required',
      icon: Scale,
      tone: 'red'
    },
    {
      label: isKhmer.value ? 'បានបញ្ចេញប្រាក់' : 'RELEASED STATUS',
      value: stats?.released ?? 0,
      sub: isKhmer.value ? 'ជោគជ័យ' : 'Completed',
      detail: isKhmer.value ? 'ដឹកជញ្ជូនរួចរាល់' : 'Marked released; no payout',
      icon: CheckCircle2,
      tone: 'purple'
    }
  ];
});

const escrowFilter = ref('all');
const escrowSearch = ref('');
const escrowActionBusy = ref(false);
const showDispatchModal = ref(false);
const showResolveModal = ref(false);
const selectedEscrow = ref<EscrowRecordItem | null>(null);
const dispatchInspectionDays = ref(3);
const disputeResolution = ref<'RELEASE_TO_SELLER' | 'REFUND_TO_BUYER'>('RELEASE_TO_SELLER');
const disputeNotes = ref('');

const filteredEscrows = computed(() => {
  const list = props.stats.recentEscrows ?? [];
  return list.filter((e) => {
    const matchesFilter = escrowFilter.value === 'all' || e.status === escrowFilter.value;
    const q = escrowSearch.value.trim().toLowerCase();
    if (!q) return matchesFilter;
    const matchesSearch =
      e.order.orderNumber.toLowerCase().includes(q) ||
      e.order.customerName.toLowerCase().includes(q) ||
      (e.order.customerPhone && e.order.customerPhone.includes(q)) ||
      (e.bakongMd5 && e.bakongMd5.toLowerCase().includes(q));
    return matchesFilter && matchesSearch;
  });
});

const formatEscrowDate = (val?: string) => (val ? new Date(val).toLocaleDateString(isKhmer.value ? 'km-KH' : 'en-US') : '—');

function openDispatchModal(escrow: EscrowRecordItem) {
  selectedEscrow.value = escrow;
  dispatchInspectionDays.value = escrow.inspectionDays || 3;
  showDispatchModal.value = true;
}

function openResolveModal(escrow: EscrowRecordItem) {
  selectedEscrow.value = escrow;
  disputeResolution.value = 'RELEASE_TO_SELLER';
  disputeNotes.value = '';
  showResolveModal.value = true;
}

async function confirmDispatch() {
  if (!selectedEscrow.value) return;
  escrowActionBusy.value = true;
  try {
    await api.post(`/admin/escrows/${encodeURIComponent(selectedEscrow.value.order.orderNumber)}/dispatch`, {
      inspectionDays: Number(dispatchInspectionDays.value)
    });
    notify(isKhmer.value ? 'ការបញ្ជាទិញត្រូវបានសម្គាល់ថាបានដឹកជញ្ជូន!' : 'Order marked as dispatched! Inspection window opened.');
    showDispatchModal.value = false;
    emit('refresh');
  } catch (err) {
    notify(apiErrorMessage(err));
  } finally {
    escrowActionBusy.value = false;
  }
}

async function confirmResolve() {
  if (!selectedEscrow.value) return;
  escrowActionBusy.value = true;
  try {
    await api.post(`/admin/escrows/${encodeURIComponent(selectedEscrow.value.order.orderNumber)}/resolve`, {
      resolution: disputeResolution.value,
      notes: disputeNotes.value.trim() || 'Arbitrated by administrator'
    });
    notify(isKhmer.value ? 'ទំនាស់ត្រូវបានដោះស្រាយរួចរាល់!' : 'Dispute resolved successfully!');
    showResolveModal.value = false;
    emit('refresh');
  } catch (err) {
    notify(apiErrorMessage(err));
  } finally {
    escrowActionBusy.value = false;
  }
}

function notify(message: string) {
  toastMessage.value = message;
  window.setTimeout(() => { if (toastMessage.value === message) toastMessage.value = ''; }, 3000);
}

function moderateReview(review: typeof reviews.value[number], status: 'Approved' | 'Rejected') {
  review.status = status;
  notify(`${review.id} ${status.toLowerCase()} in sample data`);
}

function markRead(id: string) {
  const item = notifications.value.find((notification) => notification.id === id);
  if (item) item.read = true;
}

function markAllRead() {
  notifications.value.forEach((item) => { item.read = true; });
  notify('Sample notifications marked as read');
}

function createCoupon() {
  const normalizedCode = couponCode.value.trim().toUpperCase();
  if (!normalizedCode) return;
  if (coupons.value.some((coupon) => coupon.code === normalizedCode)) {
    notify('That sample coupon code already exists');
    return;
  }
  coupons.value.unshift({ code: normalizedCode, discount: couponType.value === 'percent' ? `${couponValue.value}%` : `$${couponValue.value}`, scope: 'Storewide', starts: 'Today', ends: 'Set in sample', uses: '0 / 100', status: 'Active' });
  couponCode.value = '';
  showCouponForm.value = false;
  notify('Sample coupon created locally');
}

function exportSampleReport(reportName: string) {
  const csv = ['Report,Value', `Source,Sample data`, `Report,${reportName}`, `Generated,${new Date().toISOString()}`].join('\r\n');
  const objectUrl = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `${reportName.toLowerCase().replaceAll(' ', '-')}-sample.csv`;
  link.click();
  URL.revokeObjectURL(objectUrl);
  notify('Sample CSV downloaded; it contains no live store records');
}
</script>

<template>
  <section class="commerce-workspace" :class="{ 'commerce-light': lightMode }">
    <header class="workspace-heading"><div><span class="workspace-kicker">{{ section === 'dashboard' ? (isKhmer ? 'ប្រតិបត្តិការហាង' : 'STORE OPERATIONS') : (isKhmer ? 'ការគ្រប់គ្រងហាង' : 'COMMERCE MANAGEMENT') }}</span><h2>{{ title }}</h2><p>{{ description }}</p></div><div class="workspace-heading-actions"><span class="data-origin"><i></i>{{ sectionCopy.badge }}</span><select v-if="section === 'dashboard'" v-model="range" aria-label="Analytics date range"><option>7 days</option><option>30 days</option><option>90 days</option></select><button v-if="section === 'dashboard'" class="workspace-icon-button" type="button" aria-label="Refresh sample analytics" @click="notify('Dashboard refreshed')"><RefreshCw :size="15" /></button></div></header>
    <Transition name="workspace-toast"><div v-if="toastMessage" class="workspace-toast" role="status"><Check :size="14" />{{ toastMessage }}</div></Transition>

    <template v-if="section === 'dashboard'">
      <div class="commerce-metrics"><article v-for="metric in metricCards" :key="metric.label" class="commerce-metric" :class="`tone-${metric.tone}`"><div><span>{{ metric.label }}</span><component :is="metric.icon" :size="16" /></div><strong>{{ metric.value }}</strong><small><i v-if="metric.live"></i><span>{{ metric.detail }}</span><em v-if="!metric.live">SAMPLE</em></small></article></div>

      <!-- Escrow Delivery Operations & Live History Panel (MOVED UP ONE GRID - right under metrics) -->
      <section class="commerce-panel escrow-dashboard-panel">
        <header class="commerce-panel-heading">
          <div>
            <div class="escrow-badge-row">
              <span class="escrow-demo-badge"><ShieldCheck :size="12" /> {{ isKhmer ? 'សេវាធានាប្រាក់ និងការដឹកជញ្ជូន Escrow' : 'BAKONG ESCROW & DELIVERY SERVICE' }}</span>
              <span class="sample-chip">{{ isKhmer ? 'ទិន្នន័យផ្ទាល់ពីប្រព័ន្ធ' : 'LIVE DELIVERY AUDIT' }}</span>
            </div>
            <h3>{{ isKhmer ? 'ប្រវត្តិនៃការដឹកជញ្ជូន និងការទប់ប្រាក់ Escrow' : 'Escrow Delivery & Custody History' }}</h3>
            <p>{{ isKhmer ? 'តាមដានការទប់ប្រាក់ កាលកំណត់ត្រួតពិនិត្យរបស់អ្នកទិញ និងស្ថានភាពដឹកជញ្ជូនជាក់ស្តែង។' : 'Live order holds, dispatch countdowns, buyer inspection windows, and release history.' }}</p>
          </div>
          <div class="escrow-header-actions">
            <button type="button" class="workspace-button" :disabled="escrowActionBusy" @click="emit('refresh')">
              <RefreshCw :size="13" :class="{ 'spin-icon': escrowActionBusy }" /> {{ isKhmer ? 'ផ្ទុកឡើងវិញ' : 'Refresh' }}
            </button>
          </div>
        </header>

        <!-- 5 KPI Escrow Summary Cards matching Desk -->
        <div class="escrow-kpi-grid">
          <article v-for="item in escrowSummary" :key="item.label" class="escrow-kpi-card" :class="`tone-${item.tone}`">
            <div class="escrow-kpi-header">
              <span class="escrow-kpi-title"><component :is="item.icon" :size="13" /> {{ item.label }}</span>
              <span class="escrow-kpi-sub">{{ item.sub }}</span>
            </div>
            <strong class="escrow-kpi-num">{{ item.value }}</strong>
            <small class="escrow-kpi-detail">{{ item.detail }}</small>
          </article>
        </div>

        <!-- Filter pills & Search toolbar -->
        <div class="escrow-controls-bar">
          <div class="escrow-filter-pills">
            <button
              v-for="pill in [
                { id: 'all', label: isKhmer ? 'ទាំងអស់' : 'All Escrows' },
                { id: 'INITIATED', label: 'INITIATED' },
                { id: 'FUNDS_LOCKED', label: 'FUNDS_LOCKED' },
                { id: 'DISPATCHED', label: 'DISPATCHED' },
                { id: 'RELEASED', label: 'RELEASED' },
                { id: 'DISPUTED', label: 'DISPUTED' },
                { id: 'REFUNDED', label: 'REFUNDED' }
              ]"
              :key="pill.id"
              type="button"
              class="escrow-pill-btn"
              :class="{ active: escrowFilter === pill.id }"
              @click="escrowFilter = pill.id"
            >
              {{ pill.label }}
            </button>
          </div>
          <div class="escrow-search-box">
            <Search :size="13" />
            <input
              v-model="escrowSearch"
              type="text"
              :placeholder="isKhmer ? 'ស្វែងរកតាមលេខកូដ, លេខទូរស័ព្ទ, hash...' : 'Filter by Order #, phone, hash...'"
            />
          </div>
        </div>

        <!-- Escrow Delivery Records Table -->
        <div class="table-scroll escrow-table-wrap">
          <table class="commerce-table escrow-dash-table">
            <thead>
              <tr>
                <th>{{ isKhmer ? 'លេខបញ្ជាទិញ' : 'ORDER NUMBER' }}</th>
                <th>{{ isKhmer ? 'អតិថិជន' : 'CUSTOMER' }}</th>
                <th>{{ isKhmer ? 'ចំនួនទឹកប្រាក់' : 'AMOUNT' }}</th>
                <th>{{ isKhmer ? 'ស្ថានភាព ESCROW' : 'ESCROW STATUS' }}</th>
                <th>BAKONG MD5</th>
                <th>{{ isKhmer ? 'វិធីទូទាត់' : 'PAYMENT METHOD' }}</th>
                <th>{{ isKhmer ? 'កាលបរិច្ឆេទ' : 'CREATED' }}</th>
                <th class="text-right">{{ isKhmer ? 'សកម្មភាព' : 'ACTIONS' }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="e in filteredEscrows" :key="e.id">
                <td>
                  <strong>{{ e.order.orderNumber }}</strong>
                  <small>{{ e.order.items?.length || 1 }} {{ isKhmer ? 'ទំនិញ' : 'items' }}</small>
                </td>
                <td>
                  <span>{{ e.order.customerName }}</span>
                  <small class="text-muted">{{ e.order.customerPhone || '—' }}</small>
                </td>
                <td>
                  <strong>{{ money(Number(e.amount)) }}</strong>
                </td>
                <td>
                  <span class="escrow-status-pill" :class="`status-${e.status.toLowerCase()}`">
                    <i></i> {{ e.status }}
                  </span>
                </td>
                <td>
                  <code v-if="e.bakongMd5" class="code-sm">{{ e.bakongMd5.slice(0, 10) }}...</code>
                  <span v-else class="text-muted">—</span>
                </td>
                <td>
                  <span>{{ e.order.paymentMethod.replace(/_/g, ' ') }}</span>
                </td>
                <td>
                  <span class="date-sm">{{ formatEscrowDate(e.createdAt) }}</span>
                </td>
                <td class="text-right">
                  <div class="escrow-row-actions">
                    <button
                      v-if="e.status === 'FUNDS_LOCKED'"
                      type="button"
                      class="btn-dash-action btn-dash-manage"
                      title="Dispatch order and start buyer inspection window"
                      @click="openDispatchModal(e)"
                    >
                      <Send :size="11" /> Dispatch
                    </button>
                    <button
                      v-else-if="e.status === 'DISPUTED'"
                      type="button"
                      class="btn-dash-action btn-dash-dispute"
                      title="Arbitrate dispute"
                      @click="openResolveModal(e)"
                    >
                      <Scale :size="11" /> Arbitrate
                    </button>
                    <RouterLink :to="'/escrow/' + e.order.orderNumber" target="_blank" class="btn-dash-action" title="View escrow vault tracker">
                      <ExternalLink :size="11" /> Vault
                    </RouterLink>
                  </div>
                </td>
              </tr>
              <tr v-if="!filteredEscrows.length">
                <td colspan="8" class="empty-row">
                  {{ isKhmer ? 'មិនមានកំណត់ត្រា Escrow ត្រូវនឹងតម្រងនេះទេ។' : 'No escrow records found matching criteria.' }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- Revenue Breakdown Strip (integrated from Sales & Revenue) -->
      <section class="commerce-panel revenue-breakdown-panel">
        <header class="commerce-panel-heading">
          <div>
            <div class="revenue-heading-badge">
              <span class="sample-chip">{{ isKhmer ? 'ចំណូល និងការទូទាត់' : 'REVENUE & SETTLEMENTS' }}</span>
            </div>
            <h3>{{ isKhmer ? 'ការបែងចែកចំណូល និងការទូទាត់សរុប' : 'Revenue Breakdown & Net Settlements' }}</h3>
            <p>{{ isKhmer ? 'ចំណូលសរុប ការបញ្ចុះតម្លៃ ការសងប្រាក់ត្រឡប់ និងចំណូលសុទ្ធ។' : 'Gross sales volume, active coupon discounts, processed refunds, shipping fees, and net revenue.' }}</p>
          </div>
        </header>
        <div class="revenue-summary-grid">
          <article v-for="item in demoRevenueBreakdown" :key="item.label" class="revenue-summary-item" :class="{ 'revenue-net': item.label === 'Net revenue' }">
            <span>{{ isKhmer ? (item.label === 'Gross revenue' ? 'ចំណូលសរុប' : item.label === 'Discounts' ? 'ការបញ្ចុះតម្លៃ' : item.label === 'Refunds' ? 'ការសងប្រាក់' : item.label === 'Shipping fees' ? 'ថ្លៃដឹកជញ្ជូន' : 'ចំណូលសុទ្ធ') : item.label }}</span>
            <strong :class="item.amount < 0 ? 'negative-amount' : ''">{{ money(item.amount) }}</strong>
            <small>{{ item.change }}</small>
          </article>
        </div>
      </section>

      <!-- Dashboard Charts placed below the Escrow and Revenue Breakdown panels -->
      <div class="dashboard-charts">
        <section class="commerce-panel sales-panel">
          <header class="commerce-panel-heading">
            <div>
              <h3>{{ isKhmer ? 'និន្នាការការលក់ និងការបញ្ជាទិញ' : 'Sales & order trend' }}</h3>
              <p>{{ range }} · {{ isKhmer ? 'ក្រាបសាកល្បង' : 'Sample analytics' }}</p>
            </div>
            <div class="sales-panel-top-controls">
              <div class="sales-filters">
                <select v-model="salesCategoryFilter" aria-label="Filter revenue by category">
                  <option value="all">{{ isKhmer ? 'គ្រប់ប្រភេទ' : 'All categories' }}</option>
                  <option value="Home & living">Home & living</option>
                  <option value="Accessories">Accessories</option>
                  <option value="Beauty & care">Beauty & care</option>
                </select>
                <select v-model="salesPaymentFilter" aria-label="Filter revenue by payment method">
                  <option value="all">{{ isKhmer ? 'គ្រប់វិធីទូទាត់' : 'All payment methods' }}</option>
                  <option value="Cash on delivery">Cash on delivery</option>
                  <option value="Bakong KHQR">Bakong KHQR</option>
                </select>
              </div>
              <div class="chart-legend">
                <span><i class="legend-revenue"></i>{{ isKhmer ? 'ការលក់' : 'Sales' }}</span>
                <span><i class="legend-orders"></i>{{ isKhmer ? 'ការបញ្ជាទិញ' : 'Orders' }}</span>
              </div>
            </div>
          </header>
          <div class="sales-chart">
            <div class="chart-y-labels"><span>$1.5k</span><span>$1k</span><span>$500</span><span>$0</span></div>
            <div class="chart-columns">
              <div v-for="point in demoSalesTrend" :key="point.day" class="sales-column">
                <div class="sales-bars">
                  <span class="revenue-bar" :style="{ height: `${point.sales / maxSales * 100}%` }" :title="money(point.sales)"></span>
                  <span class="orders-bar" :style="{ height: `${point.orders / 40 * 100}%` }" :title="`${point.orders} orders`"></span>
                </div>
                <small>{{ point.day }}</small>
              </div>
            </div>
          </div>
        </section>
        <section class="commerce-panel category-panel">
          <header class="commerce-panel-heading">
            <div>
              <h3>{{ isKhmer ? 'ចំណូលតាមប្រភេទ' : 'Revenue by category' }}</h3>
              <p>{{ isKhmer ? 'ចំណែកនៃចំណូលសាកល្បង' : 'Share of sample revenue' }}</p>
            </div>
            <Tag :size="16" />
          </header>
          <div class="category-bars">
            <div v-for="category in demoCategoryRevenue" :key="category.name" class="category-bar-row">
              <div>
                <span>{{ category.name }}</span>
                <strong>{{ category.value }}%</strong>
              </div>
              <div class="category-track">
                <i :class="`category-${category.color}`" :style="{ width: `${category.value}%` }"></i>
              </div>
              <small>{{ money(category.amount) }}</small>
            </div>
          </div>
        </section>
      </div>
      <div class="dashboard-bottom"><section class="commerce-panel top-products-panel"><header class="commerce-panel-heading"><div><h3>{{ isKhmer ? 'ទំនិញលក់ដាច់' : 'Top-selling products' }}</h3><p>{{ isKhmer ? 'ចំនួនលក់ និងចំណូល · សាកល្បង' : 'Units sold & revenue · sample' }}</p></div><button type="button" class="workspace-link" @click="emit('navigate', 'products')">{{ isKhmer ? 'ទំនិញទាំងអស់' : 'All products' }} <ArrowRight :size="13" /></button></header><div class="top-product-list"><article v-for="(product, index) in demoTopProducts" :key="product.sku" class="top-product-row"><span class="product-rank">0{{ index + 1 }}</span><img :src="`https://images.unsplash.com/${product.image}?auto=format&fit=crop&w=100&q=75`" :alt="isKhmer ? product.nameKm : product.nameEn" /><div><strong>{{ isKhmer ? product.nameKm : product.nameEn }}</strong><small>{{ product.sku }} · {{ product.units }} {{ isKhmer ? 'បានលក់' : 'sold' }}</small></div><b>{{ money(product.revenue) }}</b></article></div></section><div class="side-analytics"><section class="commerce-panel customer-growth-panel"><header class="commerce-panel-heading"><div><h3>{{ isKhmer ? 'កំណើនអតិថិជន' : 'Customer growth' }}</h3><p>{{ isKhmer ? 'អតិថិជនថ្មី · សាកល្បង' : 'New customers · sample' }}</p></div><Users :size="16" /></header><div class="growth-chart"><div v-for="point in demoCustomerGrowth" :key="point.month" class="growth-column"><i :style="{ height: `${point.customers / maxGrowth * 100}%` }"></i><small>{{ point.month }}</small></div></div></section><section class="commerce-panel payment-mix-panel"><header class="commerce-panel-heading"><div><h3>{{ isKhmer ? 'វិធីទូទាត់' : 'Payment methods' }}</h3><p>{{ isKhmer ? 'ការបែងចែកសាកល្បង' : 'Sample distribution' }}</p></div><CreditCard :size="16" /></header><div v-for="method in demoPaymentMethods" :key="method.name" class="payment-mix-row"><span><i :class="`category-${method.color}`"></i>{{ method.name }}</span><strong>{{ method.value }}%</strong></div></section></div></div>
      <div class="dashboard-footer-note"><Activity :size="13" />{{ isKhmer ? 'ចំនួនសរុបពីហាងទាញចេញពី API។ ក្រាប និងទិន្នន័យដែលមានស្លាក SAMPLE ជាឧទាហរណ៍ប៉ុណ្ណោះ។' : 'Store totals come from the live API. Charts and figures marked SAMPLE are illustrative only.' }}</div>
    </template>

    <template v-else-if="section === 'inventory'">
      <div class="inventory-kpis"><article><span>{{ isKhmer ? 'ទំនិញសរុប' : 'Catalog items' }}</span><strong>{{ products.length }}</strong></article><article><span>{{ isKhmer ? 'ស្តុកទាប' : 'Low stock' }}</span><strong class="warning-value">{{ lowStockProducts.length }}</strong></article><article><span>{{ isKhmer ? 'អស់ស្តុក' : 'Out of stock' }}</span><strong class="critical-value">{{ outOfStockProducts.length }}</strong></article><label><span>{{ isKhmer ? 'កម្រិតស្តុកទាប' : 'Low-stock threshold' }}</span><input v-model.number="minStock" type="number" min="1" max="100" /></label></div>
      <section class="commerce-panel module-table-panel"><header class="commerce-panel-heading"><div><h3>{{ isKhmer ? 'ស្តុកបច្ចុប្បន្ន' : 'Current stock' }}</h3><p>{{ isKhmer ? 'ទិន្នន័យកាតាឡុកផ្ទាល់' : 'Live catalog values' }}</p></div><button class="workspace-button" type="button" @click="emit('navigate', 'products')"><Boxes :size="14" />{{ isKhmer ? 'កែទំនិញ' : 'Edit products' }}</button></header><div class="module-toolbar"><label><Search :size="14" /><input v-model="search" :placeholder="isKhmer ? 'ស្វែងរកទំនិញ...' : 'Search products...'" /></label><select v-model="inventoryFilter" aria-label="Filter inventory"><option value="all">{{ isKhmer ? 'ស្តុកទាំងអស់' : 'All stock' }}</option><option value="low">{{ isKhmer ? 'ស្តុកទាប' : 'Low stock' }}</option><option value="out">{{ isKhmer ? 'អស់ស្តុក' : 'Out of stock' }}</option><option value="healthy">{{ isKhmer ? 'ស្តុកគ្រប់គ្រាន់' : 'Healthy stock' }}</option></select></div><div class="table-scroll"><table class="commerce-table"><thead><tr><th>{{ isKhmer ? 'ទំនិញ' : 'Product' }}</th><th>SKU</th><th>{{ isKhmer ? 'ប្រភេទ' : 'Category' }}</th><th>{{ isKhmer ? 'តម្លៃ' : 'Price' }}</th><th>{{ isKhmer ? 'ស្តុក' : 'On hand' }}</th><th>{{ isKhmer ? 'ស្ថានភាព' : 'Status' }}</th></tr></thead><tbody><tr v-for="product in filteredInventory" :key="product.id"><td><div class="module-product-cell"><img v-if="product.images[0]" :src="product.images[0]" :alt="''" /><span><strong>{{ isKhmer ? product.nameKm : product.nameEn }}</strong><small>{{ product.isActive === false ? (isKhmer ? 'បានបិទ' : 'Inactive') : (isKhmer ? 'សកម្ម' : 'Active') }}</small></span></div></td><td class="code-cell">{{ product.sku }}</td><td>{{ product.category }}</td><td>{{ money(product.price) }}</td><td><strong>{{ product.stock }}</strong></td><td><span class="inventory-state" :class="product.stock <= 0 ? 'critical' : product.stock <= minStock ? 'warning' : 'healthy'"><i></i>{{ product.stock <= 0 ? (isKhmer ? 'អស់ស្តុក' : 'Out of stock') : product.stock <= minStock ? (isKhmer ? 'ស្តុកទាប' : 'Low stock') : (isKhmer ? 'គ្រប់គ្រាន់' : 'In stock') }}</span></td></tr><tr v-if="!filteredInventory.length"><td colspan="6" class="empty-row">{{ isKhmer ? 'មិនមានទំនិញដែលត្រូវគ្នាទេ។' : 'No matching products.' }}</td></tr></tbody></table></div></section>
      <section class="commerce-panel module-table-panel movement-panel"><header class="commerce-panel-heading"><div><h3>{{ isKhmer ? 'ចលនាស្តុកថ្មីៗ' : 'Recent stock movements' }}</h3><p>{{ isKhmer ? 'ប្រវត្តិសាកល្បង · មិនបានរក្សាទុកនៅម៉ាស៊ីនមេ' : 'Sample history · not persisted to the server' }}</p></div><span class="sample-chip">SAMPLE</span></header><div class="table-scroll"><table class="commerce-table"><thead><tr><th>{{ isKhmer ? 'ទំនិញ' : 'Product' }}</th><th>{{ isKhmer ? 'ការផ្លាស់ប្តូរ' : 'Change' }}</th><th>{{ isKhmer ? 'មូលហេតុ' : 'Reason' }}</th><th>{{ isKhmer ? 'អ្នកធ្វើ' : 'Actor' }}</th><th>{{ isKhmer ? 'ពេលវេលា' : 'Time' }}</th></tr></thead><tbody><tr v-for="movement in demoInventoryMovements" :key="movement.id"><td><strong>{{ movement.product }}</strong><small>{{ movement.sku }}</small></td><td><span class="movement-change" :class="movement.change > 0 ? 'positive' : 'negative'">{{ movement.change > 0 ? '+' : '' }}{{ movement.change }}</span></td><td>{{ movement.reason }}</td><td>{{ movement.actor }}</td><td>{{ movement.time }}</td></tr></tbody></table></div></section>
    </template>

    <template v-else-if="section === 'payments'">
      <div class="payment-callout"><Banknote :size="18" /><span><strong>{{ isKhmer ? 'វិធីបង់ប្រាក់ផ្ទាល់' : 'Live methods: Cash on Delivery + dynamic KHQR' }}</strong><small>{{ isKhmer ? 'QR និងស្ថានភាពបង់ប្រាក់ត្រូវបានបង្កើត និងផ្ទៀងផ្ទាត់តាម API ខាងក្រោយ។' : 'QR generation and payment verification are handled by the configured backend gateway.' }}</small></span><span class="live-chip">LIVE</span></div>
      <div class="payment-method-grid"><article v-for="method in demoPaymentMethods" :key="method.name" class="commerce-panel method-card"><span class="method-icon"><CreditCard :size="17" /></span><div><strong>{{ method.name }}</strong><small>{{ method.name === 'Cash on delivery' ? (isKhmer ? 'បានកំណត់រចនាសម្ព័ន្ធ' : 'Configured') : method.name.startsWith('Bakong KHQR') ? (isKhmer ? 'QR ថ្មីតាមការបញ្ជាទិញ' : 'Dynamic per-order QR') : (isKhmer ? 'មិនទាន់ភ្ជាប់' : 'Not integrated') }}</small></div><span class="method-share">{{ method.value }}%<small>SAMPLE</small></span></article></div>
      <section class="commerce-panel module-table-panel"><header class="commerce-panel-heading"><div><h3>{{ isKhmer ? 'ការទូទាត់តាមការបញ្ជាទិញ' : 'Order payments' }}</h3><p>{{ isKhmer ? 'ទិន្នន័យការបញ្ជាទិញផ្ទាល់' : 'Live order records · no credentials shown' }}</p></div><select v-model="paymentFilter" aria-label="Filter payment status"><option value="all">{{ isKhmer ? 'ស្ថានភាពទាំងអស់' : 'All statuses' }}</option><option value="PENDING">Pending</option><option value="PAID">Paid</option><option value="FAILED">Failed</option><option value="REFUNDED">Refunded</option></select></header><div class="table-scroll"><table class="commerce-table"><thead><tr><th>Transaction</th><th>{{ isKhmer ? 'ការបញ្ជាទិញ' : 'Order' }}</th><th>{{ isKhmer ? 'អតិថិជន' : 'Customer' }}</th><th>{{ isKhmer ? 'ចំនួនទឹកប្រាក់' : 'Amount' }}</th><th>{{ isKhmer ? 'វិធីទូទាត់' : 'Method' }}</th><th>{{ isKhmer ? 'ស្ថានភាព' : 'Status' }}</th><th>{{ isKhmer ? 'កាលបរិច្ឆេទ' : 'Date' }}</th></tr></thead><tbody><tr v-for="order in filteredPayments.slice(0, 12)" :key="order.id"><td class="code-cell">{{ order.payment?.providerRef || 'COD · —' }}</td><td><strong>{{ order.orderNumber }}</strong></td><td>{{ order.customerName }}</td><td><strong>{{ money(Number(order.total)) }}</strong></td><td>{{ order.payment?.method || 'CASH_ON_DELIVERY' }}</td><td><span class="inventory-state" :class="(order.payment?.status || 'PENDING').toLowerCase()"><i></i>{{ order.payment?.status || 'PENDING' }}</span></td><td>{{ new Date(order.createdAt).toLocaleDateString(isKhmer ? 'km-KH' : 'en-US') }}</td></tr><tr v-if="!filteredPayments.length"><td colspan="7" class="empty-row">{{ isKhmer ? 'មិនមានប្រតិបត្តិការទេ។' : 'No matching payments.' }}</td></tr></tbody></table></div></section>
    </template>

    <template v-else-if="section === 'discounts'">
      <div class="module-action-row"><p>{{ isKhmer ? 'បង្កើត និងតាមដានការផ្តល់ជូន · ទិន្នន័យសាកល្បង' : 'Create and track offers · sample data only' }}</p><button class="workspace-button workspace-primary" type="button" @click="showCouponForm = true"><Plus :size="14" />{{ isKhmer ? 'បង្កើតគូប៉ុង' : 'Create coupon' }}</button></div>
      <section class="commerce-panel module-table-panel"><div class="table-scroll"><table class="commerce-table"><thead><tr><th>{{ isKhmer ? 'កូដ' : 'Code' }}</th><th>{{ isKhmer ? 'ការបញ្ចុះ' : 'Discount' }}</th><th>{{ isKhmer ? 'វិសាលភាព' : 'Scope' }}</th><th>{{ isKhmer ? 'កាលបរិច្ឆេទ' : 'Dates' }}</th><th>{{ isKhmer ? 'ការប្រើប្រាស់' : 'Usage' }}</th><th>{{ isKhmer ? 'ស្ថានភាព' : 'Status' }}</th></tr></thead><tbody><tr v-for="coupon in coupons" :key="coupon.code"><td><span class="coupon-code"><Tag :size="13" />{{ coupon.code }}</span></td><td><strong>{{ coupon.discount }}</strong></td><td>{{ coupon.scope }}</td><td>{{ coupon.starts }} – {{ coupon.ends }}</td><td>{{ coupon.uses }}</td><td><span class="inventory-state" :class="coupon.status === 'Active' ? 'healthy' : 'neutral'"><i></i>{{ coupon.status }}</span></td></tr></tbody></table></div></section>
      <div class="discount-note"><BadgePercent :size="16" /><span>{{ isKhmer ? 'ការគ្រប់គ្រងគូប៉ុងតាម API មិនទាន់មានទេ។ ការបង្កើតនៅទីនេះជាទិន្នន័យសាកល្បង។' : 'Coupon APIs are not configured. Creating a coupon here only adds a local sample record.' }}</span></div>
    </template>

    <template v-else-if="section === 'shipping'">
      <div class="shipping-summary"><article><Truck :size="16" /><span><strong>18</strong>{{ isKhmer ? 'កំពុងដឹក' : 'In transit' }}</span></article><article><Package :size="16" /><span><strong>7</strong>{{ isKhmer ? 'កំពុងរៀបចំ' : 'Preparing' }}</span></article><article><PackageCheck :size="16" /><span><strong>42</strong>{{ isKhmer ? 'បានដឹកជញ្ជូន' : 'Delivered this week' }}</span></article><article><Clock3 :size="16" /><span><strong>2.1 days</strong>{{ isKhmer ? 'ពេលដឹកជញ្ជូនមធ្យម' : 'Average delivery · sample' }}</span></article></div>
      <section class="commerce-panel module-table-panel"><header class="commerce-panel-heading"><div><h3>{{ isKhmer ? 'ការដឹកជញ្ជូនថ្មីៗ' : 'Recent shipments' }}</h3><p>{{ isKhmer ? 'ព័ត៌មានក្រុមហ៊ុន និងតាមដានជាគំរូ' : 'Carrier and tracking information are sample records' }}</p></div><Filter :size="16" /></header><div class="table-scroll"><table class="commerce-table"><thead><tr><th>{{ isKhmer ? 'ការបញ្ជាទិញ' : 'Order' }}</th><th>{{ isKhmer ? 'អតិថិជន' : 'Customer' }}</th><th>{{ isKhmer ? 'ក្រុមហ៊ុន' : 'Carrier' }}</th><th>{{ isKhmer ? 'លេខតាមដាន' : 'Tracking number' }}</th><th>{{ isKhmer ? 'តំបន់' : 'Zone' }}</th><th>{{ isKhmer ? 'ETA' : 'ETA' }}</th><th>{{ isKhmer ? 'ស្ថានភាព' : 'Status' }}</th></tr></thead><tbody><tr v-for="shipment in demoShipping" :key="shipment.order"><td><strong>{{ shipment.order }}</strong></td><td>{{ shipment.customer }}</td><td>{{ shipment.provider }}</td><td class="code-cell">{{ shipment.tracking }}</td><td>{{ shipment.zone }}</td><td>{{ shipment.eta }}</td><td><span class="inventory-state" :class="shipment.status === 'Delivered' ? 'healthy' : 'warning'"><i></i>{{ shipment.status }}</span></td></tr></tbody></table></div></section>
      <section class="commerce-panel zones-panel"><div><Truck :size="16" /><strong>{{ isKhmer ? 'តំបន់ និងថ្លៃដឹកជញ្ជូន' : 'Delivery zones & rates' }}</strong></div><span>Phnom Penh · $2.00</span><span>Provincial cities · $3.50</span><span>Remote areas · $5.00</span><small>SAMPLE SHIPPING CONFIGURATION</small></section>
    </template>

    <template v-else-if="section === 'reviews'">
      <div class="review-kpis"><article><span>{{ isKhmer ? 'កំពុងរង់ចាំ' : 'Pending review' }}</span><strong>{{ reviews.filter((review) => review.status === 'Pending').length }}</strong></article><article><span>{{ isKhmer ? 'បានរាយការណ៍' : 'Reported' }}</span><strong class="critical-value">{{ reviews.filter((review) => review.status === 'Reported').length }}</strong></article><article><span>{{ isKhmer ? 'ពិន្ទុមធ្យម' : 'Average rating' }}</span><strong>4.7 <Star :size="15" fill="currentColor" /></strong></article><div class="review-filters"><select v-model="reviewFilter" aria-label="Filter review status"><option value="all">{{ isKhmer ? 'ស្ថានភាពទាំងអស់' : 'All statuses' }}</option><option>Pending</option><option>Approved</option><option>Rejected</option><option>Reported</option></select><select v-model="reviewRating" aria-label="Filter by rating"><option value="all">{{ isKhmer ? 'ពិន្ទុទាំងអស់' : 'All ratings' }}</option><option value="5">5 stars</option><option value="4">4 stars</option><option value="3">3 stars</option><option value="2">2 stars</option><option value="1">1 star</option></select></div></div>
      <div class="review-list"><article v-for="review in filteredReviews" :key="review.id" class="commerce-panel review-card"><div class="review-avatar">{{ review.customer.split(' ').map((part) => part[0]).join('') }}</div><div class="review-copy"><header><div><strong>{{ review.customer }}</strong><small>{{ review.product }} · {{ review.date }}</small></div><span class="review-rating"><Star v-for="star in 5" :key="star" :size="12" :fill="star <= review.rating ? 'currentColor' : 'none'" />{{ review.rating }}</span></header><p>{{ review.text }}</p><span class="inventory-state" :class="review.status === 'Approved' ? 'healthy' : review.status === 'Reported' ? 'critical' : 'warning'"><i></i>{{ review.status }}</span></div><div v-if="review.status === 'Pending' || review.status === 'Reported'" class="review-actions"><button type="button" class="approve-review" @click="moderateReview(review, 'Approved')"><Check :size="13" />{{ isKhmer ? 'អនុម័ត' : 'Approve' }}</button><button type="button" class="reject-review" @click="moderateReview(review, 'Rejected')"><X :size="13" />{{ isKhmer ? 'បដិសេធ' : 'Reject' }}</button></div></article><div v-if="!filteredReviews.length" class="commerce-panel empty-module">{{ isKhmer ? 'មិនមានការវាយតម្លៃទេ។' : 'No reviews match these filters.' }}</div></div>
    </template>

    <template v-else-if="section === 'notifications'">
      <div class="module-action-row"><p>{{ isKhmer ? `${unreadCount} ការជូនដំណឹងមិនទាន់អាន` : `${unreadCount} unread notifications` }}</p><button class="workspace-button" type="button" @click="markAllRead"><Check :size="14" />{{ isKhmer ? 'សម្គាល់ថាអានទាំងអស់' : 'Mark all as read' }}</button></div><div class="notification-list"><article v-for="notification in notifications" :key="notification.id" class="commerce-panel notification-row" :class="{ unread: !notification.read }"><span class="notification-icon" :class="`notice-${notification.kind.toLowerCase()}`"><ShoppingBag v-if="notification.kind === 'Order'" :size="16" /><Banknote v-else-if="notification.kind === 'Payment'" :size="16" /><Boxes v-else-if="notification.kind === 'Inventory'" :size="16" /><Users v-else-if="notification.kind === 'Customer'" :size="16" /><Star v-else-if="notification.kind === 'Review'" :size="16" /><Activity v-else :size="16" /></span><div><strong>{{ notification.title }}</strong><p>{{ notification.description }}</p><small>{{ notification.id }} · {{ notification.time }}</small></div><span v-if="!notification.read" class="unread-dot" aria-label="Unread"></span><button v-if="!notification.read" class="workspace-link" type="button" @click="markRead(notification.id)">{{ isKhmer ? 'អាន' : 'Mark read' }}</button><Check v-else class="read-check" :size="15" /></article></div>
    </template>

    <template v-else-if="section === 'reports'">
      <div class="report-intro"><FileText :size="20" /><div><strong>{{ isKhmer ? 'របាយការណ៍ និងនាំចេញ' : 'Reports & exports' }} <span class="sample-chip">SAMPLE</span></strong><p>{{ isKhmer ? 'ឯកសារ CSV ខាងក្រោមមានទិន្នន័យសាកល្បងប៉ុណ្ណោះ។' : 'CSV files below contain sample metadata only, never live customer records.' }}</p></div></div><div class="report-grid"><article v-for="report in ['Sales report', 'Order report', 'Product report', 'Inventory report', 'Customer report', 'Revenue report', 'Payment report']" :key="report" class="commerce-panel report-card"><span class="report-icon"><FileText :size="17" /></span><div><strong>{{ isKhmer ? report.replace(' report', '') : report }}</strong><small>{{ isKhmer ? 'បច្ចុប្បន្នភាព · សាកល្បង' : 'Updated today · sample' }}</small></div><button type="button" :aria-label="`Download ${report} sample CSV`" @click="exportSampleReport(report)"><Download :size="15" /></button></article></div><div class="report-permission-note"><Wallet :size="15" /><span>{{ isKhmer ? 'ការនាំចេញទិន្នន័យផ្ទាល់ និង PDF ត្រូវការការអនុញ្ញាត API និងសេវាបង្កើតរបាយការណ៍។' : 'Live exports and PDF generation require a permission-checked server reporting API.' }}</span></div>
    </template>

    <template v-else>
      <div class="settings-preview"><section class="commerce-panel store-settings"><header><span class="settings-icon"><Bell :size="16" /></span><div><strong>{{ isKhmer ? 'ការជូនដំណឹងហាង' : 'Store notifications' }}</strong><small>{{ isKhmer ? 'ចំណូលចិត្តក្នុង browser នេះប៉ុណ្ណោះ' : 'Preference preview in this browser only' }}</small></div></header><label class="setting-control"><span><strong>{{ isKhmer ? 'ជូនដំណឹងពេលមានការបញ្ជាទិញថ្មី' : 'Notify on new orders' }}</strong><small>{{ isKhmer ? 'ទិន្នន័យសាកល្បង' : 'Local preview only' }}</small></span><input v-model="storeNotifications" type="checkbox" /></label><label class="setting-control"><span><strong>{{ isKhmer ? 'រក្សាទុកទំនិញដែលអស់ស្តុក' : 'Auto-archive out-of-stock items' }}</strong><small>{{ isKhmer ? 'មិនធ្វើបច្ចុប្បន្នភាព server' : 'Does not change server catalog' }}</small></span><input v-model="autoArchive" type="checkbox" /></label></section><section class="commerce-panel store-settings"><header><span class="settings-icon"><Package :size="16" /></span><div><strong>{{ isKhmer ? 'ការកំណត់សារពើភ័ណ្ឌ' : 'Inventory preferences' }}</strong><small>{{ isKhmer ? 'តម្លៃកម្រិតទាបសម្រាប់ dashboard' : 'Dashboard low-stock threshold' }}</small></div></header><label class="setting-control"><span><strong>{{ isKhmer ? 'ព្រមានពេលស្តុកដល់' : 'Alert when stock reaches' }}</strong><small>{{ isKhmer ? 'ចំនួនឯកតា' : 'Units' }}</small></span><input v-model.number="minStock" type="number" min="1" max="100" /></label><div class="settings-caveat"><Activity :size="15" />{{ isKhmer ? 'ការកំណត់នេះជាចំណូលចិត្ត UI។ គោលការណ៍ហាងត្រូវរក្សាទុកតាម API ដែលមានការអនុញ្ញាត។' : 'These are UI preferences. Production store policies must be saved through authorized APIs.' }}</div></section></div>
    </template>

    <div v-if="showCouponForm" class="commerce-modal-backdrop" @click.self="showCouponForm = false"><form class="commerce-modal" @submit.prevent="createCoupon"><header><div><span class="workspace-kicker">SAMPLE COUPON</span><h3>{{ isKhmer ? 'បង្កើតគូប៉ុង' : 'Create coupon' }}</h3></div><button type="button" aria-label="Close" @click="showCouponForm = false"><X :size="17" /></button></header><label>{{ isKhmer ? 'កូដគូប៉ុង' : 'Coupon code' }}<input v-model.trim="couponCode" required maxlength="20" placeholder="e.g. WELCOME10" /></label><div class="coupon-input-row"><label>{{ isKhmer ? 'ប្រភេទបញ្ចុះ' : 'Discount type' }}<select v-model="couponType"><option value="percent">Percentage</option><option value="fixed">Fixed amount</option></select></label><label>{{ isKhmer ? 'តម្លៃ' : 'Value' }}<input v-model="couponValue" type="number" min="1" max="100" required /></label></div><p>{{ isKhmer ? 'គូប៉ុងនេះនឹងត្រូវបានបន្ថែមទៅក្នុងទិន្នន័យសាកល្បងក្នុង browser ប៉ុណ្ណោះ។' : 'This coupon is added to local sample data only.' }}</p><button class="workspace-button workspace-primary" type="submit"><Plus :size="14" />{{ isKhmer ? 'បង្កើតគូប៉ុងសាកល្បង' : 'Create sample coupon' }}</button></form></div>

    <!-- Escrow Dispatch Modal -->
    <div v-if="showDispatchModal && selectedEscrow" class="commerce-modal-backdrop" @click.self="showDispatchModal = false">
      <form class="commerce-modal" @submit.prevent="confirmDispatch">
        <header>
          <div>
            <span class="workspace-kicker">DISPATCH ESCROW ORDER</span>
            <h3>{{ selectedEscrow.order.orderNumber }}</h3>
          </div>
          <button type="button" aria-label="Close" @click="showDispatchModal = false"><X :size="17" /></button>
        </header>
        <p>
          {{ isKhmer ? 'អតិថិជន:' : 'Customer:' }} <strong>{{ selectedEscrow.order.customerName }}</strong> ({{ selectedEscrow.order.customerPhone || '—' }})<br />
          {{ isKhmer ? 'ចំនួនប្រាក់ Escrow:' : 'Hold Amount:' }} <strong>{{ money(Number(selectedEscrow.amount)) }}</strong>
        </p>
        <label>
          {{ isKhmer ? 'រយៈពេលត្រួតពិនិត្យរបស់អ្នកទិញ (ថ្ងៃ)' : 'Buyer inspection window (days)' }}
          <input v-model.number="dispatchInspectionDays" type="number" min="1" max="30" required />
          <small class="text-muted">{{ isKhmer ? 'រាប់ថយក្រោយចាប់ផ្តើមបន្ទាប់ពីការបញ្ជាទិញត្រូវបានសម្គាល់ថាបានដឹកជញ្ជូន។' : 'Countdown begins after order is marked dispatched.' }}</small>
        </label>
        <div class="modal-action-buttons">
          <button type="button" class="workspace-button" @click="showDispatchModal = false">{{ isKhmer ? 'បោះបង់' : 'Cancel' }}</button>
          <button class="workspace-button workspace-primary" type="submit" :disabled="escrowActionBusy">
            <Send :size="13" /> {{ escrowActionBusy ? (isKhmer ? 'កំពុងដំណើរការ...' : 'Dispatching...') : (isKhmer ? 'បញ្ជាក់ការដឹកជញ្ជូន' : 'Confirm Dispatch') }}
          </button>
        </div>
      </form>
    </div>

    <!-- Escrow Resolve Dispute Modal -->
    <div v-if="showResolveModal && selectedEscrow" class="commerce-modal-backdrop" @click.self="showResolveModal = false">
      <form class="commerce-modal" @submit.prevent="confirmResolve">
        <header>
          <div>
            <span class="workspace-kicker">ESCROW DISPUTE ARBITRATION</span>
            <h3>{{ selectedEscrow.order.orderNumber }}</h3>
          </div>
          <button type="button" aria-label="Close" @click="showResolveModal = false"><X :size="17" /></button>
        </header>
        <p>
          {{ isKhmer ? 'ចំនួនទឹកប្រាក់សរុប:' : 'Order Total:' }} <strong>{{ money(Number(selectedEscrow.amount)) }}</strong><br />
          {{ isKhmer ? 'អតិថិជន:' : 'Customer:' }} <strong>{{ selectedEscrow.order.customerName }}</strong>
        </p>
        <label>
          {{ isKhmer ? 'ដំណោះស្រាយទំនាស់' : 'Arbitration Decision' }}
          <select v-model="disputeResolution" required>
            <option value="RELEASE_TO_SELLER">{{ isKhmer ? 'បញ្ចេញប្រាក់ទៅអ្នកលក់ (Release to Seller)' : 'Release Funds to Seller (Fulfill payout)' }}</option>
            <option value="REFUND_TO_BUYER">{{ isKhmer ? 'សងប្រាក់ទៅអ្នកទិញវិញ (Refund to Buyer)' : 'Refund Funds to Buyer (Return payment)' }}</option>
          </select>
        </label>
        <label>
          {{ isKhmer ? 'កំណត់សម្គាល់ការដោះស្រាយ' : 'Arbitration notes / reason' }}
          <textarea v-model.trim="disputeNotes" rows="3" :placeholder="isKhmer ? 'បញ្ចូលកំណត់ត្រាភស្តុតាង ឬការស្រាវជ្រាវ...' : 'Enter findings, merchant communication, or evidence review notes...'" required></textarea>
        </label>
        <div class="modal-action-buttons">
          <button type="button" class="workspace-button" @click="showResolveModal = false">{{ isKhmer ? 'បោះបង់' : 'Cancel' }}</button>
          <button class="workspace-button workspace-primary" type="submit" :disabled="escrowActionBusy">
            <Scale :size="13" /> {{ escrowActionBusy ? (isKhmer ? 'កំពុងដោះស្រាយ...' : 'Resolving...') : (isKhmer ? 'បញ្ជាក់ការសម្រេច' : 'Confirm Arbitration') }}
          </button>
        </div>
      </form>
    </div>
  </section>
</template>

<style scoped>
.commerce-workspace { --cw-bg: #111815; --cw-panel: #1a241e; --cw-raised: #202b24; --cw-border: #35443b; --cw-text: #f2f5ef; --cw-soft: #c3cec5; --cw-muted: #93a198; --cw-accent: #e5c76a; --cw-green: #8bc89c; --cw-yellow: #e3bf69; --cw-red: #f09283; color: var(--cw-text); font-family: Inter, 'Noto Sans Khmer', sans-serif; }
.commerce-workspace.commerce-light { --cw-bg: #f2f5f2; --cw-panel: #ffffff; --cw-raised: #e8eee9; --cw-border: #d6dfd8; --cw-text: #24332a; --cw-soft: #526258; --cw-muted: #718078; --cw-accent: #8e6a17; --cw-green: #287b43; --cw-yellow: #916c0a; --cw-red: #ad4237; }.commerce-light .tone-red { border-color: #e4c8c3; }.commerce-light .revenue-summary-item.revenue-net { background: #edf6ef; }.commerce-light .notification-row.unread { background: #f3f7f3; }.commerce-light .payment-callout, .commerce-light .discount-note, .commerce-light .report-permission-note, .commerce-light .settings-caveat { border-color: #ddcf9c; color: #6a5520; background: #fbf7e9; }.commerce-light .payment-callout strong { color: #574513; }.commerce-light .payment-callout small { color: #6a5520; }.commerce-light .commerce-modal { color: var(--cw-text); background: #fff; }
.workspace-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; margin: 4px 0 17px; }.workspace-kicker { color: var(--cw-muted); font-size: 8px; font-weight: 700; letter-spacing: 1.1px; }.workspace-heading h2 { margin: 5px 0 4px; color: var(--cw-text); font-size: 22px; font-weight: 600; line-height: 1.3; }.workspace-heading p, .module-action-row p { margin: 0; color: var(--cw-muted); font-size: 10px; line-height: 1.6; }.workspace-heading-actions { display: flex; align-items: center; gap: 8px; }.workspace-heading-actions select { height: 32px; border: 1px solid var(--cw-border); border-radius: 3px; padding: 0 8px; color: var(--cw-soft); background: var(--cw-panel); font-size: 9px; }.data-origin { display: inline-flex; align-items: center; gap: 6px; border: 1px solid #4a5a4e; border-radius: 3px; padding: 6px 8px; color: var(--cw-soft); font-size: 8px; font-weight: 600; white-space: nowrap; }.data-origin i { width: 6px; height: 6px; border-radius: 50%; background: var(--cw-yellow); }.workspace-icon-button { display: grid; width: 31px; height: 31px; place-items: center; border: 1px solid var(--cw-border); border-radius: 3px; color: var(--cw-soft); background: var(--cw-panel); cursor: pointer; }
.commerce-metrics { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 9px; }.commerce-metric { min-width: 0; border: 1px solid var(--cw-border); padding: 11px 12px; background: var(--cw-panel); }.commerce-metric > div { display: flex; align-items: center; justify-content: space-between; gap: 7px; color: var(--cw-muted); font-size: 9px; }.commerce-metric > div svg { color: var(--tone-color, var(--cw-accent)); }.commerce-metric strong { display: block; overflow: hidden; margin-top: 11px; color: var(--cw-text); font-size: 19px; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }.commerce-metric small { display: flex; align-items: center; gap: 5px; margin-top: 5px; color: var(--cw-muted); font-size: 8px; }.commerce-metric small i { width: 5px; height: 5px; border-radius: 50%; background: var(--cw-green); }.commerce-metric small em { color: var(--cw-yellow); font-size: 7px; font-style: normal; font-weight: 700; letter-spacing: .4px; }.tone-green { --tone-color: var(--cw-green); }.tone-blue { --tone-color: #90b8db; }.tone-gold { --tone-color: var(--cw-yellow); }.tone-red { --tone-color: var(--cw-red); border-color: #573b36; }
.dashboard-charts { display: grid; grid-template-columns: minmax(0, 1.45fr) minmax(250px, .75fr); gap: 11px; margin-top: 11px; }.commerce-panel { min-width: 0; border: 1px solid var(--cw-border); background: var(--cw-panel); }.sales-panel, .category-panel { padding: 14px; }.commerce-panel-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }.commerce-panel-heading h3 { margin: 0; color: var(--cw-text); font-size: 11px; font-weight: 600; }.commerce-panel-heading p { margin: 4px 0 0; color: var(--cw-muted); font-size: 8px; line-height: 1.5; }.commerce-panel-heading > svg { color: var(--cw-muted); }.chart-legend { display: flex; align-items: center; gap: 10px; color: var(--cw-muted); font-size: 8px; }.chart-legend span { display: flex; align-items: center; gap: 4px; }.chart-legend i { width: 7px; height: 7px; border-radius: 2px; }.legend-revenue { background: #83b991; }.legend-orders { background: #dfbe66; }
.sales-chart { display: grid; height: 154px; grid-template-columns: 34px minmax(0, 1fr); margin-top: 11px; }.chart-y-labels { display: flex; flex-direction: column; justify-content: space-between; padding: 0 5px 18px 0; color: var(--cw-muted); font-size: 7px; text-align: right; }.chart-columns { display: flex; align-items: stretch; justify-content: space-around; gap: 9px; border-bottom: 1px solid var(--cw-border); background-image: linear-gradient(to bottom, transparent 32%, var(--cw-border) 32.5%, transparent 33%, transparent 65%, var(--cw-border) 65.5%, transparent 66%); }.sales-column { display: flex; min-width: 17px; flex: 1; flex-direction: column; align-items: center; justify-content: flex-end; gap: 5px; }.sales-bars { display: flex; width: min(38px, 78%); height: calc(100% - 17px); align-items: flex-end; justify-content: center; gap: 3px; }.sales-bars span { width: 9px; min-height: 3px; border-radius: 2px 2px 0 0; }.revenue-bar { background: #83b991; }.orders-bar { background: #dfbe66; }.sales-column small { color: var(--cw-muted); font-size: 7px; }
.category-bars { display: grid; gap: 12px; margin-top: 18px; }.category-bar-row > div:first-child { display: flex; justify-content: space-between; gap: 8px; color: var(--cw-soft); font-size: 8px; }.category-bar-row strong { color: var(--cw-text); font-size: 8px; }.category-track { height: 5px; overflow: hidden; margin-top: 5px; border-radius: 4px; background: var(--cw-raised); }.category-track i { display: block; height: 100%; border-radius: inherit; }.category-bar-row > small { display: block; margin-top: 3px; color: var(--cw-muted); font-size: 7px; }.category-sage, .category-sage i { background: #83b991; }.category-gold, .category-gold i { background: #dfbe66; }.category-blue, .category-blue i { background: #83a9cb; }.category-clay, .category-clay i { background: #d98d71; }
.dashboard-bottom { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(240px, .85fr); gap: 11px; margin-top: 11px; }.top-products-panel { padding: 14px; }.workspace-link { display: inline-flex; align-items: center; gap: 5px; border: 0; padding: 3px 0; color: var(--cw-accent); background: transparent; cursor: pointer; font-size: 8px; font-weight: 600; white-space: nowrap; }.top-product-list { margin-top: 8px; }.top-product-row { display: grid; min-height: 50px; grid-template-columns: 20px 36px minmax(0, 1fr) auto; align-items: center; gap: 8px; border-bottom: 1px solid var(--cw-border); }.top-product-row:last-child { border-bottom: 0; }.product-rank { color: var(--cw-muted); font-size: 8px; }.top-product-row img { width: 34px; height: 34px; object-fit: cover; background: var(--cw-raised); }.top-product-row > div { min-width: 0; }.top-product-row strong, .top-product-row small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }.top-product-row strong { color: var(--cw-text); font-size: 8px; font-weight: 600; }.top-product-row small { margin-top: 4px; color: var(--cw-muted); font-size: 7px; }.top-product-row b { color: var(--cw-text); font-size: 9px; font-weight: 600; }.side-analytics { display: grid; gap: 11px; }.customer-growth-panel, .payment-mix-panel { padding: 13px; }.growth-chart { display: flex; height: 74px; align-items: flex-end; justify-content: space-around; gap: 9px; margin-top: 10px; border-bottom: 1px solid var(--cw-border); }.growth-column { display: flex; height: 100%; flex: 1; flex-direction: column; align-items: center; justify-content: flex-end; gap: 4px; }.growth-column i { width: min(19px, 70%); min-height: 3px; border-radius: 2px 2px 0 0; background: #83a9cb; }.growth-column small { color: var(--cw-muted); font-size: 7px; }.payment-mix-panel { display: grid; gap: 8px; }.payment-mix-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; color: var(--cw-soft); font-size: 8px; }.payment-mix-row > span { display: flex; align-items: center; gap: 6px; }.payment-mix-row i { width: 6px; height: 6px; border-radius: 50%; }.payment-mix-row strong { color: var(--cw-text); font-size: 8px; }.dashboard-footer-note { display: flex; align-items: flex-start; gap: 7px; margin-top: 10px; color: var(--cw-muted); font-size: 8px; line-height: 1.5; }.dashboard-footer-note svg { flex: 0 0 auto; color: var(--cw-yellow); }
.inventory-kpis, .review-kpis { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)) minmax(200px, 1.3fr); gap: 9px; margin-bottom: 11px; }.inventory-kpis > article, .review-kpis > article { display: flex; flex-direction: column; gap: 6px; border: 1px solid var(--cw-border); padding: 12px; background: var(--cw-panel); }.inventory-kpis > article > span, .review-kpis > article > span { color: var(--cw-muted); font-size: 8px; }.inventory-kpis > article > strong, .review-kpis > article > strong { color: var(--cw-text); font-size: 17px; }.warning-value { color: var(--cw-yellow) !important; }.critical-value { color: var(--cw-red) !important; }.review-kpis > article > strong { display: flex; align-items: center; gap: 5px; }.review-kpis > article > strong svg { color: var(--cw-yellow); }.inventory-kpis label { display: flex; align-items: center; justify-content: space-between; gap: 8px; border: 1px solid var(--cw-border); padding: 10px; color: var(--cw-muted); background: var(--cw-panel); font-size: 8px; }.inventory-kpis label input { width: 55px; height: 29px; border: 1px solid var(--cw-border); border-radius: 3px; padding: 0 6px; color: var(--cw-text); background: var(--cw-bg); font-size: 9px; }.module-table-panel { margin-top: 11px; padding: 13px; }.module-table-panel > .commerce-panel-heading { margin-bottom: 9px; }.module-toolbar { display: flex; gap: 8px; padding: 8px 0; }.module-toolbar label { display: flex; height: 32px; min-width: 160px; flex: 1; align-items: center; gap: 7px; border: 1px solid var(--cw-border); padding: 0 8px; color: var(--cw-muted); background: var(--cw-bg); }.module-toolbar input { width: 100%; border: 0; outline: 0; color: var(--cw-text); background: transparent; font-size: 9px; }.module-toolbar select, .commerce-panel-heading select, .review-filters select { height: 32px; border: 1px solid var(--cw-border); border-radius: 3px; padding: 0 8px; color: var(--cw-soft); background: var(--cw-bg); font-size: 8px; }.commerce-table { width: 100%; border-collapse: collapse; text-align: left; white-space: nowrap; }.commerce-table th { border-top: 1px solid var(--cw-border); border-bottom: 1px solid var(--cw-border); padding: 9px 8px; color: var(--cw-muted); font-size: 8px; font-weight: 600; }.commerce-table td { border-bottom: 1px solid var(--cw-border); padding: 9px 8px; color: var(--cw-soft); font-size: 8px; }.commerce-table tbody tr:last-child td { border-bottom: 0; }.commerce-table td > strong, .commerce-table td > small { display: block; }.commerce-table td > strong { color: var(--cw-text); font-size: 8px; }.commerce-table td > small { margin-top: 3px; color: var(--cw-muted); font-size: 7px; }.module-product-cell { display: flex; align-items: center; gap: 8px; }.module-product-cell img { width: 32px; height: 32px; object-fit: cover; }.module-product-cell strong, .module-product-cell small { display: block; }.module-product-cell strong { max-width: 220px; overflow: hidden; color: var(--cw-text); font-size: 8px; text-overflow: ellipsis; white-space: nowrap; }.module-product-cell small { margin-top: 3px; color: var(--cw-muted); font-size: 7px; }.code-cell { color: #d6c47d !important; font-family: 'DM Mono', Consolas, monospace; font-size: 8px !important; }.inventory-state { display: inline-flex; align-items: center; gap: 5px; color: var(--cw-soft); font-size: 8px; }.inventory-state i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }.inventory-state.healthy { color: var(--cw-green); }.inventory-state.warning { color: var(--cw-yellow); }.inventory-state.critical { color: var(--cw-red); }.inventory-state.pending { color: var(--cw-yellow); }.inventory-state.paid { color: var(--cw-green); }.inventory-state.failed, .inventory-state.refunded { color: var(--cw-red); }.inventory-state.neutral { color: var(--cw-muted); }.empty-row { padding: 22px !important; color: var(--cw-muted) !important; text-align: center; }.movement-panel .commerce-panel-heading { margin-bottom: 2px; }.sample-chip { display: inline-flex; align-items: center; border: 1px solid #726239; border-radius: 2px; padding: 3px 5px; color: var(--cw-yellow); font-size: 7px; font-weight: 700; letter-spacing: .5px; }.movement-change { font-weight: 700; }.movement-change.positive { color: var(--cw-green); }.movement-change.negative { color: var(--cw-red); }.workspace-button { display: inline-flex; min-height: 32px; align-items: center; justify-content: center; gap: 6px; border: 1px solid var(--cw-border); border-radius: 3px; padding: 0 10px; color: var(--cw-soft); background: var(--cw-panel); cursor: pointer; font-size: 8px; font-weight: 600; white-space: nowrap; }.workspace-button:hover { background: var(--cw-raised); }.workspace-primary { border-color: #d7bd67; color: #1c2119; background: var(--cw-accent); }.workspace-primary:hover { background: #f0d985; }
.revenue-summary-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; }.revenue-summary-item { display: flex; flex-direction: column; gap: 6px; border: 1px solid var(--cw-border); padding: 11px; background: var(--cw-panel); }.revenue-summary-item > span, .revenue-summary-item small { color: var(--cw-muted); font-size: 8px; }.revenue-summary-item strong { color: var(--cw-text); font-size: 15px; }.revenue-summary-item .negative-amount { color: var(--cw-red); }.revenue-summary-item.revenue-net { border-color: #607951; background: #202c23; }.revenue-net strong { color: var(--cw-green); }.analytics-sales { margin-top: 10px; }.large-chart { height: 210px; }.sales-filters { display: flex; gap: 6px; }.sales-insights { grid-template-columns: repeat(2, minmax(0, 1fr)); }.sales-insights .category-panel { min-height: 180px; }
.payment-callout { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; border: 1px solid #6d5b31; padding: 11px; color: var(--cw-yellow); background: #302b1f; }.payment-callout > span:nth-child(2) { display: flex; min-width: 0; flex: 1; flex-direction: column; gap: 4px; }.payment-callout strong { color: #f0dfa5; font-size: 9px; }.payment-callout small { color: #c8bb91; font-size: 8px; line-height: 1.4; }.live-chip { border: 1px solid #3c694d; border-radius: 2px; padding: 4px 5px; color: var(--cw-green); font-size: 7px; font-weight: 700; }.payment-method-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }.method-card { display: flex; min-width: 0; align-items: center; gap: 8px; padding: 10px; }.method-icon { display: grid; width: 31px; height: 31px; flex: 0 0 auto; place-items: center; color: var(--cw-accent); background: var(--cw-raised); }.method-card > div { display: flex; min-width: 0; flex: 1; flex-direction: column; gap: 4px; }.method-card > div strong { overflow: hidden; color: var(--cw-text); font-size: 8px; text-overflow: ellipsis; white-space: nowrap; }.method-card > div small { color: var(--cw-muted); font-size: 7px; }.method-share { color: var(--cw-soft); font-size: 9px; text-align: right; }.method-share small { display: block; margin-top: 3px; color: var(--cw-yellow); font-size: 6px; }.payment-method-grid + .module-table-panel { margin-top: 10px; }
.module-action-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 10px; }.coupon-code { display: inline-flex; align-items: center; gap: 5px; color: var(--cw-accent); font-family: 'DM Mono', Consolas, monospace; font-size: 8px; font-weight: 700; }.discount-note, .report-permission-note, .settings-caveat { display: flex; align-items: flex-start; gap: 8px; margin-top: 10px; border: 1px solid var(--cw-border); padding: 10px; color: var(--cw-muted); background: var(--cw-panel); font-size: 8px; line-height: 1.5; }.discount-note svg, .report-permission-note svg, .settings-caveat svg { flex: 0 0 auto; color: var(--cw-yellow); }.shipping-summary { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }.shipping-summary article { display: flex; align-items: center; gap: 9px; border: 1px solid var(--cw-border); padding: 11px; color: var(--cw-accent); background: var(--cw-panel); }.shipping-summary article > span { display: flex; flex-direction: column; gap: 3px; color: var(--cw-muted); font-size: 7px; }.shipping-summary article strong { color: var(--cw-text); font-size: 13px; }.zones-panel { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 18px; margin-top: 10px; padding: 11px; color: var(--cw-soft); font-size: 8px; }.zones-panel > div { display: flex; align-items: center; gap: 7px; color: var(--cw-text); }.zones-panel > div svg { color: var(--cw-accent); }.zones-panel > small { margin-left: auto; color: var(--cw-yellow); font-size: 7px; font-weight: 700; }
.review-filters { display: flex; align-items: center; gap: 6px; }.review-list { display: grid; gap: 8px; }.review-card { display: flex; align-items: flex-start; gap: 10px; padding: 12px; }.review-avatar { display: grid; width: 31px; height: 31px; flex: 0 0 auto; place-items: center; border-radius: 50%; color: var(--cw-soft); background: #314437; font-size: 8px; font-weight: 700; }.review-copy { min-width: 0; flex: 1; }.review-copy > header { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }.review-copy > header > div { display: flex; flex-direction: column; gap: 4px; }.review-copy > header strong { color: var(--cw-text); font-size: 9px; }.review-copy > header small, .review-copy > p { color: var(--cw-muted); font-size: 8px; }.review-copy > p { margin: 8px 0; color: var(--cw-soft); line-height: 1.5; }.review-rating { display: inline-flex; align-items: center; gap: 2px; color: var(--cw-yellow); font-size: 8px; }.review-rating svg { width: 10px; height: 10px; }.review-rating svg:nth-of-type(n+4) { color: #728075; }.review-actions { display: flex; align-items: center; gap: 5px; }.review-actions button { display: inline-flex; min-height: 29px; align-items: center; gap: 4px; border: 1px solid var(--cw-border); border-radius: 3px; padding: 0 7px; background: transparent; cursor: pointer; font-size: 7px; }.approve-review { color: var(--cw-green); }.reject-review { color: var(--cw-red); }.empty-module { padding: 22px; color: var(--cw-muted); text-align: center; }
.review-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)) auto; align-items: stretch; margin-bottom: 10px; }.review-filters { border: 1px solid var(--cw-border); padding: 8px; background: var(--cw-panel); }.notification-list { display: grid; gap: 7px; }.notification-row { display: flex; align-items: center; gap: 10px; padding: 11px; }.notification-row.unread { border-left: 2px solid var(--cw-accent); background: #202a23; }.notification-icon { display: grid; width: 33px; height: 33px; flex: 0 0 auto; place-items: center; color: var(--cw-soft); background: var(--cw-raised); }.notice-order { color: var(--cw-green); }.notice-payment { color: #89b7dd; }.notice-inventory { color: var(--cw-yellow); }.notice-customer { color: #a3a0df; }.notice-review { color: #e0ad69; }.notice-security { color: var(--cw-red); }.notification-row > div { min-width: 0; flex: 1; }.notification-row > div strong { color: var(--cw-text); font-size: 9px; }.notification-row p { margin: 3px 0; color: var(--cw-soft); font-size: 8px; }.notification-row small { color: var(--cw-muted); font-size: 7px; }.unread-dot { width: 6px; height: 6px; flex: 0 0 auto; border-radius: 50%; background: var(--cw-accent); }.read-check { flex: 0 0 auto; color: var(--cw-green); }
.report-intro { display: flex; align-items: center; gap: 10px; border: 1px solid var(--cw-border); padding: 13px; color: var(--cw-accent); background: var(--cw-panel); }.report-intro > div strong { display: flex; align-items: center; gap: 7px; color: var(--cw-text); font-size: 10px; }.report-intro p { margin: 5px 0 0; color: var(--cw-muted); font-size: 8px; }.report-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-top: 10px; }.report-card { display: flex; align-items: center; gap: 9px; padding: 11px; }.report-icon { display: grid; width: 31px; height: 31px; flex: 0 0 auto; place-items: center; color: var(--cw-accent); background: var(--cw-raised); }.report-card > div { min-width: 0; flex: 1; }.report-card strong, .report-card small { display: block; }.report-card strong { color: var(--cw-text); font-size: 8px; }.report-card small { margin-top: 4px; color: var(--cw-muted); font-size: 7px; }.report-card button { display: grid; width: 28px; height: 28px; flex: 0 0 auto; place-items: center; border: 1px solid var(--cw-border); border-radius: 3px; color: var(--cw-soft); background: transparent; cursor: pointer; }.report-card button:hover { color: var(--cw-accent); background: var(--cw-raised); }.report-permission-note { border-color: #665a37; color: #d8c989; background: #2c281e; }
.settings-preview { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }.store-settings { padding: 14px; }.store-settings > header { display: flex; align-items: center; gap: 9px; border-bottom: 1px solid var(--cw-border); padding-bottom: 12px; }.settings-icon { display: grid; width: 30px; height: 30px; place-items: center; color: var(--cw-accent); background: var(--cw-raised); }.store-settings > header > div { display: flex; flex-direction: column; gap: 3px; }.store-settings > header strong { color: var(--cw-text); font-size: 9px; }.store-settings > header small { color: var(--cw-muted); font-size: 8px; }.setting-control { display: flex; min-height: 52px; align-items: center; justify-content: space-between; gap: 12px; border-bottom: 1px solid var(--cw-border); padding: 8px 0; }.setting-control > span { display: flex; flex-direction: column; gap: 4px; }.setting-control strong { color: var(--cw-text); font-size: 8px; }.setting-control small { color: var(--cw-muted); font-size: 7px; }.setting-control input[type='checkbox'] { width: 16px; height: 16px; accent-color: #83b991; }.setting-control input[type='number'] { width: 58px; height: 29px; border: 1px solid var(--cw-border); border-radius: 3px; padding: 0 6px; color: var(--cw-text); background: var(--cw-bg); font-size: 9px; }.settings-caveat { margin-top: 12px; border-color: #665a37; color: #d8c989; background: #2c281e; }
.commerce-modal-backdrop { position: fixed; z-index: 40; inset: 0; display: grid; place-items: center; overflow-y: auto; padding: 16px; background: #090d0bd9; }.commerce-modal { width: min(390px, 100%); border: 1px solid var(--cw-border); padding: 18px; color: var(--cw-text); background: #18221c; box-shadow: 0 18px 65px #0008; }.commerce-modal > header { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 15px; }.commerce-modal h3 { margin: 5px 0 0; font-size: 16px; }.commerce-modal header button { display: grid; width: 29px; height: 29px; place-items: center; border: 1px solid var(--cw-border); color: var(--cw-soft); background: transparent; cursor: pointer; }.commerce-modal > label, .coupon-input-row label { display: flex; flex-direction: column; gap: 6px; color: var(--cw-soft); font-size: 8px; }.commerce-modal input, .commerce-modal select { min-height: 35px; border: 1px solid var(--cw-border); border-radius: 3px; padding: 0 8px; color: var(--cw-text); background: var(--cw-bg); font-size: 9px; }.coupon-input-row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 10px; }.commerce-modal > p { color: var(--cw-muted); font-size: 8px; line-height: 1.5; }
.workspace-toast { position: fixed; z-index: 90; right: 20px; bottom: 20px; display: flex; align-items: center; gap: 7px; max-width: min(360px, calc(100vw - 30px)); border: 1px solid #4b684e; padding: 10px 13px; color: #c8e2c8; background: #1c3022; box-shadow: 0 8px 22px #0005; font-size: 9px; }.workspace-toast svg { flex: 0 0 auto; }.workspace-toast-enter-active, .workspace-toast-leave-active { transition: opacity .16s ease, transform .16s ease; }.workspace-toast-enter-from, .workspace-toast-leave-to { opacity: 0; transform: translateY(6px); }
.revenue-breakdown-panel { margin-top: 11px; padding: 14px; }
.revenue-heading-badge { display: flex; align-items: center; gap: 7px; margin-bottom: 5px; }
.sales-panel-top-controls { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.escrow-dashboard-panel { margin-top: 11px; padding: 14px; }
.escrow-badge-row { display: flex; align-items: center; gap: 7px; margin-bottom: 5px; }
.escrow-demo-badge { display: inline-flex; align-items: center; gap: 5px; border: 1px solid #3c694d; border-radius: 3px; padding: 3px 6px; color: var(--cw-green); font-size: 7.5px; font-weight: 700; letter-spacing: 0.5px; background: #1a2c20; }
.commerce-light .escrow-demo-badge { background: #eaf5ec; border-color: #8ac39a; color: #216d3a; }
.escrow-kpi-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 9px; margin: 12px 0 14px; }
.escrow-kpi-card { display: flex; flex-direction: column; gap: 4px; border: 1px solid var(--cw-border); border-radius: 4px; padding: 11px 12px; background: var(--cw-bg); }
.escrow-kpi-header { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.escrow-kpi-title { display: inline-flex; align-items: center; gap: 5px; color: var(--cw-muted); font-size: 8px; font-weight: 700; letter-spacing: 0.5px; text-transform: uppercase; }
.escrow-kpi-sub { color: var(--cw-accent); font-size: 8px; font-weight: 600; }
.escrow-kpi-num { font-size: 19px; font-weight: 700; color: var(--cw-text); margin-top: 4px; }
.escrow-kpi-card.tone-green .escrow-kpi-num { color: var(--cw-green); }
.escrow-kpi-card.tone-blue .escrow-kpi-num { color: #83a9cb; }
.escrow-kpi-card.tone-red .escrow-kpi-num { color: var(--cw-red); }
.escrow-kpi-card.tone-gold .escrow-kpi-num { color: var(--cw-yellow); }
.escrow-kpi-card.tone-purple .escrow-kpi-num { color: #b69eed; }
.escrow-kpi-detail { color: var(--cw-muted); font-size: 7.5px; }
.escrow-table-wrap { margin-top: 10px; border-top: 1px solid var(--cw-border); }
.escrow-dash-table th, .escrow-dash-table td { padding: 9px 8px; font-size: 8.5px; }
.escrow-status-pill { display: inline-flex; align-items: center; gap: 5px; padding: 3px 8px; border-radius: 999px; font-size: 8.5px; font-weight: 700; }
.escrow-status-pill i { width: 5px; height: 5px; border-radius: 50%; background: currentColor; }
.escrow-status-pill.status-initiated { background: #3b3318; color: #f2cb57; }
.escrow-status-pill.status-funds_locked { background: #163622; color: #72cf8f; }
.escrow-status-pill.status-dispatched { background: #143542; color: #6ec0dc; }
.escrow-status-pill.status-released { background: #2a2046; color: #b69eed; }
.escrow-status-pill.status-disputed { background: #3f1917; color: #f48074; }
.escrow-status-pill.status-refunded { background: #351a44; color: #d698f2; }
.commerce-light .escrow-status-pill.status-initiated { background: #fdf6d8; color: #856404; }
.commerce-light .escrow-status-pill.status-funds_locked { background: #e2f5e8; color: #1e7e34; }
.commerce-light .escrow-status-pill.status-dispatched { background: #e0f2f9; color: #117a8b; }
.commerce-light .escrow-status-pill.status-released { background: #e7e3f8; color: #5a3ba1; }
.commerce-light .escrow-status-pill.status-disputed { background: #fbe6e6; color: #b92b27; }
.commerce-light .escrow-status-pill.status-refunded { background: #eedef5; color: #6f42c1; }
.escrow-row-actions { display: inline-flex; align-items: center; justify-content: flex-end; gap: 5px; }
.btn-dash-action { display: inline-flex; align-items: center; gap: 4px; border: 1px solid var(--cw-border); border-radius: 3px; padding: 4px 7px; color: var(--cw-soft); background: var(--cw-bg); font-size: 7.5px; font-weight: 600; text-decoration: none; cursor: pointer; white-space: nowrap; }
.btn-dash-action:hover { color: var(--cw-text); border-color: var(--cw-soft); }
.btn-dash-manage { color: #17211a; background: var(--cw-accent); border-color: #d7bd67; }
.btn-dash-manage:hover { background: #f0d985; }
.btn-dash-dispute { background: #3f1917; color: #f48074; border-color: #5c2724; }
.btn-dash-dispute:hover { background: #542220; }
.commerce-light .btn-dash-dispute { background: #fbe6e6; color: #b92b27; border-color: #f0c3c3; }
.spin-icon { animation: spin 1s linear infinite; }
@keyframes spin { 100% { transform: rotate(360deg); } }
.escrow-controls-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin: 10px 0 12px; }
.escrow-filter-pills { display: flex; flex-wrap: wrap; gap: 6px; }
.escrow-pill-btn { border: 1px solid var(--cw-border); border-radius: 999px; padding: 4px 10px; font-size: 8px; font-weight: 600; color: var(--cw-soft); background: var(--cw-panel); cursor: pointer; transition: all 0.15s ease; }
.escrow-pill-btn:hover { border-color: var(--cw-soft); color: var(--cw-text); }
.escrow-pill-btn.active { background: var(--cw-accent); color: #17211a; border-color: #d7bd67; font-weight: 700; }
.escrow-search-box { display: flex; align-items: center; gap: 6px; border: 1px solid var(--cw-border); border-radius: 3px; padding: 0 8px; background: var(--cw-bg); min-height: 29px; min-width: 220px; }
.escrow-search-box input { border: 0; outline: 0; background: transparent; color: var(--cw-text); font-size: 8.5px; width: 100%; }
.modal-action-buttons { display: flex; justify-content: flex-end; gap: 8px; margin-top: 14px; }
.commerce-modal textarea { border: 1px solid var(--cw-border); border-radius: 3px; padding: 6px 8px; color: var(--cw-text); background: var(--cw-bg); font-size: 9px; resize: vertical; }
.text-right { text-align: right; }
@media (max-width: 900px) { .escrow-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 1100px) { .commerce-metrics { grid-template-columns: repeat(3, minmax(0, 1fr)); }.dashboard-charts, .dashboard-bottom { grid-template-columns: minmax(0, 1fr); }.side-analytics { grid-template-columns: repeat(2, minmax(0, 1fr)); }.payment-method-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }.report-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 700px) { .workspace-heading { align-items: flex-start; flex-direction: column; }.workspace-heading h2 { font-size: 19px; }.workspace-heading-actions { width: 100%; }.data-origin { max-width: 100%; overflow: hidden; text-overflow: ellipsis; }.workspace-heading-actions select { margin-left: auto; }.commerce-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; }.commerce-metric { padding: 9px; }.commerce-metric > div { font-size: 8px; }.commerce-metric strong { font-size: 17px; }.commerce-metric small { font-size: 7px; }.dashboard-charts, .dashboard-bottom { gap: 8px; margin-top: 8px; }.sales-panel, .category-panel, .top-products-panel { padding: 11px; }.sales-chart { height: 138px; grid-template-columns: 30px minmax(0, 1fr); }.chart-columns { gap: 5px; }.sales-bars { gap: 2px; }.sales-bars span { width: 7px; }.side-analytics { grid-template-columns: 1fr; gap: 8px; }.top-product-row { grid-template-columns: 16px 32px minmax(0, 1fr) auto; gap: 6px; }.top-product-row img { width: 30px; height: 30px; }.top-product-row strong { font-size: 7px; }.top-product-row b { font-size: 8px; }.inventory-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }.inventory-kpis label { grid-column: span 2; }.module-table-panel { padding: 10px; }.module-toolbar { flex-wrap: wrap; }.module-toolbar label { flex-basis: 100%; }.module-toolbar select { flex: 1; }.commerce-table { min-width: 740px; }.revenue-summary-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }.revenue-summary-item.revenue-net { grid-column: span 2; }.sales-filters { flex-wrap: wrap; justify-content: flex-end; }.sales-filters select { max-width: 140px; }.sales-insights { grid-template-columns: 1fr; }.payment-method-grid { grid-template-columns: 1fr 1fr; }.payment-callout { align-items: flex-start; }.payment-callout small { line-height: 1.5; }.shipping-summary { grid-template-columns: repeat(2, minmax(0, 1fr)); }.zones-panel { align-items: flex-start; flex-direction: column; gap: 9px; }.zones-panel > small { margin-left: 0; }.review-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }.review-filters { grid-column: span 2; }.review-card { flex-wrap: wrap; }.review-copy { flex-basis: calc(100% - 44px); }.review-actions { margin-left: 41px; }.report-grid { grid-template-columns: 1fr; }.settings-preview { grid-template-columns: 1fr; }.module-action-row { align-items: flex-start; }.module-action-row .workspace-button { flex: 0 0 auto; }.notification-row { align-items: flex-start; }.notification-row .workspace-link { align-self: center; }.notification-row p { line-height: 1.5; } }
</style>
