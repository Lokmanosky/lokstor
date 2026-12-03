'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { db } from '@/lib/firebase';
import { collection, doc, onSnapshot } from 'firebase/firestore';
import {
  Activity,
  CreditCard,
  Eye,
  Globe,
  MapPin,
  Monitor,
  Smartphone,
  Users,
  BarChart3,
  Loader2,
} from 'lucide-react';

interface ActiveVisitor {
  id: string;
  device?: string;
  country?: string;
  city?: string;
  isAdmin?: boolean;
  lastActive: number;
}

function getCountryLabel(code: string): string {
  if (!code || code === 'Unknown') return 'غير معروف';
  if (/^[A-Z]{2}$/.test(code)) {
    try {
      const display = new Intl.DisplayNames(['ar'], { type: 'region' }).of(code);
      if (display) return `${display} (${code})`;
    } catch {
      // fallback to code
    }
  }
  return code;
}

export default function AdminVisitorsPage() {
  const [loading, setLoading] = useState(true);
  const [visitStats, setVisitStats] = useState<{
    totalVisits: number;
    uniqueVisitors: number;
    redotpayVisits: number;
    redotpayUniqueVisitors: number;
    devices: Record<string, number>;
    countries: Record<string, number>;
    cities: Record<string, number>;
  }>({
    totalVisits: 0,
    uniqueVisitors: 0,
    redotpayVisits: 0,
    redotpayUniqueVisitors: 0,
    devices: {},
    countries: {},
    cities: {},
  });
  const [activeVisitors, setActiveVisitors] = useState<ActiveVisitor[]>([]);

  useEffect(() => {
    const unsubAnalytics = onSnapshot(doc(db, 'analytics', 'global'), (d) => {
      if (d.exists()) {
        const data = d.data();
        setVisitStats({
          totalVisits: data?.totalVisits || 0,
          uniqueVisitors: data?.uniqueVisitors || 0,
          redotpayVisits: data?.redotpayVisits || 0,
          redotpayUniqueVisitors: data?.redotpayUniqueVisitors || 0,
          devices: (data?.devices as Record<string, number>) || {},
          countries: (data?.countries as Record<string, number>) || {},
          cities: (data?.cities as Record<string, number>) || {},
        });
      }
      setLoading(false);
    });

    const unsubPresence = onSnapshot(collection(db, 'active_users'), (snap) => {
      const cutoff = Date.now() - 60000;
      const list: ActiveVisitor[] = [];
      snap.forEach((d) => {
        const data = d.data();
        const lastActive = Number(data?.lastActive || 0);
        if (lastActive >= cutoff) {
          list.push({
            id: d.id,
            device: data?.device,
            country: data?.country,
            city: data?.city,
            isAdmin: Boolean(data?.isAdmin),
            lastActive,
          });
        }
      });
      list.sort((a, b) => b.lastActive - a.lastActive);
      setActiveVisitors(list);
    });

    return () => {
      unsubAnalytics();
      unsubPresence();
    };
  }, []);

  const mobileCount = visitStats.devices?.mobile || 0;
  const desktopCount = visitStats.devices?.desktop || 0;
  const deviceTotal = mobileCount + desktopCount;
  const mobilePct = deviceTotal > 0 ? Math.round((mobileCount / deviceTotal) * 100) : 0;
  const desktopPct = deviceTotal > 0 ? 100 - mobilePct : 0;

  const sortedCountries = Object.entries(visitStats.countries || {})
    .filter(([k]) => k && k !== 'Unknown')
    .sort((a, b) => b[1] - a[1]);
  const maxCountryCount = sortedCountries[0]?.[1] || 1;

  const sortedCities = Object.entries(visitStats.cities || {})
    .filter(([k]) => k && k !== 'Unknown')
    .sort((a, b) => b[1] - a[1]);
  const maxCityCount = sortedCities[0]?.[1] || 1;

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10" dir="rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-[var(--admin-text)] flex items-center gap-2">
            <Eye className="w-5 h-5 text-indigo-500" />
            <span>إحصائيات الزيارات والزوار</span>
          </h1>
          <p className="text-xs text-[var(--admin-text-muted)] mt-1">
            متابعة المتصلين الآن، زيارات صفحة RedotPay، توزيع الأجهزة، والدول والولايات
          </p>
        </div>

        <Link
          href="/admin/analytics"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--admin-card)] border border-[var(--admin-border)] text-xs font-bold text-[var(--admin-text)] hover:border-emerald-500/40 transition-colors w-fit"
        >
          <BarChart3 className="w-4 h-4 text-emerald-500" />
          <span>تحليلات المبيعات والطلبات</span>
        </Link>
      </div>

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-[var(--admin-card)] border border-blue-500/30 rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[var(--admin-text-muted)] font-semibold">
            <span>متصل الآن</span>
            <Activity className="w-4 h-4 text-blue-500" />
          </div>
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${activeVisitors.length > 0 ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
            <p className="text-2xl font-black text-[var(--admin-text)] font-mono">
              {activeVisitors.length.toLocaleString()}
            </p>
          </div>
        </div>

        <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[var(--admin-text-muted)] font-semibold">
            <span>إجمالي الزيارات</span>
            <Eye className="w-4 h-4 text-indigo-500" />
          </div>
          <p className="text-2xl font-black text-[var(--admin-text)] font-mono">
            {visitStats.totalVisits.toLocaleString()}
          </p>
        </div>

        <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[var(--admin-text-muted)] font-semibold">
            <span>الزوار الفريدون</span>
            <Users className="w-4 h-4 text-purple-500" />
          </div>
          <p className="text-2xl font-black text-[var(--admin-text)] font-mono">
            {visitStats.uniqueVisitors.toLocaleString()}
          </p>
        </div>

        <div className="bg-emerald-500/5 border border-emerald-500/30 rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-emerald-600 dark:text-emerald-400 font-bold">
            <span>صفحة كود RedotPay</span>
            <CreditCard className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <div>
              <span className="text-[10px] text-[var(--admin-text-muted)] block">إجمالي (مع التكرار)</span>
              <p className="text-xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
                {visitStats.redotpayVisits.toLocaleString()}
              </p>
            </div>
            <div className="border-r border-emerald-500/20 pr-2">
              <span className="text-[10px] text-[var(--admin-text-muted)] block">فريد</span>
              <p className="text-xl font-black text-[var(--admin-text)] font-mono">
                {visitStats.redotpayUniqueVisitors.toLocaleString()}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Live Online Visitors + Device Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Live Visitors */}
        <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[var(--admin-text)] flex items-center gap-2">
              <Activity className="w-4 h-4 text-blue-500" />
              <span>المتصلون الآن ({activeVisitors.length})</span>
            </h2>
            <span className="text-[11px] text-[var(--admin-text-muted)]">تحديث فوري</span>
          </div>

          {activeVisitors.length === 0 ? (
            <p className="text-xs text-[var(--admin-text-muted)] py-6 text-center">
              لا يوجد زوار متصلون في آخر 60 ثانية.
            </p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {activeVisitors.map((v, idx) => {
                const secsAgo = Math.max(0, Math.round((Date.now() - v.lastActive) / 1000));
                return (
                  <div
                    key={v.id}
                    className={`flex items-center justify-between gap-3 p-2.5 rounded-xl border text-xs ${
                      v.isAdmin
                        ? 'bg-emerald-500/5 border-emerald-500/30'
                        : 'bg-[var(--admin-bg)] border-[var(--admin-border)]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-base shrink-0">
                        {v.device === 'mobile' ? '📱' : v.device === 'desktop' ? '💻' : '🌐'}
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-[var(--admin-text)] flex items-center gap-1.5 flex-wrap">
                          <span>زائر #{idx + 1} · {v.device === 'mobile' ? 'جوال' : v.device === 'desktop' ? 'حاسوب' : 'غير محدد'}</span>
                          {v.isAdmin && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                              🛡️ أدمن
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-[var(--admin-text-muted)] truncate" dir="ltr">
                          {v.city || (v.country ? getCountryLabel(v.country) : 'بانتظار التحديث القادم')}
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-emerald-500 shrink-0">
                      {secsAgo <= 5 ? 'الآن' : `منذ ${secsAgo}ث`}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Device Breakdown */}
        <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-bold text-[var(--admin-text)] flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-sky-500" />
            <span>الأجهزة (جوال / حاسوب)</span>
          </h2>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 rounded-xl bg-[var(--admin-bg)] border border-[var(--admin-border)] space-y-1.5">
              <span className="text-xs font-bold text-sky-500 flex items-center gap-1.5">
                <Smartphone className="w-4 h-4" />
                <span>جوال (Mobile)</span>
              </span>
              <p className="text-xl font-black text-[var(--admin-text)] font-mono">
                {mobileCount.toLocaleString()}
              </p>
              <span className="text-[11px] text-[var(--admin-text-muted)] font-mono">{mobilePct}%</span>
            </div>

            <div className="p-4 rounded-xl bg-[var(--admin-bg)] border border-[var(--admin-border)] space-y-1.5">
              <span className="text-xs font-bold text-amber-500 flex items-center gap-1.5">
                <Monitor className="w-4 h-4" />
                <span>حاسوب (Desktop)</span>
              </span>
              <p className="text-xl font-black text-[var(--admin-text)] font-mono">
                {desktopCount.toLocaleString()}
              </p>
              <span className="text-[11px] text-[var(--admin-text-muted)] font-mono">{desktopPct}%</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="w-full h-3 rounded-full bg-[var(--admin-bg)] border border-[var(--admin-border)] overflow-hidden flex">
              <div className="h-full bg-sky-500 transition-all" style={{ width: `${mobilePct}%` }} />
              <div className="h-full bg-amber-500 transition-all" style={{ width: `${desktopPct}%` }} />
            </div>
            {deviceTotal === 0 && (
              <p className="text-[11px] text-[var(--admin-text-muted)] text-center pt-1">
                سيتم احتساب الأجهزة تلقائياً مع الزيارات الجديدة.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Countries & Cities / States */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Countries */}
        <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-bold text-[var(--admin-text)] flex items-center gap-2">
            <Globe className="w-4 h-4 text-indigo-500" />
            <span>الزيارات حسب الدولة</span>
          </h2>

          {sortedCountries.length === 0 ? (
            <p className="text-xs text-[var(--admin-text-muted)] py-6 text-center">
              لا توجد بيانات دول مسجلة بعد — ستظهر مع الزيارات الجديدة.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto">
              {sortedCountries.map(([code, count]) => {
                const pct = Math.round((count / maxCountryCount) * 100);
                return (
                  <div key={code} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[var(--admin-text)]">{getCountryLabel(code)}</span>
                      <span className="font-mono font-bold text-[var(--admin-text-muted)]">{count.toLocaleString()}</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[var(--admin-bg)] overflow-hidden">
                      <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Cities / States */}
        <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-bold text-[var(--admin-text)] flex items-center gap-2">
            <MapPin className="w-4 h-4 text-rose-500" />
            <span>الزيارات حسب المدينة / الولاية</span>
          </h2>

          {sortedCities.length === 0 ? (
            <p className="text-xs text-[var(--admin-text-muted)] py-6 text-center">
              لا توجد بيانات مدن/ولايات مسجلة بعد — ستظهر مع الزيارات الجديدة.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto">
              {sortedCities.map(([city, count]) => {
                const pct = Math.round((count / maxCityCount) * 100);
                return (
                  <div key={city} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[var(--admin-text)] truncate" dir="ltr">{city}</span>
                      <span className="font-mono font-bold text-[var(--admin-text-muted)] shrink-0">{count.toLocaleString()}</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[var(--admin-bg)] overflow-hidden">
                      <div className="h-full bg-rose-500 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
