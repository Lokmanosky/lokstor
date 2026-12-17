'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslation } from '@/lib/i18n-context';
import { useEffect, useState, useTransition } from 'react';
import { db } from '@/lib/firebase';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import {
  LayoutDashboard, ShoppingCart, Package, BarChart3, Eye,
  Settings, ChevronLeft, ChevronUp, ChevronDown, AlertTriangle, Boxes,
  Sun, Moon, Store, FolderOpen, Star, Megaphone, Tag, History, Loader2, ArrowUpDown, RotateCcw, HelpCircle, EyeOff
} from 'lucide-react';

interface Props { open: boolean; setOpen: (v: boolean) => void; isMobile?: boolean; }

export default function AdminSidebar({ open, setOpen, isMobile }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const { t, lang } = useTranslation();
  const [isNavigatingToStore, startTransition] = useTransition();
  const [pendingCount, setPendingCount] = useState(0);
  const [pendingReviewsCount, setPendingReviewsCount] = useState(0);
  const [theme, setTheme] = useState('light');
  const [isReordering, setIsReordering] = useState(false);
  const [customOrder, setCustomOrder] = useState<string[] | null>(null);
  const [hiddenItems, setHiddenItems] = useState<string[]>([]);

  useEffect(() => {
    try {
      const savedOrder = localStorage.getItem('admin_sidebar_order');
      if (savedOrder) {
        const parsed = JSON.parse(savedOrder);
        if (Array.isArray(parsed)) setCustomOrder(parsed);
      }
      const savedHidden = localStorage.getItem('admin_sidebar_hidden');
      if (savedHidden) {
        const parsedHidden = JSON.parse(savedHidden);
        if (Array.isArray(parsedHidden)) setHiddenItems(parsedHidden);
      }
    } catch {}
  }, []);

  useEffect(() => {
    try { router.prefetch('/'); } catch { }
  }, [router]);

  const handleNavigateToStore = (e: React.MouseEvent) => {
    e.preventDefault();
    if (isMobile) setOpen(false);
    startTransition(() => {
      router.push('/');
    });
  };

  useEffect(() => {
    const saved = (localStorage.getItem('store-theme') || localStorage.getItem('adminTheme') || 'light') as 'light' | 'dark';
    setTheme(saved);

    const handleThemeChange = (e: any) => {
      if (e.detail) setTheme(e.detail);
    };
    window.addEventListener('lokstor-theme-change', handleThemeChange);
    return () => window.removeEventListener('lokstor-theme-change', handleThemeChange);
  }, []);

  useEffect(() => {
    const q = query(collection(db, 'orders'), where('status', '==', 'pending'));
    const unsub = onSnapshot(q, (snap) => setPendingCount(snap.size));
    return () => unsub();
  }, []);

  useEffect(() => {
    const q = query(collection(db, 'reviews'), where('status', '==', 'pending'));
    const unsub = onSnapshot(q, (snap) => setPendingReviewsCount(snap.size));
    return () => unsub();
  }, []);

  const toggleTheme = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const current = document.documentElement.getAttribute('data-theme') || theme || 'light';
    const newTheme = current === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
    document.documentElement.setAttribute('data-theme', newTheme);
    document.body.setAttribute('data-theme', newTheme);
    document.documentElement.classList.toggle('dark', newTheme === 'dark');
    try {
      localStorage.setItem('adminTheme', newTheme);
      localStorage.setItem('store-theme', newTheme);
    } catch { }
    window.dispatchEvent(new CustomEvent('lokstor-theme-change', { detail: newTheme }));
  };

  const defaultNavItems = [
    { href: '/admin', label: t('nav.adminDashboard'), icon: LayoutDashboard },
    { href: '/admin/products', label: t('nav.adminProducts'), icon: Package },
    { href: '/admin/orders', label: t('nav.adminOrders'), icon: ShoppingCart, badge: pendingCount },
    { href: '/admin/analytics', label: lang === 'ar' ? 'الإحصائيات' : lang === 'fr' ? 'Statistiques' : 'Analytics', icon: BarChart3 },
    { href: '/admin/visitors', label: lang === 'ar' ? 'الزيارات والزوار' : lang === 'fr' ? 'Visiteurs' : 'Visitors', icon: Eye },
    { href: '/admin/categories', label: t('nav.adminCategories'), icon: FolderOpen },
    { href: '/admin/discounts', label: t('nav.adminDiscounts'), icon: Tag },
    { href: '/admin/ticker', label: t('nav.adminTicker'), icon: Megaphone },
    { href: '/admin/abandoned', label: t('nav.adminAbandoned'), icon: AlertTriangle },
    { href: '/admin/inventory', label: t('nav.adminInventory'), icon: Boxes },
    { href: '/admin/reviews', label: t('nav.adminReviews'), icon: Star, badge: pendingReviewsCount },
    { href: '/admin/logs', label: t('nav.adminLogs'), icon: History },
    { href: '/admin/faq', label: 'الأسئلة الشائعة', icon: HelpCircle },
    { href: '/admin/settings', label: t('nav.adminSettings'), icon: Settings },
  ];

  const navItems = customOrder
    ? [
        ...customOrder
          .map((href) => defaultNavItems.find((item) => item.href === href))
          .filter((item): item is NonNullable<typeof item> => Boolean(item)),
        ...defaultNavItems.filter((item) => !customOrder.includes(item.href)),
      ]
    : defaultNavItems;

  const moveSidebarItem = (index: number, direction: 'up' | 'down') => {
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= navItems.length) return;
    const order = navItems.map((i) => i.href);
    const [moved] = order.splice(index, 1);
    order.splice(target, 0, moved);
    setCustomOrder(order);
    try {
      localStorage.setItem('admin_sidebar_order', JSON.stringify(order));
    } catch {}
  };

  const toggleHideItem = (href: string) => {
    setHiddenItems((prev) => {
      const next = prev.includes(href) ? prev.filter((h) => h !== href) : [...prev, href];
      try {
        localStorage.setItem('admin_sidebar_hidden', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const resetSidebarOrder = () => {
    setCustomOrder(null);
    setHiddenItems([]);
    try {
      localStorage.removeItem('admin_sidebar_order');
      localStorage.removeItem('admin_sidebar_hidden');
    } catch {}
  };

  return (
    <aside className={`fixed top-0 ${lang === 'ar' ? 'right-0 border-l' : 'left-0 border-r'} h-full z-50 bg-[var(--admin-sidebar)] border-[var(--admin-border)] flex flex-col transition-all duration-300 ${isMobile ? (open ? 'w-64 translate-x-0' : (lang === 'ar' ? 'w-64 translate-x-full' : 'w-64 -translate-x-full')) : (open ? 'w-64' : 'w-16')
      }`} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      {/* Sidebar Header */}
      <div className={`h-16 flex items-center border-b border-[var(--admin-border)] px-4 ${(!isMobile && !open) ? 'justify-center' : 'justify-between'}`}>
        {!isMobile ? (
          <button
            type="button"
            onClick={() => setOpen(!open)}
            className="p-1.5 rounded-md text-[var(--admin-sidebar-muted)] hover:text-[var(--admin-sidebar-text)] hover:bg-[var(--admin-hover)] transition-colors cursor-pointer"
            title={open ? t('admin.collapseMenu') : t('admin.expandMenu')}
          >
            <ChevronLeft className={`w-4 h-4 transition-transform duration-300 ${open ? (lang === 'ar' ? '' : 'rotate-180') : (lang === 'ar' ? 'rotate-180' : '')}`} />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1.5 rounded-md text-[var(--admin-sidebar-muted)] hover:text-[var(--admin-sidebar-text)] hover:bg-[var(--admin-hover)] transition-colors cursor-pointer"
          >
            <ChevronLeft className={`w-4 h-4 ${lang === 'ar' ? '' : 'rotate-180'}`} />
          </button>
        )}

        {(!isMobile && !open) ? (
          <img src="/logo-round.png" alt="Lokstor" className="w-6 h-6 rounded-md object-contain" />
        ) : (
          <div className="flex items-center gap-2">
            <img src="/logo-round.png" alt="Lokstor" className="w-6 h-6 rounded-md object-contain" />
            <span className="admin-sidebar-title font-bold text-base font-mono tracking-wider select-none">
              Lokstor
            </span>
          </div>
        )}
      </div>

      {/* Nav items */}
      <nav className="flex-1 py-4 space-y-1.5 px-2 overflow-y-auto no-scrollbar">
        {/* Top return to store */}
        <div className="pb-2 mb-2 border-b border-[var(--admin-border)]">
          <Link
            href="/"
            onClick={handleNavigateToStore}
            className={`flex items-center gap-3 px-3 py-2.5 text-sm font-bold rounded-xl border transition-all shadow-xs cursor-pointer select-none active:scale-95 ${isNavigatingToStore
                ? 'bg-emerald-500/25 text-emerald-500 border-emerald-500 animate-pulse'
                : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
              }`}
            title={t('nav.backToStore')}
          >
            {isNavigatingToStore ? (
              <Loader2 className="w-[18px] h-[18px] flex-shrink-0 animate-spin text-emerald-500" />
            ) : (
              <Store className="w-[18px] h-[18px] flex-shrink-0 text-emerald-500" />
            )}
            {(open || isMobile) && (
              <span className="flex-1">
                {isNavigatingToStore ? (lang === 'ar' ? 'جارٍ الفتح...' : 'Opening...') : t('nav.backToStore')}
              </span>
            )}
          </Link>
        </div>
        {(open || isMobile) && (
          <div className="mb-2 flex items-center justify-between gap-1.5 px-1">
            <button
              type="button"
              onClick={() => setIsReordering((prev) => !prev)}
              className={`flex items-center gap-1.5 text-[11px] font-bold px-2 py-1 rounded-md border transition-colors cursor-pointer ${
                isReordering
                  ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/40'
                  : 'text-[var(--admin-text-muted)] border-transparent hover:bg-[var(--admin-hover)] hover:text-[var(--admin-text)]'
              }`}
              title="تخصيص ترتيب عناصر القائمة"
            >
              <ArrowUpDown className="w-3 h-3" />
              <span>{isReordering ? 'إنهاء الترتيب' : 'ترتيب القائمة'}</span>
            </button>
            {(customOrder || hiddenItems.length > 0) && (
              <button
                type="button"
                onClick={resetSidebarOrder}
                className="p-1 rounded-md text-[var(--admin-text-muted)] hover:text-[var(--admin-primary)] hover:bg-[var(--admin-hover)] cursor-pointer"
                title="إعادة للترتيب والإظهار الافتراضي"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
          </div>
        )}
        {navItems.map(({ href, label, icon: Icon, badge }, idx) => {
          const isHidden = hiddenItems.includes(href);
          if (!isReordering && isHidden) return null;
          const isActive = href === '/admin' ? pathname === '/admin' : pathname.startsWith(href);
          const showLabel = isMobile || open;
          const activeBorder = lang === 'ar' ? 'border-r-2' : 'border-l-2';
          return (
            <div key={href} className={`flex items-center gap-1 transition-opacity ${isHidden ? 'opacity-45' : ''}`}>
              <Link
                href={href}
                onClick={() => { if (isMobile) setOpen(false); }}
                className={`flex-1 admin-sidebar-link flex items-center gap-3 px-3 py-2.5 text-sm font-semibold transition-all duration-200 group relative rounded-md ${isActive ? `active ${activeBorder} border-[var(--admin-sidebar-active)]` : `${activeBorder} border-transparent hover:bg-[var(--admin-hover)]`
                  }`}
              >
                <Icon className="w-[18px] h-[18px] flex-shrink-0 transition-colors" />
                {showLabel && (
                  <span className="flex-1 text-sm font-semibold">
                    {label}
                  </span>
                )}
                {badge !== undefined && badge > 0 && (
                  <span className={`text-white bg-emerald-600 text-[10px] font-bold rounded-full flex items-center justify-center flex-shrink-0 ${showLabel ? 'px-2 py-0.5 min-w-[20px]' : 'absolute top-1 left-1 w-4 h-4'}`}>
                    {badge > 99 ? '99+' : badge}
                  </span>
                )}
                {!showLabel && (
                  <div className="absolute right-full mr-3 bg-[var(--admin-card)] text-[var(--admin-text)] text-xs border border-[var(--admin-border)] px-2 py-1 rounded shadow-md whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
                    {label}
                  </div>
                )}
              </Link>
              {isReordering && showLabel && (
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleHideItem(href)}
                    className={`p-1 rounded border transition-colors cursor-pointer ${
                      isHidden
                        ? 'border-rose-500/40 bg-rose-500/10 text-rose-500'
                        : 'border-[var(--admin-border)] bg-[var(--admin-card)] text-[var(--admin-text-muted)] hover:text-[var(--admin-primary)]'
                    }`}
                    title={isHidden ? 'إظهار القسم' : 'إخفاء القسم'}
                  >
                    {isHidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => moveSidebarItem(idx, 'up')}
                    disabled={idx === 0}
                    className="p-1 rounded border border-[var(--admin-border)] bg-[var(--admin-card)] text-[var(--admin-text-muted)] hover:text-[var(--admin-primary)] disabled:opacity-30 cursor-pointer"
                    title="أعلى"
                  >
                    <ChevronUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveSidebarItem(idx, 'down')}
                    disabled={idx === navItems.length - 1}
                    className="p-1 rounded border border-[var(--admin-border)] bg-[var(--admin-card)] text-[var(--admin-text-muted)] hover:text-[var(--admin-primary)] disabled:opacity-30 cursor-pointer"
                    title="أسفل"
                  >
                    <ChevronDown className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Return to Store */}
      <div className="px-2 pb-2">
        <Link
          href="/"
          className="flex items-center gap-3 px-3 py-2.5 text-sm font-semibold rounded-md border border-[var(--admin-border)] hover:bg-[var(--admin-hover)] text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] transition-all group"
          title={t('nav.backToStore')}
          onClick={() => { if (isMobile) setOpen(false); }}
        >
          <Store className="w-[18px] h-[18px] flex-shrink-0 text-emerald-500" />
          {(open || isMobile) && <span className="flex-1">{t('nav.backToStore')}</span>}
        </Link>
      </div>

      {/* Dedicated Theme Toggle at the bottom of the sidebar */}
      <div className="p-2.5 border-t border-[var(--admin-border)] mt-auto">
        <button
          type="button"
          onClick={toggleTheme}
          className="admin-sidebar-theme-btn w-full flex items-center justify-between p-2 rounded-lg text-xs font-semibold border border-[var(--admin-border)] hover:bg-[var(--admin-hover)] transition-colors cursor-pointer"
          title={theme === 'dark' ? t('admin.lightMode') : t('admin.darkMode')}
        >
          <div className="flex items-center gap-2.5">
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400 flex-shrink-0" />
            ) : (
              <Moon className="w-4 h-4 text-indigo-500 flex-shrink-0" />
            )}
            {(open || isMobile) && (
              <span className="text-current font-medium">
                {theme === 'dark' ? t('admin.lightMode') : t('admin.darkMode')}
              </span>
            )}
          </div>
          {(open || isMobile) && (
            <span className="text-[10px] px-2 py-0.5 rounded font-bold bg-[var(--admin-hover)] text-current">
              {theme === 'dark' ? `☀️ ${t('admin.lightMode')}` : `🌙 ${t('admin.darkMode')}`}
            </span>
          )}
        </button>
      </div>
    </aside>
  );
}
