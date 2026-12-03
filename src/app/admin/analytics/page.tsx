'use client';

import { useEffect, useMemo, useState } from 'react';
import { db } from '@/lib/firebase';
import { collection, onSnapshot, doc } from 'firebase/firestore';
import { Order } from '@/types';
import { useTranslation } from '@/lib/i18n-context';
import {
  BarChart3,
  Calendar,
  DollarSign,
  TrendingUp,
  ShoppingBag,
  ArrowUpDown,
  Filter,
  RotateCcw,
  LineChart as LineChartIcon,
  Wallet,
  Award,
  CreditCard,
  Eye,
  Users,
  ArrowDownRight,
  ArrowUpRight,
  Search,
  X,
  Globe,
  Smartphone,
  Monitor,
  MapPin,
} from 'lucide-react';

type TimeFilterMode = 'today' | '7d' | 'monthly' | 'yearly' | 'custom' | 'all';
type AmountFilterMode = 'all' | 'lt' | 'gt' | 'between';
type StatusFilterMode = 'paid' | 'all' | 'pending' | 'failed';
type SortMode = 'newest' | 'highest' | 'lowest';
type ChartGranularity = 'daily' | 'monthly' | 'yearly';
type ChartType = 'bar' | 'line';
type ChartMetric = 'revenue' | 'orders' | 'customers';

function getOrderTimestamp(o: Order): number {
  if (typeof o.createdAt === 'number') return o.createdAt;
  const parsed = Date.parse(String(o.createdAt || ''));
  return Number.isNaN(parsed) ? 0 : parsed;
}

function getOrderAmount(o: Order): number {
  return Number(o.amount || o.productPrice || 0) || 0;
}

function getOrderPaymentMethod(o: Order): 'chargily' | 'oneclick' | 'redotpay' | 'binance' {
  if (o.paymentMethod === 'oneclick' || o.oneclickPaymentRef) return 'oneclick';
  if (o.paymentMethod === 'redotpay' || o.redotpayId) return 'redotpay';
  if (o.paymentMethod === 'binance' || o.binanceUid) return 'binance';
  return 'chargily';
}

function formatDateInput(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function AdminAnalyticsPage() {
  const { lang } = useTranslation();
  const isRTL = lang === 'ar';
  const currency = lang === 'ar' ? 'د.ج' : 'DZD';

  const now = useMemo(() => new Date(), []);
  const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const defaultYear = String(now.getFullYear());
  const defaultStart = formatDateInput(new Date(now.getFullYear(), now.getMonth(), 1));
  const defaultEnd = formatDateInput(now);

  const [orders, setOrders] = useState<Order[]>([]);
  const [visitStats, setVisitStats] = useState<{
    totalVisits: number;
    uniqueVisitors: number;
    redotpayVisits: number;
    devices: Record<string, number>;
    countries: Record<string, number>;
    cities: Record<string, number>;
  }>({
    totalVisits: 0,
    uniqueVisitors: 0,
    redotpayVisits: 0,
    devices: {},
    countries: {},
    cities: {},
  });
  const [activeVisitors, setActiveVisitors] = useState<Array<{ id: string; device?: string; country?: string; city?: string }>>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [timeMode, setTimeMode] = useState<TimeFilterMode>('monthly');
  const [selectedMonth, setSelectedMonth] = useState<string>(defaultMonth);
  const [selectedYear, setSelectedYear] = useState<string>(defaultYear);
  const [customStartDate, setCustomStartDate] = useState<string>(defaultStart);
  const [customEndDate, setCustomEndDate] = useState<string>(defaultEnd);

  const [amountMode, setAmountMode] = useState<AmountFilterMode>('all');
  const [amountThreshold, setAmountThreshold] = useState<string>('5000');
  const [amountMin, setAmountMin] = useState<string>('1000');
  const [amountMax, setAmountMax] = useState<string>('10000');

  const [statusFilter, setStatusFilter] = useState<StatusFilterMode>('paid');
  const [paymentFilter, setPaymentFilter] = useState<string>('all');
  const [operationSelect, setOperationSelect] = useState<string>('all');
  const [operationSearch, setOperationSearch] = useState<string>('');
  const [customerSearch, setCustomerSearch] = useState<string>('');
  const [sortBy, setSortBy] = useState<SortMode>('newest');

  // Chart controls
  const [chartType, setChartType] = useState<ChartType>('bar');
  const [chartMetric, setChartMetric] = useState<ChartMetric>('revenue');
  const [chartGranularity, setChartGranularity] = useState<ChartGranularity>('daily');
  const [hoveredBucketIndex, setHoveredBucketIndex] = useState<number | null>(null);

  useEffect(() => {
    const unsubOrders = onSnapshot(collection(db, 'orders'), (snap) => {
      const list: Order[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...d.data() } as Order));
      setOrders(list);
      setLoading(false);
    });

    const unsubAnalytics = onSnapshot(doc(db, 'analytics', 'global'), (d) => {
      if (d.exists()) {
        const data = d.data();
        setVisitStats({
          totalVisits: data?.totalVisits || 0,
          uniqueVisitors: data?.uniqueVisitors || 0,
          redotpayVisits: data?.redotpayVisits || 0,
          devices: (data?.devices as Record<string, number>) || {},
          countries: (data?.countries as Record<string, number>) || {},
          cities: (data?.cities as Record<string, number>) || {},
        });
      }
    });

    const unsubPresence = onSnapshot(collection(db, 'active_users'), (snap) => {
      const cutoff = Date.now() - 60000;
      const list: Array<{ id: string; device?: string; country?: string; city?: string }> = [];
      snap.forEach((d) => {
        const data = d.data();
        if (Number(data?.lastActive || 0) >= cutoff) {
          list.push({
            id: d.id,
            device: data?.device,
            country: data?.country,
            city: data?.city,
          });
        }
      });
      setActiveVisitors(list);
    });

    return () => {
      unsubOrders();
      unsubAnalytics();
      unsubPresence();
    };
  }, []);

  // Auto-adjust chart granularity when switching time filter for best UX
  const handleTimeModeChange = (mode: TimeFilterMode) => {
    setTimeMode(mode);
    if (mode === 'yearly') setChartGranularity('monthly');
    else if (mode === 'all') setChartGranularity('monthly');
    else setChartGranularity('daily');
  };

  const availableYears = useMemo(() => {
    const years = new Set<string>([String(new Date().getFullYear())]);
    orders.forEach((o) => {
      const ts = getOrderTimestamp(o);
      if (ts > 0) years.add(String(new Date(ts).getFullYear()));
    });
    return Array.from(years).sort((a, b) => Number(b) - Number(a));
  }, [orders]);

  const availableOperations = useMemo(() => {
    const names = new Set<string>();
    orders.forEach((o) => {
      const name = (o.productName || '').trim();
      if (name) names.add(name);
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b, 'ar'));
  }, [orders]);

  // Compute active date boundaries [startTs, endTs]
  const dateRange = useMemo(() => {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    if (timeMode === 'today') {
      return { start: todayStart.getTime(), end: todayEnd.getTime() };
    }
    if (timeMode === '7d') {
      const start = new Date(todayStart);
      start.setDate(start.getDate() - 6);
      return { start: start.getTime(), end: todayEnd.getTime() };
    }
    if (timeMode === 'monthly') {
      const [yStr, mStr] = selectedMonth.split('-');
      const y = Number(yStr) || new Date().getFullYear();
      const m = (Number(mStr) || 1) - 1;
      const start = new Date(y, m, 1, 0, 0, 0, 0);
      const end = new Date(y, m + 1, 0, 23, 59, 59, 999);
      return { start: start.getTime(), end: end.getTime() };
    }
    if (timeMode === 'yearly') {
      const y = Number(selectedYear) || new Date().getFullYear();
      const start = new Date(y, 0, 1, 0, 0, 0, 0);
      const end = new Date(y, 11, 31, 23, 59, 59, 999);
      return { start: start.getTime(), end: end.getTime() };
    }
    if (timeMode === 'custom') {
      const start = customStartDate ? new Date(`${customStartDate}T00:00:00`).getTime() : 0;
      const end = customEndDate ? new Date(`${customEndDate}T23:59:59.999`).getTime() : Date.now();
      return { start, end };
    }
    return { start: 0, end: Number.MAX_SAFE_INTEGER };
  }, [timeMode, selectedMonth, selectedYear, customStartDate, customEndDate]);

  // Filtered Orders
  const filteredOrders = useMemo(() => {
    const threshold = Number(amountThreshold) || 0;
    const minVal = Number(amountMin) || 0;
    const maxVal = Number(amountMax) || Number.MAX_SAFE_INTEGER;

    const list = orders.filter((o) => {
      const ts = getOrderTimestamp(o);
      if (ts < dateRange.start || ts > dateRange.end) return false;

      if (statusFilter !== 'all') {
        if (statusFilter === 'paid' && o.status !== 'paid') return false;
        if (statusFilter === 'pending' && o.status !== 'pending' && o.status !== 'pending_manual_review') return false;
        if (statusFilter === 'failed' && o.status !== 'failed') return false;
      }

      if (paymentFilter !== 'all' && getOrderPaymentMethod(o) !== paymentFilter) return false;

      const opName = (o.productName || '').trim();
      const variantName = (o.selectedVariant?.name || '').trim();
      if (operationSelect !== 'all' && opName !== operationSelect) return false;

      if (operationSearch.trim()) {
        const q = operationSearch.trim().toLowerCase();
        const matchesOp =
          opName.toLowerCase().includes(q) ||
          variantName.toLowerCase().includes(q);
        if (!matchesOp) return false;
      }

      if (customerSearch.trim()) {
        const cq = customerSearch.trim().toLowerCase();
        const custName = (o.customerName || o.userName || '').toLowerCase();
        const custEmail = (o.customerEmail || '').toLowerCase();
        const custPhone = (o.customerPhone || '').toLowerCase();
        if (!custName.includes(cq) && !custEmail.includes(cq) && !custPhone.includes(cq)) return false;
      }

      const amt = getOrderAmount(o);
      if (amountMode === 'lt' && amt >= threshold) return false;
      if (amountMode === 'gt' && amt <= threshold) return false;
      if (amountMode === 'between' && (amt < minVal || amt > maxVal)) return false;

      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'highest') return getOrderAmount(b) - getOrderAmount(a);
      if (sortBy === 'lowest') return getOrderAmount(a) - getOrderAmount(b);
      return getOrderTimestamp(b) - getOrderTimestamp(a);
    });

    return list;
  }, [orders, dateRange, statusFilter, paymentFilter, operationSelect, operationSearch, customerSearch, amountMode, amountThreshold, amountMin, amountMax, sortBy]);

  // Summary KPIs
  const summary = useMemo(() => {
    const count = filteredOrders.length;
    if (count === 0) {
      return { totalRevenue: 0, count: 0, average: 0, highest: 0, lowest: 0 };
    }
    let totalRevenue = 0;
    let highest = -Infinity;
    let lowest = Infinity;

    filteredOrders.forEach((o) => {
      const amt = getOrderAmount(o);
      totalRevenue += amt;
      if (amt > highest) highest = amt;
      if (amt < lowest) lowest = amt;
    });

    return {
      totalRevenue,
      count,
      average: Math.round(totalRevenue / count),
      highest: highest === -Infinity ? 0 : highest,
      lowest: lowest === Infinity ? 0 : lowest,
    };
  }, [filteredOrders]);

  // Chart Buckets based on customizable granularity + active dateRange
  const chartBuckets = useMemo(() => {
    const bucketsMap = new Map<string, { key: string; label: string; revenue: number; orders: number }>();

    const makeKeyAndLabel = (d: Date) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      if (chartGranularity === 'yearly') {
        return { key: `${y}`, label: `${y}` };
      }
      if (chartGranularity === 'monthly') {
        const monthNamesAr = ['جانفي', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان', 'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
        const monthLabel = lang === 'ar' ? `${monthNamesAr[d.getMonth()]} ${y}` : `${y}-${m}`;
        return { key: `${y}-${m}`, label: monthLabel };
      }
      return { key: `${y}-${m}-${day}`, label: `${day}/${m}` };
    };

    // Pre-fill empty continuous buckets for finite ranges so the chart timeline has no gaps
    if (timeMode !== 'all') {
      const startD = new Date(dateRange.start);
      const endD = new Date(Math.min(dateRange.end, Date.now() + 86400000 * 365));

      if (chartGranularity === 'daily') {
        const cur = new Date(startD.getFullYear(), startD.getMonth(), startD.getDate());
        const limitEnd = new Date(endD.getFullYear(), endD.getMonth(), endD.getDate());
        let guard = 0;
        while (cur <= limitEnd && guard < 120) {
          const { key, label } = makeKeyAndLabel(cur);
          if (!bucketsMap.has(key)) bucketsMap.set(key, { key, label, revenue: 0, orders: 0 });
          cur.setDate(cur.getDate() + 1);
          guard++;
        }
      } else if (chartGranularity === 'monthly') {
        const cur = new Date(startD.getFullYear(), startD.getMonth(), 1);
        const limitEnd = new Date(endD.getFullYear(), endD.getMonth(), 1);
        let guard = 0;
        while (cur <= limitEnd && guard < 48) {
          const { key, label } = makeKeyAndLabel(cur);
          if (!bucketsMap.has(key)) bucketsMap.set(key, { key, label, revenue: 0, orders: 0 });
          cur.setMonth(cur.getMonth() + 1);
          guard++;
        }
      } else if (chartGranularity === 'yearly') {
        for (let y = startD.getFullYear(); y <= endD.getFullYear(); y++) {
          const { key, label } = makeKeyAndLabel(new Date(y, 0, 1));
          bucketsMap.set(key, { key, label, revenue: 0, orders: 0 });
        }
      }
    }

    // Populate with filtered orders
    filteredOrders.forEach((o) => {
      const ts = getOrderTimestamp(o);
      if (!ts) return;
      const d = new Date(ts);
      const { key, label } = makeKeyAndLabel(d);
      const existing = bucketsMap.get(key) || { key, label, revenue: 0, orders: 0 };
      existing.revenue += getOrderAmount(o);
      existing.orders += 1;
      bucketsMap.set(key, existing);
    });

    return Array.from(bucketsMap.values()).sort((a, b) => a.key.localeCompare(b.key));
  }, [filteredOrders, chartGranularity, timeMode, dateRange, lang]);

  // Customer Buckets (grouped by customer, sorted by total spent desc)
  const customerBuckets = useMemo(() => {
    const map = new Map<string, { key: string; label: string; email: string; revenue: number; orders: number }>();
    filteredOrders.forEach((o) => {
      const email = (o.customerEmail || '').trim().toLowerCase();
      const name = (o.customerName || o.userName || '').trim();
      const key = email || name || 'unknown';
      const label = name || (email ? email.split('@')[0] : 'عميل');
      const existing = map.get(key) || { key, label, email: o.customerEmail || '', revenue: 0, orders: 0 };
      existing.revenue += getOrderAmount(o);
      existing.orders += 1;
      map.set(key, existing);
    });
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
  }, [filteredOrders]);

  const activeChartBuckets = chartMetric === 'customers' ? customerBuckets : chartBuckets;

  // Top Products & Payment Methods Breakdown
  const topProducts = useMemo(() => {
    const map = new Map<string, { name: string; revenue: number; count: number }>();
    filteredOrders.forEach((o) => {
      const name = o.productName || 'منتج';
      const cur = map.get(name) || { name, revenue: 0, count: 0 };
      cur.revenue += getOrderAmount(o);
      cur.count += 1;
      map.set(name, cur);
    });
    return Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  }, [filteredOrders]);

  const paymentBreakdown = useMemo(() => {
    const methods = [
      { id: 'chargily', label: 'Chargily (الذهبية/CIB)', color: 'bg-emerald-500' },
      { id: 'oneclick', label: 'OneClick', color: 'bg-sky-500' },
      { id: 'redotpay', label: 'RedotPay', color: 'bg-rose-500' },
      { id: 'binance', label: 'Binance Pay', color: 'bg-amber-500' },
    ];
    return methods.map((m) => {
      const matching = filteredOrders.filter((o) => getOrderPaymentMethod(o) === m.id);
      const revenue = matching.reduce((acc, o) => acc + getOrderAmount(o), 0);
      return { ...m, count: matching.length, revenue };
    });
  }, [filteredOrders]);

  const resetAllFilters = () => {
    setTimeMode('monthly');
    setSelectedMonth(defaultMonth);
    setSelectedYear(defaultYear);
    setCustomStartDate(defaultStart);
    setCustomEndDate(defaultEnd);
    setAmountMode('all');
    setAmountThreshold('5000');
    setAmountMin('1000');
    setAmountMax('10000');
    setStatusFilter('paid');
    setPaymentFilter('all');
    setOperationSelect('all');
    setOperationSearch('');
    setCustomerSearch('');
    setSortBy('newest');
    setChartGranularity('daily');
  };

  // Chart geometry helpers
  const maxChartVal = useMemo(() => {
    const vals = activeChartBuckets.map((b) => (chartMetric === 'orders' ? b.orders : b.revenue));
    return Math.max(1, ...vals);
  }, [activeChartBuckets, chartMetric]);

  const inputCls =
    'bg-[var(--admin-bg)] border border-[var(--admin-border)] text-[var(--admin-text)] text-xs sm:text-sm rounded-xl px-3 py-2 focus:outline-none focus:border-emerald-500 transition-colors';

  return (
    <div className="space-y-6 pb-12" dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--admin-border)] pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 flex items-center justify-center shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[var(--admin-text)]">
              الإحصائيات والتقارير المالية
            </h1>
            <p className="text-xs sm:text-sm text-[var(--admin-text-muted)]">
              تحليل المبيعات والطلبات مع فلترة شهرية، سنوية، مخصصة، وفلترة حسب المبالغ
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={resetAllFilters}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-[var(--admin-border)] bg-[var(--admin-card)] text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] hover:border-emerald-500/40 transition-all cursor-pointer self-start sm:self-auto"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>إعادة ضبط الفلاتر</span>
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="bg-[var(--admin-card)] border border-emerald-500/30 rounded-2xl p-4 space-y-1.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-[var(--admin-text-muted)] font-semibold">
            <span>إجمالي المبيعات</span>
            <Wallet className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-lg sm:text-xl font-black text-emerald-500 font-mono">
            {summary.totalRevenue.toLocaleString()} {currency}
          </div>
        </div>

        <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-2xl p-4 space-y-1.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-[var(--admin-text-muted)] font-semibold">
            <span>عدد الطلبات</span>
            <ShoppingBag className="w-4 h-4 text-sky-500" />
          </div>
          <div className="text-lg sm:text-xl font-black text-[var(--admin-text)] font-mono">
            {summary.count.toLocaleString()}
          </div>
        </div>

        <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-2xl p-4 space-y-1.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-[var(--admin-text-muted)] font-semibold">
            <span>متوسط الطلب</span>
            <TrendingUp className="w-4 h-4 text-purple-500" />
          </div>
          <div className="text-lg sm:text-xl font-black text-[var(--admin-text)] font-mono">
            {summary.average.toLocaleString()} {currency}
          </div>
        </div>

        <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-2xl p-4 space-y-1.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-[var(--admin-text-muted)] font-semibold">
            <span>أعلى طلب</span>
            <ArrowUpRight className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-lg sm:text-xl font-black text-amber-500 font-mono">
            {summary.highest.toLocaleString()} {currency}
          </div>
        </div>

        <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-2xl p-4 space-y-1.5 shadow-2xs col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-xs text-[var(--admin-text-muted)] font-semibold">
            <span>أقل طلب</span>
            <ArrowDownRight className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-lg sm:text-xl font-black text-[var(--admin-text)] font-mono">
            {summary.lowest.toLocaleString()} {currency}
          </div>
        </div>
      </div>

      {/* Breakdown: Top Products + Payment Gateways + Store Traffic */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Top Products */}
        <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-bold text-[var(--admin-text)] flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-500" />
            <span>أكثر المنتجات مبيعاً (حسب الفلتر)</span>
          </h3>
          {topProducts.length === 0 ? (
            <p className="text-xs text-[var(--admin-text-muted)]">لا توجد بيانات.</p>
          ) : (
            <div className="space-y-3">
              {topProducts.map((p, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setOperationSelect((prev) => (prev === p.name ? 'all' : p.name))}
                  className={`w-full text-right space-y-1 p-1.5 -mx-1.5 rounded-xl transition-colors cursor-pointer ${
                    operationSelect === p.name ? 'bg-emerald-500/10 ring-1 ring-emerald-500/30' : 'hover:bg-[var(--admin-hover)]'
                  }`}
                  title="اضغط لعرض إحصائيات هذه العملية فقط"
                >
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-[var(--admin-text)] truncate max-w-[60%]">{p.name}</span>
                    <span className="text-emerald-500 font-mono">
                      {p.revenue.toLocaleString()} {currency} ({p.count})
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[var(--admin-bg)] overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full"
                      style={{
                        width: `${Math.max(8, Math.round((p.revenue / (topProducts[0]?.revenue || 1)) * 100))}%`,
                      }}
                    />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Payment Gateways Breakdown */}
        <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-bold text-[var(--admin-text)] flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-sky-500" />
            <span>توزيع بوابات الدفع</span>
          </h3>
          <div className="space-y-3">
            {paymentBreakdown.map((m) => (
              <div key={m.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-[var(--admin-text)]">{m.label}</span>
                  <span className="text-[var(--admin-text-muted)] font-mono">
                    {m.revenue.toLocaleString()} {currency} ({m.count})
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[var(--admin-bg)] overflow-hidden">
                  <div
                    className={`h-full ${m.color} rounded-full`}
                    style={{
                      width: `${summary.totalRevenue > 0 ? Math.round((m.revenue / summary.totalRevenue) * 100) : 0}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Global Traffic Stats */}
        <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[var(--admin-text)] flex items-center gap-2">
              <Eye className="w-4 h-4 text-purple-500" />
              <span>إحصائيات الزيارات العامة</span>
            </h3>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full bg-blue-500/10 text-blue-500 border border-blue-500/25">
              <span className={`w-1.5 h-1.5 rounded-full ${activeVisitors.length > 0 ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
              <span>متصل الآن: {activeVisitors.length}</span>
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-3 rounded-xl bg-[var(--admin-bg)] border border-[var(--admin-border)] space-y-1">
              <span className="text-[11px] text-[var(--admin-text-muted)] flex items-center gap-1">
                <Eye className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                <span className="truncate">إجمالي الزيارات</span>
              </span>
              <p className="text-base sm:text-lg font-black text-[var(--admin-text)] font-mono">
                {visitStats.totalVisits.toLocaleString()}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[var(--admin-bg)] border border-[var(--admin-border)] space-y-1">
              <span className="text-[11px] text-[var(--admin-text-muted)] flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-purple-500 shrink-0" />
                <span className="truncate">الزوار الفريدون</span>
              </span>
              <p className="text-base sm:text-lg font-black text-[var(--admin-text)] font-mono">
                {visitStats.uniqueVisitors.toLocaleString()}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/25 space-y-1">
              <span className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-bold">
                <CreditCard className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">ريدوت باي</span>
              </span>
              <p className="text-base sm:text-lg font-black text-emerald-600 dark:text-emerald-400 font-mono">
                {visitStats.redotpayVisits.toLocaleString()}
              </p>
            </div>
          </div>

          {activeVisitors.some(v => v.device || v.country || v.city) && (
            <div className="flex flex-wrap gap-1.5">
              {activeVisitors.map((v) => (
                <span
                  key={v.id}
                  className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-[var(--admin-bg)] border border-[var(--admin-border)] text-[var(--admin-text-muted)]"
                >
                  <span>{v.device === 'mobile' ? '📱' : '💻'}</span>
                  <span dir="ltr">{v.city || v.country || '—'}</span>
                </span>
              ))}
            </div>
          )}

          {/* Device Breakdown (Mobile vs Desktop) */}
          {(() => {
            const mobileCount = visitStats.devices?.mobile || 0;
            const desktopCount = visitStats.devices?.desktop || 0;
            const deviceTotal = mobileCount + desktopCount;
            const mobilePct = deviceTotal > 0 ? Math.round((mobileCount / deviceTotal) * 100) : 0;
            const desktopPct = deviceTotal > 0 ? 100 - mobilePct : 0;
            return (
              <div className="p-3 rounded-xl bg-[var(--admin-bg)] border border-[var(--admin-border)] space-y-2">
                <div className="flex items-center justify-between text-[11px] font-bold text-[var(--admin-text-muted)]">
                  <span className="flex items-center gap-1.5 text-sky-500">
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>جوال: {mobileCount.toLocaleString()} ({mobilePct}%)</span>
                  </span>
                  <span className="flex items-center gap-1.5 text-amber-500">
                    <Monitor className="w-3.5 h-3.5" />
                    <span>حاسوب: {desktopCount.toLocaleString()} ({desktopPct}%)</span>
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[var(--admin-card)] overflow-hidden flex">
                  <div className="h-full bg-sky-500 transition-all" style={{ width: `${mobilePct}%` }} />
                  <div className="h-full bg-amber-500 transition-all" style={{ width: `${desktopPct}%` }} />
                </div>
              </div>
            );
          })()}

          {/* Countries & Cities/States */}
          {(() => {
            const topCountries = Object.entries(visitStats.countries || {})
              .filter(([k]) => k && k !== 'Unknown')
              .sort((a, b) => b[1] - a[1])
              .slice(0, 5);
            const topCities = Object.entries(visitStats.cities || {})
              .filter(([k]) => k && k !== 'Unknown')
              .sort((a, b) => b[1] - a[1])
              .slice(0, 5);

            if (topCountries.length === 0 && topCities.length === 0) {
              return (
                <p className="text-[11px] text-[var(--admin-text-muted)] text-center py-1">
                  سيتم عرض توزيع الدول والولايات تلقائياً مع الزيارات الجديدة.
                </p>
              );
            }

            return (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
                <div className="p-3 rounded-xl bg-[var(--admin-bg)] border border-[var(--admin-border)] space-y-1.5">
                  <div className="font-bold text-[var(--admin-text)] flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-indigo-500" />
                    <span>أكثر الدول</span>
                  </div>
                  {topCountries.length === 0 ? (
                    <p className="text-[var(--admin-text-muted)]">لا توجد بيانات بعد</p>
                  ) : (
                    <div className="space-y-1">
                      {topCountries.map(([code, count]) => (
                        <div key={code} className="flex items-center justify-between">
                          <span className="font-mono font-bold text-[var(--admin-text)]">{code}</span>
                          <span className="font-mono text-[var(--admin-text-muted)]">{count.toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-3 rounded-xl bg-[var(--admin-bg)] border border-[var(--admin-border)] space-y-1.5">
                  <div className="font-bold text-[var(--admin-text)] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-rose-500" />
                    <span>أكثر المدن / الولايات</span>
                  </div>
                  {topCities.length === 0 ? (
                    <p className="text-[var(--admin-text-muted)]">لا توجد بيانات بعد</p>
                  ) : (
                    <div className="space-y-1">
                      {topCities.map(([city, count]) => (
                        <div key={city} className="flex items-center justify-between gap-2">
                          <span className="truncate text-[var(--admin-text)]" dir="ltr">{city}</span>
                          <span className="font-mono text-[var(--admin-text-muted)] shrink-0">{count.toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* Filters Panel */}
      <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-2xl p-5 space-y-5 shadow-xs">
        <div className="flex items-center gap-2 text-sm font-bold text-[var(--admin-text)]">
          <Filter className="w-4 h-4 text-emerald-500" />
          <span>أدوات الفلترة المتقدمة</span>
        </div>

        {/* 1. Time Period Filter */}
        <div className="space-y-2.5">
          <label className="text-xs font-bold text-[var(--admin-text-muted)] flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-emerald-500" />
            <span>الفترة الزمنية:</span>
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'today', label: 'اليوم' },
              { id: '7d', label: 'آخر 7 أيام' },
              { id: 'monthly', label: 'شهري' },
              { id: 'yearly', label: 'سنوي' },
              { id: 'custom', label: 'تاريخ مخصص' },
              { id: 'all', label: 'كل الأوقات' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => handleTimeModeChange(m.id as TimeFilterMode)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  timeMode === m.id
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                    : 'bg-[var(--admin-bg)] text-[var(--admin-text-muted)] border-[var(--admin-border)] hover:text-[var(--admin-text)] hover:border-emerald-500/40'
                }`}
              >
                {m.label}
              </button>
            ))}

            {/* Dynamic Date Pickers based on Mode */}
            {timeMode === 'monthly' && (
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                dir="ltr"
                className={`${inputCls} font-mono`}
              />
            )}

            {timeMode === 'yearly' && (
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className={`${inputCls} font-mono font-bold`}
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    سنة {y}
                  </option>
                ))}
              </select>
            )}

            {timeMode === 'custom' && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-[var(--admin-text-muted)]">من:</span>
                  <input
                    type="date"
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                    dir="ltr"
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-[var(--admin-text-muted)]">إلى:</span>
                  <input
                    type="date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    dir="ltr"
                    className={`${inputCls} font-mono`}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 2. Amount Filter (أقل من / أعلى من / نطاق مخصص) */}
        <div className="pt-3 border-t border-[var(--admin-border)]/70 space-y-2.5">
          <label className="text-xs font-bold text-[var(--admin-text-muted)] flex items-center gap-1.5">
            <DollarSign className="w-3.5 h-3.5 text-amber-500" />
            <span>الفلترة حسب المبالغ ({currency}):</span>
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'all', label: 'كل المبالغ' },
              { id: 'lt', label: 'أقل من (<)' },
              { id: 'gt', label: 'أعلى من (>)' },
              { id: 'between', label: 'نطاق مخصص (من - إلى)' },
            ].map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setAmountMode(a.id as AmountFilterMode)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  amountMode === a.id
                    ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                    : 'bg-[var(--admin-bg)] text-[var(--admin-text-muted)] border-[var(--admin-border)] hover:text-[var(--admin-text)] hover:border-amber-500/40'
                }`}
              >
                {a.label}
              </button>
            ))}

            {(amountMode === 'lt' || amountMode === 'gt') && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min={0}
                  value={amountThreshold}
                  onChange={(e) => setAmountThreshold(e.target.value)}
                  placeholder="المبلغ..."
                  dir="ltr"
                  className={`${inputCls} w-28 font-mono font-bold`}
                />
                <div className="flex items-center gap-1">
                  {[1000, 3000, 5000, 10000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAmountThreshold(String(preset))}
                      className={`px-2 py-1 rounded-lg text-[11px] font-mono font-bold border transition-colors cursor-pointer ${
                        amountThreshold === String(preset)
                          ? 'bg-amber-500/20 text-amber-500 border-amber-500/40'
                          : 'bg-[var(--admin-bg)] text-[var(--admin-text-muted)] border-[var(--admin-border)]'
                      }`}
                    >
                      {preset.toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {amountMode === 'between' && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min={0}
                  value={amountMin}
                  onChange={(e) => setAmountMin(e.target.value)}
                  placeholder="أدنى مبلغ"
                  dir="ltr"
                  className={`${inputCls} w-28 font-mono font-bold`}
                />
                <span className="text-xs text-[var(--admin-text-muted)]">إلى</span>
                <input
                  type="number"
                  min={0}
                  value={amountMax}
                  onChange={(e) => setAmountMax(e.target.value)}
                  placeholder="أعلى مبلغ"
                  dir="ltr"
                  className={`${inputCls} w-28 font-mono font-bold`}
                />
              </div>
            )}
          </div>
        </div>

        {/* 3. Operation Name & Customer Search Filter */}
        <div className="pt-3 border-t border-[var(--admin-border)]/70 grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--admin-text-muted)] block">
              تصفية حسب اسم العملية / المنتج:
            </label>
            <select
              value={operationSelect}
              onChange={(e) => setOperationSelect(e.target.value)}
              className={`${inputCls} w-full font-semibold`}
            >
              <option value="all">جميع العمليات ({availableOperations.length})</option>
              {availableOperations.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--admin-text-muted)] block">
              بحث سريع باسم العملية أو الباقة:
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--admin-text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={operationSearch}
                onChange={(e) => setOperationSearch(e.target.value)}
                placeholder="مثال: ببجي، RedotPay، Gemini، 80 CP..."
                className={`${inputCls} w-full pr-9 pl-8`}
              />
              {operationSearch && (
                <button
                  type="button"
                  onClick={() => setOperationSearch('')}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] cursor-pointer"
                  title="مسح البحث"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--admin-text-muted)] block">
              بحث باسم العميل أو بريده الإلكتروني:
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--admin-text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="اسم العميل، البريد الإلكتروني، أو الهاتف..."
                className={`${inputCls} w-full pr-9 pl-8`}
              />
              {customerSearch && (
                <button
                  type="button"
                  onClick={() => setCustomerSearch('')}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] cursor-pointer"
                  title="مسح البحث"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 4. Status, Payment Method & Sort */}
        <div className="pt-3 border-t border-[var(--admin-border)]/70 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--admin-text-muted)] block">حالة الطلبات:</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilterMode)}
              className={`${inputCls} w-full font-semibold`}
            >
              <option value="paid">المدفوعة والمكتملة فقط</option>
              <option value="all">جميع الحالات</option>
              <option value="pending">قيد الانتظار / المراجعة</option>
              <option value="failed">الفاشلة / الملغاة</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--admin-text-muted)] block">بوابة الدفع:</label>
            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className={`${inputCls} w-full font-semibold`}
            >
              <option value="all">جميع بوابات الدفع</option>
              <option value="chargily">Chargily (الذهبية / CIB)</option>
              <option value="oneclick">OneClick</option>
              <option value="redotpay">RedotPay</option>
              <option value="binance">Binance Pay</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--admin-text-muted)] flex items-center gap-1">
              <ArrowUpDown className="w-3 h-3" />
              <span>ترتيب الجدول حسب:</span>
            </label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortMode)}
              className={`${inputCls} w-full font-semibold`}
            >
              <option value="newest">الأحدث تاريخاً</option>
              <option value="highest">الأعلى مبلغاً</option>
              <option value="lowest">الأقل مبلغاً</option>
            </select>
          </div>
        </div>
      </div>

      {/* Filtered Orders Table */}
      <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-2xl overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 border-b border-[var(--admin-border)] flex items-center justify-between">
          <h3 className="text-sm font-bold text-[var(--admin-text)]">
            سجل الطلبات المطابقة للفلتر ({filteredOrders.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm text-right">
            <thead className="bg-[var(--admin-bg)] text-[var(--admin-text-muted)] text-xs font-bold border-b border-[var(--admin-border)]">
              <tr>
                <th className="px-4 py-3">المنتج</th>
                <th className="px-4 py-3">العميل</th>
                <th className="px-4 py-3">البوابة</th>
                <th className="px-4 py-3">المبلغ</th>
                <th className="px-4 py-3">الحالة</th>
                <th className="px-4 py-3">التاريخ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--admin-border)]">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs text-[var(--admin-text-muted)]">
                    لا توجد طلبات مطابقة لشروط البحث الحالية.
                  </td>
                </tr>
              ) : (
                filteredOrders.slice(0, 50).map((o) => {
                  const ts = getOrderTimestamp(o);
                  return (
                    <tr key={o.id} className="hover:bg-[var(--admin-hover)] transition-colors">
                      <td className="px-4 py-3 font-semibold text-[var(--admin-text)]">
                        <div>{o.productName}</div>
                        {o.selectedVariant?.name && (
                          <span className="text-[11px] text-[var(--admin-text-muted)]">
                            {o.selectedVariant.name}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--admin-text-muted)]">
                        {o.customerName || o.userName || o.customerEmail}
                      </td>
                      <td className="px-4 py-3 text-xs font-mono uppercase text-[var(--admin-text-muted)]">
                        {getOrderPaymentMethod(o)}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-emerald-500">
                        {getOrderAmount(o).toLocaleString()} {currency}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                            o.status === 'paid'
                              ? 'bg-emerald-500/15 text-emerald-500'
                              : o.status === 'failed'
                              ? 'bg-rose-500/15 text-rose-500'
                              : 'bg-amber-500/15 text-amber-500'
                          }`}
                        >
                          {o.status === 'paid' ? 'مدفوع' : o.status === 'failed' ? 'ملغى' : 'قيد الانتظار'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs font-mono text-[var(--admin-text-muted)]" dir="ltr">
                        {ts ? new Date(ts).toLocaleString('ar-DZ') : '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Interactive Customizable Chart */}
      <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-2xl p-5 space-y-4 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[var(--admin-border)] pb-3">
          <div>
            <h2 className="text-base font-bold text-[var(--admin-text)] flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-500" />
              <span>الرسم البياني التفاعلي للمبيعات</span>
            </h2>
            <p className="text-xs text-[var(--admin-text-muted)] mt-0.5">
              يمكنك تخصيص التجميع (يومي / شهري / سنوي) ونوع الرسم البياني والمقياس، وتحديد التاريخ من الفلاتر أعلاه أو هنا مباشرة
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Granularity */}
            <div className="flex items-center bg-[var(--admin-bg)] border border-[var(--admin-border)] rounded-xl p-0.5">
              {[
                { id: 'daily', label: 'يومي' },
                { id: 'monthly', label: 'شهري' },
                { id: 'yearly', label: 'سنوي' },
              ].map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setChartGranularity(g.id as ChartGranularity)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    chartGranularity === g.id
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>

            {/* Metric */}
            <div className="flex items-center bg-[var(--admin-bg)] border border-[var(--admin-border)] rounded-xl p-0.5">
              <button
                type="button"
                onClick={() => { setChartMetric('revenue'); setHoveredBucketIndex(null); }}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  chartMetric === 'revenue'
                    ? 'bg-amber-500 text-white shadow-2xs'
                    : 'text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]'
                }`}
              >
                المبالغ ({currency})
              </button>
              <button
                type="button"
                onClick={() => { setChartMetric('orders'); setHoveredBucketIndex(null); }}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  chartMetric === 'orders'
                    ? 'bg-sky-500 text-white shadow-2xs'
                    : 'text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]'
                }`}
              >
                عدد الطلبات
              </button>
              <button
                type="button"
                onClick={() => { setChartMetric('customers'); setHoveredBucketIndex(null); }}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  chartMetric === 'customers'
                    ? 'bg-purple-500 text-white shadow-2xs'
                    : 'text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]'
                }`}
              >
                العملاء ({customerBuckets.length})
              </button>
            </div>

            {/* Bar vs Line */}
            <div className="flex items-center bg-[var(--admin-bg)] border border-[var(--admin-border)] rounded-xl p-0.5">
              <button
                type="button"
                onClick={() => setChartType('bar')}
                className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                  chartType === 'bar'
                    ? 'bg-[var(--admin-card)] text-emerald-500 shadow-2xs'
                    : 'text-[var(--admin-text-muted)]'
                }`}
                title="أعمدة"
              >
                <BarChart3 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setChartType('line')}
                className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                  chartType === 'line'
                    ? 'bg-[var(--admin-card)] text-emerald-500 shadow-2xs'
                    : 'text-[var(--admin-text-muted)]'
                }`}
                title="خطي"
              >
                <LineChartIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Inline Custom Date Quick Bar directly inside Chart Card */}
        <div className="flex flex-wrap items-center gap-2 text-xs bg-[var(--admin-bg)] border border-[var(--admin-border)] rounded-xl px-3 py-2">
          <span className="font-bold text-[var(--admin-text-muted)]">تخصيص تاريخ الرسم البياني:</span>
          <input
            type="date"
            value={customStartDate}
            onChange={(e) => {
              setTimeMode('custom');
              setCustomStartDate(e.target.value);
            }}
            dir="ltr"
            className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-lg px-2 py-1 text-xs font-mono text-[var(--admin-text)]"
          />
          <span className="text-[var(--admin-text-muted)]">←</span>
          <input
            type="date"
            value={customEndDate}
            onChange={(e) => {
              setTimeMode('custom');
              setCustomEndDate(e.target.value);
            }}
            dir="ltr"
            className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-lg px-2 py-1 text-xs font-mono text-[var(--admin-text)]"
          />
          {hoveredBucketIndex !== null && activeChartBuckets[hoveredBucketIndex] && (
            <div className="mr-auto flex items-center gap-3 px-3 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 font-bold">
              <span>{chartMetric === 'customers' ? '👤' : '📅'} {activeChartBuckets[hoveredBucketIndex].label}</span>
              <span>💰 {activeChartBuckets[hoveredBucketIndex].revenue.toLocaleString()} {currency}</span>
              <span>📦 {activeChartBuckets[hoveredBucketIndex].orders} طلب</span>
            </div>
          )}
        </div>

        {/* Chart Canvas */}
        {loading ? (
          <div className="h-64 flex items-center justify-center text-xs text-[var(--admin-text-muted)]">
            جاري تحميل البيانات...
          </div>
        ) : activeChartBuckets.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-xs text-[var(--admin-text-muted)]">
            لا توجد بيانات مطابقة للفترة والفلاتر المحددة.
          </div>
        ) : chartType === 'bar' ? (
          <div className="w-full overflow-x-auto pb-2" dir="ltr">
            <div className="min-w-[540px] h-64 flex items-end gap-1.5 sm:gap-2 pt-8 pb-2 px-2 border-b border-[var(--admin-border)] relative">
              {activeChartBuckets.map((b, idx) => {
                const val = chartMetric === 'orders' ? b.orders : b.revenue;
                const heightPct = Math.max(val > 0 ? 6 : 2, Math.round((val / maxChartVal) * 100));
                const isHovered = hoveredBucketIndex === idx;
                return (
                  <div
                    key={b.key}
                    onMouseEnter={() => setHoveredBucketIndex(idx)}
                    onMouseLeave={() => setHoveredBucketIndex(null)}
                    onClick={() => {
                      if (chartMetric === 'customers') {
                        const target = (b as any).email || b.label;
                        setCustomerSearch((prev) => (prev === target ? '' : target));
                      }
                    }}
                    className="flex-1 min-w-[28px] h-full flex flex-col justify-end items-center group relative cursor-pointer"
                    title={
                      chartMetric === 'customers'
                        ? `${b.label} — ${b.revenue.toLocaleString()} ${currency} (${b.orders} طلب)`
                        : `${b.label} — ${val.toLocaleString()}`
                    }
                  >
                    {val > 0 && (
                      <span
                        className={`text-[9px] sm:text-[10px] font-mono font-bold mb-1 transition-opacity ${
                          isHovered ? 'opacity-100 text-emerald-500' : 'opacity-70 text-[var(--admin-text-muted)]'
                        }`}
                      >
                        {val >= 1000 && chartMetric !== 'orders'
                          ? `${(val / 1000).toFixed(1)}k`
                          : val}
                      </span>
                    )}
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full max-w-[34px] rounded-t-lg transition-all duration-300 ${
                        val === 0
                          ? 'bg-[var(--admin-border)]/40'
                          : isHovered
                          ? 'bg-emerald-400 shadow-md scale-x-105'
                          : chartMetric === 'customers'
                          ? 'bg-purple-500/85 hover:bg-purple-400'
                          : chartMetric === 'revenue'
                          ? 'bg-emerald-500/85 hover:bg-emerald-400'
                          : 'bg-sky-500/85 hover:bg-sky-400'
                      }`}
                    />
                    <span className="text-[9px] text-[var(--admin-text-muted)] font-mono mt-1.5 truncate max-w-[70px]">
                      {b.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="w-full overflow-x-auto pb-2" dir="ltr">
            <div className="min-w-[540px] h-64 relative pt-4 pb-6 px-4">
              {(() => {
                const w = 900;
                const h = 210;
                const padX = 24;
                const padY = 20;
                const innerW = w - padX * 2;
                const innerH = h - padY * 2;
                const lineStrokeColor =
                  chartMetric === 'customers' ? '#a855f7' : chartMetric === 'revenue' ? '#10b981' : '#0ea5e9';
                const pts = activeChartBuckets.map((b, i) => {
                  const val = chartMetric === 'orders' ? b.orders : b.revenue;
                  const x =
                    activeChartBuckets.length === 1
                      ? w / 2
                      : padX + (i / (activeChartBuckets.length - 1)) * innerW;
                  const y = padY + innerH - (val / maxChartVal) * innerH;
                  return { x, y, b, val };
                });
                const polylinePoints = pts.map((p) => `${p.x},${p.y}`).join(' ');
                const areaPath =
                  pts.length > 0
                    ? `M ${pts[0].x},${padY + innerH} L ${pts.map((p) => `${p.x},${p.y}`).join(' L ')} L ${pts[pts.length - 1].x},${padY + innerH} Z`
                    : '';

                return (
                  <svg viewBox={`0 0 ${w} ${h + 26}`} className="w-full h-full overflow-visible">
                    <defs>
                      <linearGradient id="analyticsAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={lineStrokeColor} stopOpacity="0.35" />
                        <stop offset="100%" stopColor={lineStrokeColor} stopOpacity="0.0" />
                      </linearGradient>
                    </defs>

                    {/* Grid lines */}
                    {[0, 0.25, 0.5, 0.75, 1].map((frac, gi) => {
                      const gy = padY + innerH * frac;
                      return (
                        <line
                          key={gi}
                          x1={padX}
                          y1={gy}
                          x2={w - padX}
                          y2={gy}
                          stroke="currentColor"
                          className="text-[var(--admin-border)]"
                          strokeDasharray="4 4"
                          strokeWidth="1"
                        />
                      );
                    })}

                    {areaPath && <path d={areaPath} fill="url(#analyticsAreaGrad)" />}
                    {polylinePoints && (
                      <polyline
                        fill="none"
                        stroke={lineStrokeColor}
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={polylinePoints}
                      />
                    )}

                    {pts.map((p, idx) => (
                      <g
                        key={p.b.key}
                        onMouseEnter={() => setHoveredBucketIndex(idx)}
                        onMouseLeave={() => setHoveredBucketIndex(null)}
                        className="cursor-pointer"
                      >
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r={hoveredBucketIndex === idx ? 7 : 4}
                          fill={lineStrokeColor}
                          stroke="#ffffff"
                          strokeWidth="2"
                        />
                        {(activeChartBuckets.length <= 16 || idx % Math.ceil(activeChartBuckets.length / 12) === 0) && (
                          <text
                            x={p.x}
                            y={h + 16}
                            textAnchor="middle"
                            fontSize="11"
                            fill="currentColor"
                            className="text-[var(--admin-text-muted)] font-mono"
                          >
                            {p.b.label}
                          </text>
                        )}
                      </g>
                    ))}
                  </svg>
                );
              })()}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
