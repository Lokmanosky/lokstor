'use client';
import { usePathname, useRouter } from 'next/navigation';

import Link from 'next/link';
import { ShieldCheck, Lock, Sparkles, CreditCard, ShoppingCart, Search, Eye, EyeOff, X, UserPlus, LogOut, User, Globe, Moon, Sun, Settings, Menu, Bell, Smartphone, Download, Wrench, ExternalLink, ChevronDown } from 'lucide-react';
import { useStoreSettings, StoreSettingsProvider, DEFAULT_TICKER_ITEMS } from '@/lib/store-settings';
import { ReactNode, useState, useEffect } from 'react';
import { getLocalizedProductField, localizeCategoryName } from '@/lib/product-i18n';
import { useAuth } from '@/lib/auth-context';
import { useCart } from '@/lib/cart-context';
import { useTranslation } from '@/lib/i18n-context';
import { auth, db } from '@/lib/firebase';
import { collection, onSnapshot, doc, setDoc, getDoc, increment } from 'firebase/firestore';
import { signInWithEmailAndPassword, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, sendPasswordResetEmail } from 'firebase/auth';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { MobileBottomNav } from '@/components/MobileBottomNav';
import PullToRefresh from '@/components/PullToRefresh';
import PwaInstallPrompt from '@/components/PwaInstallPrompt';

const GoogleIcon = () => (
  <svg className="w-4 h-4" viewBox="0 0 24 24">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
  </svg>
);

export function TopTicker() {
  const s = useStoreSettings();
  const { lang } = useTranslation();

  if (s.tickerEnabled === false) return null;

  // Prevent flashing old default phrases before custom settings load
  if (!s.isLoaded) {
    return (
      <div className="bg-slate-100 dark:bg-[#131417] h-7 w-full flex items-center justify-center relative z-50 transition-colors animate-pulse" />
    );
  }

  const rawList = (s.tickerItems && s.tickerItems.length > 0) ? s.tickerItems : DEFAULT_TICKER_ITEMS;

  const COLOR_MAP: Record<string, string> = {
    amber: "text-amber-600 dark:text-amber-400",
    emerald: "text-emerald-600 dark:text-emerald-400",
    purple: "text-purple-600 dark:text-purple-400",
    rose: "text-rose-600 dark:text-rose-400",
    blue: "text-blue-600 dark:text-blue-400",
    cyan: "text-cyan-600 dark:text-cyan-400",
    orange: "text-orange-600 dark:text-orange-400",
    red: "text-red-600 dark:text-red-400",
    slate: "text-slate-700 dark:text-slate-200"
  };

  const defaultColors = ["amber", "emerald", "purple", "rose"];

  const tickerItems = rawList
    .map((item, originalIndex) => {
      const colorKey = item?.color || defaultColors[originalIndex % defaultColors.length];
      const colorClass = COLOR_MAP[colorKey] || COLOR_MAP.amber;
      const text = item?.text || '';
      const explicitHref = (item?.href || '').trim();
      const lowerText = text.toLowerCase();
      // Auto-link RedotPay / Visa card ticker phrases to /redotpay-promo-code unless custom link is set
      const autoHref =
        explicitHref ||
        (lowerText.includes('redotpay') ||
        lowerText.includes('ريدوت') ||
        lowerText.includes('loktech') ||
        lowerText.includes('lokstor') ||
        lowerText.includes('بطاقة فيزا') ||
        lowerText.includes('بطاقة')
          ? '/redotpay-promo-code'
          : '');
      return {
        icon: item?.icon ? <span className="text-amber-500 text-sm leading-none drop-shadow-sm">{item.icon}</span> : null,
        text,
        colorClass,
        href: autoHref,
      };
    })
    .filter(item => item.text.trim().length > 0);

  if (tickerItems.length === 0) return null;

  // Auto-fill and distribute items so that regardless of how many items remain (even 1 or 2),
  // they evenly share the entire track continuously without leaving any empty void or gap.
  const multiplier = Math.max(2, Math.ceil(8 / tickerItems.length));
  const fullBlockItems = Array.from({ length: multiplier }, () => tickerItems).flat();

  // Speed in seconds (default 25s, clamped between 8s and 60s)
  const speed = Math.max(8, Math.min(60, Number(s.tickerSpeed) || 25));
  // In Arabic, reverse direction so it flows naturally for RTL (opposite of English/French)
  const isRTL = lang === 'ar';

  const renderTickerContent = (item: { icon: ReactNode; text: string; colorClass: string; href: string }, key: string) => {
    const inner = (
      <>
        {item.icon}
        <span className={`tracking-wide whitespace-nowrap ${item.colorClass}`}>{item.text}</span>
      </>
    );

    if (item.href) {
      const isExternal = item.href.startsWith('http://') || item.href.startsWith('https://');
      if (isExternal) {
        return (
          <a
            key={key}
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 font-bold hover:opacity-80 hover:underline transition-opacity cursor-pointer whitespace-nowrap shrink-0"
          >
            {inner}
          </a>
        );
      }
      return (
        <Link
          key={key}
          href={item.href}
          className="flex items-center gap-2 font-bold hover:opacity-80 hover:underline transition-opacity cursor-pointer whitespace-nowrap shrink-0"
        >
          {inner}
        </Link>
      );
    }

    return (
      <div key={key} className="flex items-center gap-2 font-bold hover:opacity-80 transition-opacity cursor-default whitespace-nowrap shrink-0">
        {inner}
      </div>
    );
  };

  return (
    <div className="bg-slate-100 dark:bg-[#131417] text-[11px] sm:text-xs py-1.5 overflow-hidden flex items-center relative z-50 transition-colors" dir="ltr">
      <style>{`
        @keyframes marquee-scroll {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .marquee-wrapper {
          display: flex;
          width: max-content;
          animation: marquee-scroll ${speed}s linear infinite;
          animation-direction: ${isRTL ? 'reverse' : 'normal'};
        }
        .marquee-wrapper:hover {
          animation-play-state: paused;
        }
      `}</style>
      <div className="marquee-wrapper">
        {/* First block */}
        <div className="flex flex-nowrap items-center gap-8 sm:gap-14 pr-8 sm:pr-14" dir={isRTL ? 'rtl' : 'ltr'}>
          {fullBlockItems.map((item, i) => renderTickerContent(item, `blk1-${i}`))}
        </div>
        {/* Second block (duplicate for seamless loop) */}
        <div className="flex flex-nowrap items-center gap-8 sm:gap-14 pr-8 sm:pr-14" dir={isRTL ? 'rtl' : 'ltr'} aria-hidden="true">
          {fullBlockItems.map((item, i) => renderTickerContent(item, `blk2-${i}`))}
        </div>
      </div>
    </div>
  );
}

function NavBar() {
  const s = useStoreSettings();
  const { user, signOut, isAdmin } = useAuth();
  const { totalItems } = useCart();
  const { t, lang, setLang, formatCurrency } = useTranslation();
  const router = useRouter();
  const { requestPermission, permissionStatus } = usePushNotifications();

  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);
  const [catsDropdownOpen, setCatsDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [productsList, setProductsList] = useState<any[]>([]);
  const [storeCats, setStoreCats] = useState<{ id: string; name: string; slug: string; sortOrder?: number }[]>([]);
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  useEffect(() => {
    const unsubProds = onSnapshot(collection(db, 'products'), (snap) => {
      const list: any[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      setProductsList(list);
    });
    const unsubCats = onSnapshot(collection(db, 'storeCategories'), (snap) => {
      const list: any[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      list.sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
      setStoreCats(list);
    });
    return () => {
      unsubProds();
      unsubCats();
    };
  }, []);

  useEffect(() => {
    const handleGlobalSearch = (e: any) => {
      if (typeof e.detail === 'string') {
        setSearchQuery(e.detail);
      }
    };
    const handleOpenMenu = () => setMobileMenuOpen(true);
    window.addEventListener('store-search-query', handleGlobalSearch);
    window.addEventListener('open-mobile-menu', handleOpenMenu);
    return () => {
      window.removeEventListener('store-search-query', handleGlobalSearch);
      window.removeEventListener('open-mobile-menu', handleOpenMenu);
    };
  }, []);

  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    window.dispatchEvent(new CustomEvent('store-search-query', { detail: val }));
    if (window.location.pathname === '/') {
      const url = new URL(window.location.href);
      if (val.trim()) {
        url.searchParams.set('q', val);
      } else {
        url.searchParams.delete('q');
      }
      window.history.replaceState({}, '', url.toString());
    }
  };

  const matchingProducts = searchQuery.trim()
    ? productsList.filter(p => {
        const q = searchQuery.trim().toLowerCase();
        return (
          (p.name || '').toLowerCase().includes(q) ||
          (p.nameEn || '').toLowerCase().includes(q) ||
          (p.nameFr || '').toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q) ||
          (p.descriptionEn || '').toLowerCase().includes(q) ||
          (p.descriptionFr || '').toLowerCase().includes(q) ||
          (p.type || '').toLowerCase().includes(q)
        );
      }).slice(0, 6)
    : [];

  const TRENDING_SEARCH_TAGS = ['Gemini', 'Claude', 'ChatGPT', 'Canva', 'CapCut', 'PUBG', 'Netflix'];

  const featuredSearchProducts = (() => {
    const published = productsList.filter((p) => p.status !== 'draft' && p.status !== 'hidden');
    const priorityRegex = /gemini|claude|chatgpt/i;
    const priority = published.filter((p) => priorityRegex.test(p.name || ''));
    const rest = published.filter((p) => !priorityRegex.test(p.name || '') && p.status !== 'out_of_stock');
    return [...priority, ...rest].slice(0, 6);
  })();

  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  // Open login modal with fresh, clean state
  const openLoginModal = () => {
    setError('');
    setSuccess('');
    setLoading(false);
    setGoogleLoading(false);
    setIsLoginModalOpen(true);
  };

  // Listen for global open-login-modal custom event and URL query params (?login=1 or #login)
  useEffect(() => {
    const handleOpenLogin = () => openLoginModal();
    window.addEventListener('open-login-modal', handleOpenLogin);

    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.search);
      if (searchParams.get('login') === '1' || window.location.hash === '#login') {
        openLoginModal();
      }
    }

    return () => {
      window.removeEventListener('open-login-modal', handleOpenLogin);
    };
  }, []);

  // Safe signOut with complete state reset
  const handleSignOut = async () => {
    try {
      await signOut();
      setMobileMenuOpen(false);
      setIsLoginModalOpen(false);
      setError('');
      setSuccess('');
      setEmail('');
      setPassword('');
      setLoading(false);
      setGoogleLoading(false);
    } catch (e) {
      console.error('Sign out error:', e);
    }
  };

  // Auto-close login modal when user changes/logs in
  useEffect(() => {
    if (user && isLoginModalOpen) {
      setIsLoginModalOpen(false);
      setError('');
      setSuccess('');
      setEmail('');
      setPassword('');
      setLoading(false);
    }
  }, [user, isLoginModalOpen]);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem('store-theme') as 'light' | 'dark' | null;
      const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      const isDark = savedTheme ? savedTheme === 'dark' : prefersDark;
      setTheme(isDark ? 'dark' : 'light');
      document.documentElement.classList.toggle('dark', isDark);

      const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
      const onSystemThemeChange = (e: MediaQueryListEvent) => {
        if (!localStorage.getItem('store-theme')) {
          setTheme(e.matches ? 'dark' : 'light');
          document.documentElement.classList.toggle('dark', e.matches);
        }
      };
      mq?.addEventListener?.('change', onSystemThemeChange);
      return () => mq?.removeEventListener?.('change', onSystemThemeChange);
    } catch {
      const isDark = document.documentElement.classList.contains('dark');
      setTheme(isDark ? 'dark' : 'light');
    }
  }, []);

  const handleToggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    document.documentElement.classList.toggle('dark', nextTheme === 'dark');
    try {
      localStorage.setItem('store-theme', nextTheme);
      localStorage.setItem('adminTheme', nextTheme);
    } catch {}
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/?q=${encodeURIComponent(searchQuery.trim())}`);
      setMobileMenuOpen(false);
      setIsSearchFocused(false);
    }
  };

  const handleNavCategory = (tab: string) => {
    setMobileMenuOpen(false);
    window.dispatchEvent(new CustomEvent('store-category-select', { detail: tab }));
    if (typeof window !== 'undefined') {
      if (window.location.pathname === '/') {
        const section = document.getElementById('products-section');
        if (section) {
          section.scrollIntoView({ behavior: 'smooth' });
        }
      } else {
        router.push(`/?tab=${tab}`);
      }
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      setSuccess(t('auth.loginSuccess'));
      setTimeout(() => {
        setIsLoginModalOpen(false);
        setSuccess('');
        setLoading(false);
      }, 800);
    } catch (err: any) {
      setLoading(false);
      setError(
        err?.message?.includes('auth/invalid-credential')
          ? (lang === 'ar' ? 'البريد أو كلمة المرور غير صحيحة' : lang === 'fr' ? 'Email ou mot de passe incorrect' : 'Invalid email or password')
          : (lang === 'ar' ? 'حدث خطأ أثناء الدخول' : lang === 'fr' ? 'Une erreur est survenue lors de la connexion' : 'Error occurred during login')
      );
    }
  };

  const handleResetPassword = async () => {
    if (!email) {
      setError(lang === 'ar' ? 'يرجى إدخال بريدك الإلكتروني أولاً لإرسال رابط الاستعادة' : lang === 'fr' ? 'Veuillez saisir votre adresse e-mail d\'abord' : 'Please enter your email first to send the reset link');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, email);
      setSuccess(t('auth.resetLinkSent'));
    } catch (err: any) {
      setError(t('auth.resetLinkFailed'));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setGoogleLoading(true);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    try {
      await signInWithPopup(auth, provider);
      setIsLoginModalOpen(false);
    } catch (err: any) {
      console.error('Google sign-in error:', err);
      if (err?.code === 'auth/popup-closed-by-user' || err?.code === 'auth/cancelled-popup-request') {
        return;
      }
      if (err?.code === 'auth/popup-blocked') {
        try {
          await signInWithRedirect(auth, provider);
          return;
        } catch {
          setError('تم حظر النافذة المنبثقة من المتصفح (Brave/Chrome). يرجى الضغط على أيقونة الدرع أو القفل في شريط العنوان والسماح بالنوافذ.');
        }
      } else if (err?.code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
        setError(`هذا النطاق (${host}) غير مصرح به في Firebase Auth. أضفه في إعدادات Firebase أو افتح عبر http://localhost:3000`);
      } else {
        setError(err?.message || 'تعذّر تسجيل الدخول عبر Google، حاول مجدداً');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <>
    <header className="sticky top-0 z-50 border-b border-[var(--store-border)] text-[var(--store-text)] store-header bg-[var(--store-bg)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
        
        {/* Right (Menu Toggle & Logo & Links) */}
        <div className="flex items-center gap-2 sm:gap-4 min-w-0">
          {/* Mobile Menu Toggle Button (تم نقله إلى شريط التنقل السفلي في الجوال) */}
          <button 
            onClick={() => setMobileMenuOpen(true)}
            aria-label={t('nav.menu')}
            className="hidden w-8 h-8 sm:w-10 sm:h-10 items-center justify-center border border-[var(--store-border)] rounded-xl text-[var(--store-text)] hover:text-emerald-500 hover:border-emerald-500/50 hover:bg-[var(--store-card)] transition-all flex-shrink-0 cursor-pointer shadow-2xs active:scale-95"
            title={t('nav.menu')}
          >
            <Menu className="w-4 h-4 sm:w-5 sm:h-5 text-[var(--store-text)]" />
          </button>

          <Link href="/" className="flex items-center gap-2 sm:gap-2.5 group flex-shrink-0 py-1.5 overflow-visible">
            <img 
              src={s.logoImageUrl || '/logo-round.png'} 
              alt={s.storeName || 'logo'} 
              className="w-9 h-9 sm:w-11 sm:h-11 rounded-full object-cover flex-shrink-0 brand-ball-bounce" 
            />
            <span
              dir="ltr"
              className="font-black text-sm sm:text-base text-[var(--store-text)] uppercase whitespace-nowrap select-none inline-flex items-center overflow-visible py-1 brand-word-stretch"
              aria-label={s.storeName}
            >
              {(s.storeName || 'LOKSTOR').split('').map((ch, idx) => (
                <span
                  key={idx}
                  className={idx < 2 ? 'brand-lead-dance' : 'brand-letter-dance'}
                  style={{ animationDelay: `${idx < 2 ? idx * 90 : 180 + (idx - 2) * 85}ms` }}
                >
                  {ch === ' ' ? '\u00A0' : ch}
                </span>
              ))}
            </span>
          </Link>
          
          {/* Menu Links with Categories Dropdown (clean, uncluttered, synced with storeCategories) */}
          <nav className="hidden md:flex items-center gap-4 lg:gap-5 text-sm font-medium text-[var(--store-text)] dark:text-white">
            <Link href="/?tab=all" onClick={() => { handleNavCategory('all'); setCatsDropdownOpen(false); }} className="hover:text-emerald-500 transition-colors whitespace-nowrap">
              {lang === 'ar' ? 'الرئيسية' : lang === 'fr' ? 'Accueil' : 'Home'}
            </Link>

            {/* Categories Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setCatsDropdownOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl transition-colors whitespace-nowrap cursor-pointer ${
                  catsDropdownOpen
                    ? 'bg-[var(--store-card)] text-emerald-500'
                    : 'hover:text-emerald-500'
                }`}
              >
                <span>{lang === 'ar' ? 'الأقسام' : lang === 'fr' ? 'Catégories' : 'Categories'}</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${catsDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {catsDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setCatsDropdownOpen(false)} />
                  <div className="absolute top-full start-0 mt-2 w-60 bg-[var(--store-card)] border border-[var(--store-border)] rounded-2xl shadow-2xl p-1.5 z-50 space-y-0.5">
                    <Link
                      href="/?tab=all"
                      onClick={() => { handleNavCategory('all'); setCatsDropdownOpen(false); }}
                      className="flex items-center justify-between px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-[var(--store-text)] hover:bg-[var(--store-hover)] hover:text-emerald-500 transition-colors"
                    >
                      <span>{t('nav.all')}</span>
                    </Link>
                    {storeCats.length > 0 ? (
                      storeCats.map((cat) => {
                        const tabKey = (cat.slug || cat.name || '').trim();
                        const cleanName = localizeCategoryName(cat.name, lang);
                        return (
                          <Link
                            key={cat.id}
                            href={`/?tab=${encodeURIComponent(tabKey)}`}
                            onClick={() => { handleNavCategory(tabKey); setCatsDropdownOpen(false); }}
                            className="flex items-center justify-between px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-[var(--store-text)] hover:bg-[var(--store-hover)] hover:text-emerald-500 transition-colors"
                          >
                            <span>{cleanName}</span>
                          </Link>
                        );
                      })
                    ) : (
                      <>
                        <Link href="/?tab=digital" onClick={() => { handleNavCategory('digital'); setCatsDropdownOpen(false); }} className="block px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-[var(--store-text)] hover:bg-[var(--store-hover)] hover:text-emerald-500 transition-colors">{t('nav.digital')}</Link>
                        <Link href="/?tab=subscription" onClick={() => { handleNavCategory('subscription'); setCatsDropdownOpen(false); }} className="block px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-[var(--store-text)] hover:bg-[var(--store-hover)] hover:text-emerald-500 transition-colors">{t('nav.subs')}</Link>
                        <Link href="/?tab=games" onClick={() => { handleNavCategory('games'); setCatsDropdownOpen(false); }} className="block px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-[var(--store-text)] hover:bg-[var(--store-hover)] hover:text-emerald-500 transition-colors">{t('nav.games').replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\s]+/u, '').trim()}</Link>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>

            <Link href="/faq" onClick={() => setCatsDropdownOpen(false)} className="hover:text-emerald-500 transition-colors whitespace-nowrap">
              {lang === 'ar' ? 'الأسئلة الشائعة' : lang === 'fr' ? 'FAQ' : 'FAQ'}
            </Link>
            <Link href="/contact" onClick={() => setCatsDropdownOpen(false)} className="hover:text-emerald-500 transition-colors whitespace-nowrap">
              {lang === 'ar' ? 'تواصل معنا' : lang === 'fr' ? 'Contact' : 'Contact Us'}
            </Link>
            {s.heroPhrases?.promoBannerEnabled !== false && (
              <Link
                href={s.heroPhrases?.promoBannerHref || '/redotpay-promo-code'}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500 hover:text-white text-xs font-bold transition-all whitespace-nowrap"
              >
                {(s.heroPhrases?.promoBannerIcon ?? '💳') ? <span>{s.heroPhrases?.promoBannerIcon ?? '💳'}</span> : null}
                <span>{lang === 'ar' ? 'كود RedotPay' : lang === 'fr' ? 'Code RedotPay' : 'RedotPay Code'}</span>
              </Link>
            )}
          </nav>
        </div>

        {/* Search Panel below top bar */}
        {isSearchFocused && (
            <>
              <div className="fixed inset-0 z-40 bg-[rgba(0,0,0,0.6)] backdrop-blur-[1px]" onClick={() => setIsSearchFocused(false)} />
              <div className="fixed top-[72px] left-1/2 -translate-x-1/2 w-[92vw] max-w-2xl bg-[var(--store-card)] border border-[var(--store-border)] rounded-2xl shadow-2xl overflow-hidden z-50 p-4 space-y-3 max-h-[75vh] overflow-y-auto custom-scrollbar">
                {/* Search Input inside opened bar */}
                <form onSubmit={handleSearch} className="relative flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      autoFocus
                      value={searchQuery}
                      onChange={(e) => handleSearchChange(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') setIsSearchFocused(false);
                      }}
                      placeholder={t('nav.search')}
                      className="w-full bg-[var(--store-bg)] dark:bg-[var(--surface-2)] border border-[var(--border,var(--store-border))] text-sm text-[var(--store-text)] rounded-xl px-4 py-2.5 pl-9 pr-10 focus:outline-none focus:border-[var(--accent,#10B981)] transition-colors placeholder:text-[var(--store-text-muted)]"
                    />
                    <Search className="w-4 h-4 text-emerald-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => handleSearchChange('')}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--store-text-muted)] hover:text-[var(--store-text)] p-0.5 cursor-pointer"
                        title={lang === 'ar' ? 'مسح' : 'Clear'}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsSearchFocused(false)}
                    className="w-10 h-10 flex items-center justify-center rounded-xl border border-[var(--store-border)] text-[var(--store-text-muted)] hover:text-[var(--store-text)] hover:bg-[var(--store-hover)] transition-colors shrink-0 cursor-pointer"
                    aria-label="Close search"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </form>
                {/* Trending Tags */}
                <div className="flex items-center gap-1.5 flex-wrap pb-2 border-b border-[var(--store-border)]">
                  <span className="text-[11px] font-black text-emerald-500 flex items-center gap-1 ml-1">
                    <span>📈</span>
                    <span>{lang === 'ar' ? 'شائع:' : lang === 'fr' ? 'Tendances :' : 'Trending:'}</span>
                  </span>
                  {TRENDING_SEARCH_TAGS.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => handleSearchChange(tag)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                        searchQuery.toLowerCase() === tag.toLowerCase()
                          ? 'bg-emerald-500 text-slate-950 border-emerald-500'
                          : 'bg-[var(--store-bg)] text-[var(--store-text)] border-[var(--store-border)] hover:border-emerald-500/60'
                      }`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>

                {searchQuery.trim().length > 0 ? (
                  <>
                    <div className="px-1 py-1 text-[11px] font-bold text-[var(--store-text-muted)] flex justify-between">
                      <span>{t('nav.matchingProducts')}</span>
                      <span>{matchingProducts.length} {t('nav.results')}</span>
                    </div>
                    {matchingProducts.length === 0 ? (
                      <div className="py-6 text-center text-xs text-[var(--store-text-muted)]">
                        {t('nav.noResults')} &quot;{searchQuery}&quot;
                      </div>
                    ) : (
                      matchingProducts.map(p => (
                        <Link
                          key={p.id}
                          href={`/product/${p.id}`}
                          onClick={() => setIsSearchFocused(false)}
                          className="flex items-center justify-between gap-3 p-2 rounded-xl bg-[var(--store-bg)]/60 border border-transparent hover:border-emerald-500/40 hover:bg-[var(--store-hover)] transition-all group"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={(p.imageUrl || p.image || '').replace(/^"+|"+$/g, '')}
                              alt={p.name}
                              className="w-10 h-10 rounded-xl object-contain bg-[var(--store-bg)] border border-[var(--store-border)] shrink-0 p-0.5"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[var(--store-text)] truncate group-hover:text-emerald-500 transition-colors">
                                {getLocalizedProductField(p, 'name', lang)}
                              </div>
                              <div className="text-[10px] font-semibold flex items-center gap-1 mt-0.5 text-[var(--store-text-muted)]">
                                <span className={`w-1.5 h-1.5 rounded-full ${p.status === 'out_of_stock' ? 'bg-rose-500' : 'bg-emerald-500'}`} />
                                <span>{p.status === 'out_of_stock' ? t('store.outOfStock') : (lang === 'ar' ? 'متوفر للتفعيل' : 'Available')}</span>
                              </div>
                            </div>
                          </div>
                          <span className="text-[11px] font-black px-2.5 py-1 rounded-lg bg-[var(--store-card)] border border-[var(--store-border)] text-[var(--store-text)] shrink-0 tabular-nums">
                            {formatCurrency(p.price)}
                          </span>
                        </Link>
                      ))
                    )}
                    {matchingProducts.length > 0 && (
                      <button
                        type="button"
                        onClick={(e) => handleSearch(e)}
                        className="w-full text-center py-2 text-xs font-bold text-emerald-500 hover:bg-emerald-500/10 rounded-lg transition-colors border-t border-[var(--store-border)] mt-1 cursor-pointer"
                      >
                        {t('nav.viewAllResults')}
                      </button>
                    )}
                  </>
                ) : (
                  <div className="space-y-1.5">
                    <div className="px-1 py-0.5 text-[11px] font-black text-[var(--store-text-muted)] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                      <span>{lang === 'ar' ? 'الأكثر مبيعاً والاشتراكات المقترحة' : lang === 'fr' ? 'Meilleures ventes & suggestions' : 'Best sellers & suggestions'}</span>
                    </div>
                    {featuredSearchProducts.map((p) => (
                      <Link
                        key={p.id}
                        href={`/product/${p.id}`}
                        onClick={() => setIsSearchFocused(false)}
                        className="flex items-center justify-between gap-3 p-2 rounded-xl bg-[var(--store-bg)]/60 border border-transparent hover:border-emerald-500/40 hover:bg-[var(--store-hover)] transition-all group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={(p.imageUrl || p.image || '').replace(/^"+|"+$/g, '')}
                            alt={p.name}
                            className="w-10 h-10 rounded-xl object-contain bg-[var(--store-bg)] border border-[var(--store-border)] shrink-0 p-0.5"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[var(--store-text)] truncate group-hover:text-emerald-500 transition-colors">
                              {getLocalizedProductField(p, 'name', lang)}
                            </div>
                            <div className="text-[10px] font-semibold flex items-center gap-1 mt-0.5 text-[var(--store-text-muted)]">
                              <span className={`w-1.5 h-1.5 rounded-full ${p.status === 'out_of_stock' ? 'bg-rose-500' : 'bg-emerald-500'}`} />
                              <span>{p.status === 'out_of_stock' ? t('store.outOfStock') : (lang === 'ar' ? 'متوفر للتفعيل' : 'Available')}</span>
                            </div>
                          </div>
                        </div>
                        <span className="text-[11px] font-black px-2.5 py-1 rounded-lg bg-[var(--store-card)] border border-[var(--store-border)] text-[var(--store-text)] shrink-0 tabular-nums">
                          {formatCurrency(p.price)}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

        {/* Left (Theme, Lang, Auth, Cart) */}
        <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
          
          {/* Search, Theme & Language Toggles */}
          <div className="flex items-center gap-1 border-l border-[var(--store-border)] pl-1 sm:pl-2 ml-0.5 sm:ml-1 relative">
            <button
              type="button"
              onClick={() => setIsSearchFocused((v) => !v)}
              aria-label={t('nav.search')}
              title={t('nav.search')}
              className={`hidden md:flex w-8 h-8 sm:w-10 sm:h-10 items-center justify-center rounded-xl border transition-all flex-shrink-0 cursor-pointer shadow-2xs active:scale-95 ${
                isSearchFocused
                  ? 'border-emerald-500 bg-emerald-500/15 text-emerald-500'
                  : 'border-[var(--store-border)] text-[var(--store-text-muted)] hover:text-emerald-500 hover:border-emerald-500/50 hover:bg-[var(--store-card)]'
              }`}
            >
              <Search className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
            <button 
              onClick={handleToggleTheme}
              className="w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl border border-[var(--store-border)] text-[var(--store-text-muted)] hover:text-amber-400 hover:border-amber-400/40 hover:bg-[var(--store-card)] transition-all flex-shrink-0 cursor-pointer shadow-2xs active:scale-95"
              title={t('nav.toggleTheme')} aria-label={t('nav.toggleTheme')}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400" /> : <Moon className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-400" />}
            </button>
            
            {permissionStatus !== 'granted' && (
              <button 
                onClick={requestPermission}
                className="w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl border border-[var(--store-border)] text-[var(--store-text-muted)] hover:text-rose-500 hover:border-rose-500/40 hover:bg-[var(--store-card)] transition-all flex-shrink-0 cursor-pointer shadow-2xs active:scale-95 relative"
                title={t('nav.notifications')} aria-label={t('nav.notifications')}
              >
                <Bell className="w-4 h-4 sm:w-5 sm:h-5 text-rose-500" />
                <span className="absolute top-1 right-1 w-2 h-2 bg-rose-500 rounded-full animate-ping"></span>
              </button>
            )}

            <div className="relative flex-shrink-0">
              <button 
                onClick={() => setLangDropdownOpen(!langDropdownOpen)}
                className="w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl border border-[var(--store-border)] text-[var(--store-text-muted)] hover:text-blue-500 hover:border-blue-500/40 hover:bg-[var(--store-card)] transition-all flex-shrink-0 cursor-pointer shadow-2xs active:scale-95"
                title={t('nav.changeLang')} aria-label={t('nav.changeLang')}
              >
                <Globe className="w-4 h-4 sm:w-5 sm:h-5 text-blue-500" />
              </button>
              
              {langDropdownOpen && (
                <div className="absolute top-11 left-0 w-32 bg-[var(--store-bg)] border border-[var(--store-border)] rounded-xl shadow-2xl overflow-hidden z-50">
                  <div className="flex flex-col text-sm">
                    <button onClick={() => {setLang('ar'); setLangDropdownOpen(false)}} className={`text-right px-4 py-2.5 hover:bg-[var(--store-card)] transition-colors ${lang === 'ar' ? 'text-emerald-400 font-bold' : 'text-[var(--store-text)]'}`}>العربية</button>
                    <button onClick={() => {setLang('en'); setLangDropdownOpen(false)}} className={`text-right px-4 py-2.5 hover:bg-[var(--store-card)] transition-colors ${lang === 'en' ? 'text-emerald-400 font-bold' : 'text-[var(--store-text)]'}`}>English</button>
                    <button onClick={() => {setLang('fr'); setLangDropdownOpen(false)}} className={`text-right px-4 py-2.5 hover:bg-[var(--store-card)] transition-colors ${lang === 'fr' ? 'text-emerald-400 font-bold' : 'text-[var(--store-text)]'}`}>Français</button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Auth section */}
          <div className="flex items-center gap-1 sm:gap-2 border-l border-[var(--store-border)] pl-1 sm:pl-2 ml-0.5 sm:ml-1">
            {user ? (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <Link 
                  href="/account"
                  className="hidden sm:flex items-center gap-2 text-xs font-bold text-[var(--store-text)] hover:text-[var(--store-primary)] transition-colors px-2 py-1.5 rounded-xl hover:bg-[var(--store-card)]"
                  title={t('nav.myAccount')}
                >
                  <div className="w-8 h-8 rounded-full bg-[var(--store-primary)]/10 border border-[var(--store-primary)]/20 flex items-center justify-center text-[var(--store-primary)]">
                    <User className="w-4.5 h-4.5" />
                  </div>
                  <span className="hidden lg:inline truncate max-w-[100px]">{user.displayName || user.email?.split('@')[0]}</span>
                </Link>

                {isAdmin && (
                  <Link 
                    href="/admin"
                    className="w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl border border-amber-500/30 text-amber-400 hover:bg-amber-500/10 transition-all flex-shrink-0 cursor-pointer shadow-2xs active:scale-95"
                    title={t('nav.admin')}
                  >
                    <Settings className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400" />
                  </Link>
                )}

                <button 
                  onClick={handleSignOut}
                  className="w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl border border-red-500/20 text-red-500 hover:text-red-400 hover:bg-red-500/10 transition-all flex-shrink-0 cursor-pointer shadow-2xs active:scale-95"
                  title={t('nav.logout')}
                >
                  <LogOut className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1 sm:gap-2">
                <button 
                  onClick={openLoginModal}
                  className="w-8 h-8 sm:w-auto sm:px-3 sm:py-2 flex items-center justify-center rounded-xl border border-[var(--store-border)] text-xs font-bold text-[var(--store-text)] hover:bg-[var(--store-card)] hover:border-emerald-500/40 transition-all flex-shrink-0 cursor-pointer shadow-2xs"
                  title={t('nav.login')}
                >
                  <User className="w-4 h-4 sm:hidden text-[var(--store-text-muted)]" />
                  <span className="hidden sm:inline">{t('nav.login')}</span>
                </button>
                <Link 
                  href="/register" 
                  onClick={() => {
                    if (typeof window !== 'undefined') {
                      sessionStorage.setItem('post_login_redirect', window.location.pathname + window.location.search);
                    }
                  }}
                  className="hidden sm:flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 bg-[var(--store-text)] text-[var(--store-bg)] rounded-xl hover:opacity-90 transition-opacity shadow-xs"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{t('nav.register')}</span>
                </Link>
              </div>
            )}
          </div>
          
          {/* Cart Icon (مخفي في الجوال لوجوده في الزر العائم في الأسفل) */}
          <Link 
            href="/cart" 
            onClick={(e) => {
              if (!user) {
                e.preventDefault();
                openLoginModal();
                setError(t('product.loginToast'));
              }
            }}
            aria-label={t('nav.cart')} 
            className="hidden md:flex w-8 h-8 sm:w-10 sm:h-10 items-center justify-center border border-[var(--store-border)] rounded-xl text-[var(--store-text-muted)] hover:text-amber-500 hover:border-amber-500/40 hover:bg-[var(--store-card)] transition-all relative flex-shrink-0 cursor-pointer shadow-2xs active:scale-95"
            title={t('nav.cart')}
          >
            <ShoppingCart className="w-4 h-4 sm:w-5 sm:h-5 text-amber-500" />
            {totalItems > 0 && (
              <span className="absolute -top-1.5 -right-1.5 w-4.5 h-4.5 bg-red-500 text-white text-[10px] font-black flex items-center justify-center rounded-full ring-2 ring-[var(--store-bg)] shadow-xs">
                {totalItems > 9 ? '+9' : totalItems}
              </span>
            )}
          </Link>
        </div>

      </div>
    </header>


    {/* Mobile Menu Sidebar */}
    {mobileMenuOpen && (
      <div 
        className="md:hidden fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm cursor-pointer animate-in fade-in duration-200"
        onClick={() => setMobileMenuOpen(false)}
      >
        <div 
          className="absolute top-0 right-0 h-full w-72 sm:w-80 bg-[var(--store-bg)] border-l border-[var(--store-border)] shadow-2xl flex flex-col cursor-default animate-in slide-in-from-right duration-200"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="h-16 flex items-center justify-between px-5 border-b border-[var(--store-border)]">
            <span className="font-black text-base text-[var(--store-text)]">{t('nav.menu')}</span>
            <button 
              onClick={() => setMobileMenuOpen(false)} 
              aria-label={t('nav.close')} 
              className="p-2 rounded-lg text-[var(--store-text-muted)] hover:text-[var(--store-text)] hover:bg-[var(--store-card)] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          
          <div className="p-4 flex-1 flex flex-col gap-5 overflow-y-auto">
            {/* Search */}
            <div className="relative">
              <form onSubmit={handleSearch} className="relative">
                <input 
                  type="text" 
                  value={searchQuery} 
                  onChange={(e) => handleSearchChange(e.target.value)} 
                  placeholder={t("nav.search")} 
                  className="w-full bg-[var(--store-card)] border border-[var(--store-border)] text-sm rounded-xl px-4 py-3 pr-10 pl-8 focus:outline-none focus:border-emerald-500 transition-colors text-[var(--store-text)]" 
                />
                <Search className="w-4 h-4 text-[var(--store-text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                {searchQuery && (
                  <button 
                    type="button" 
                    onClick={() => handleSearchChange('')}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--store-text-muted)] p-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </form>

              {/* Mobile instant live results list */}
              {searchQuery.trim().length > 0 && (
                <div className="mt-2 bg-[var(--store-card)] border border-[var(--store-border)] rounded-xl p-2 space-y-1 max-h-56 overflow-y-auto">
                  <div className="px-2 py-1 text-[10px] font-bold text-[var(--store-text-muted)] border-b border-[var(--store-border)] flex justify-between">
                    <span>{t('nav.matchingProducts')}</span>
                    <span>{matchingProducts.length} {t('nav.results')}</span>
                  </div>
                  {matchingProducts.length === 0 ? (
                    <div className="py-4 text-center text-xs text-[var(--store-text-muted)]">
                      {t('nav.noResults')} "{searchQuery}"
                    </div>
                  ) : (
                    matchingProducts.map(p => (
                      <Link
                        key={p.id}
                        href={`/product/${p.id}`}
                        onClick={() => setMobileMenuOpen(false)}
                        className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-[var(--store-hover)] transition-colors"
                      >
                        <img 
                          src={(p.imageUrl || p.image || '').replace(/^"+|"+$/g, '')} 
                          alt={p.name} 
                          className="w-8 h-8 rounded object-cover border border-[var(--store-border)] flex-shrink-0"
                        />
                        <div className="flex-1 min-w-0 text-right">
                          <div className="text-xs font-bold text-[var(--store-text)] truncate">{p.name}</div>
                          <div className="text-[10px] text-emerald-500 font-bold">{formatCurrency(p.price)}</div>
                        </div>
                      </Link>
                    ))
                  )}
                  {matchingProducts.length > 0 && (
                    <button
                      type="button"
                      onClick={(e) => handleSearch(e)}
                      className="w-full text-center py-1.5 text-xs font-bold text-emerald-500 border-t border-[var(--store-border)] mt-1 cursor-pointer"
                    >
                      {t('nav.viewAllResults')}
                    </button>
                  )}
                </div>
              )}
            </div>
            
            {/* الأقسام الرئيسية */}
            <div className="space-y-2">
              <span className="text-[11px] font-bold text-[var(--store-text-muted)] px-1">{t('nav.mainSections')}</span>
              <nav className="flex flex-col gap-2">
                <Link 
                  href="/?tab=all" 
                  onClick={() => handleNavCategory('all')}
                  className="flex items-center justify-between px-4 py-3 rounded-xl bg-[var(--store-card)] border border-[var(--store-border)] hover:border-emerald-500/50 hover:bg-emerald-500/5 text-sm sm:text-base font-bold text-[var(--store-text)] transition-all active:scale-[0.98] cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                    <span>{t('nav.all')}</span>
                  </div>
                  <span className="text-xs text-[var(--store-text-muted)] opacity-60">←</span>
                </Link>

                {storeCats.length > 0 ? (
                  storeCats.map((cat) => {
                    const tabKey = (cat.slug || cat.name || '').trim();
                    const cleanName = (cat.name || '').replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\s]+/u, '').trim() || cat.name;
                    return (
                      <Link
                        key={cat.id}
                        href={`/?tab=${encodeURIComponent(tabKey)}`}
                        onClick={() => handleNavCategory(tabKey)}
                        className="flex items-center justify-between px-4 py-3 rounded-xl bg-[var(--store-card)] border border-[var(--store-border)] hover:border-emerald-500/50 hover:bg-emerald-500/5 text-sm sm:text-base font-bold text-[var(--store-text)] transition-all active:scale-[0.98] cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/70"></span>
                          <span>{cleanName}</span>
                        </div>
                        <span className="text-xs text-[var(--store-text-muted)] opacity-60">←</span>
                      </Link>
                    );
                  })
                ) : (
                  <>
                    <Link 
                      href="/?tab=digital" 
                      onClick={() => handleNavCategory('digital')}
                      className="flex items-center justify-between px-4 py-3 rounded-xl bg-[var(--store-card)] border border-[var(--store-border)] hover:border-emerald-500/50 hover:bg-emerald-500/5 text-sm sm:text-base font-bold text-[var(--store-text)] transition-all active:scale-[0.98] cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
                        <span>{t('nav.digital')}</span>
                      </div>
                      <span className="text-xs text-[var(--store-text-muted)] opacity-60">←</span>
                    </Link>

                    <Link 
                      href="/?tab=subscription" 
                      onClick={() => handleNavCategory('subscription')}
                      className="flex items-center justify-between px-4 py-3 rounded-xl bg-[var(--store-card)] border border-[var(--store-border)] hover:border-emerald-500/50 hover:bg-emerald-500/5 text-sm sm:text-base font-bold text-[var(--store-text)] transition-all active:scale-[0.98] cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-purple-500"></span>
                        <span>{t('nav.subs')}</span>
                      </div>
                      <span className="text-xs text-[var(--store-text-muted)] opacity-60">←</span>
                    </Link>

                    <Link 
                      href="/?tab=games" 
                      onClick={() => handleNavCategory('games')}
                      className="flex items-center justify-between px-4 py-3 rounded-xl bg-[var(--store-card)] border border-[var(--store-border)] hover:border-emerald-500/50 hover:bg-emerald-500/5 text-sm sm:text-base font-bold text-[var(--store-text)] transition-all active:scale-[0.98] cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                        <span>{t('nav.games').replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\s]+/u, '').trim()}</span>
                      </div>
                      <span className="text-xs text-[var(--store-text-muted)] opacity-60">←</span>
                    </Link>
                  </>
                )}

                {s.heroPhrases?.promoBannerEnabled !== false && (
                  <Link
                    href={s.heroPhrases?.promoBannerHref || '/redotpay-promo-code'}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-between px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 hover:bg-emerald-500/15 text-sm sm:text-base font-bold text-emerald-600 dark:text-emerald-400 transition-all active:scale-[0.98] cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      {(s.heroPhrases?.promoBannerIcon ?? '💳') ? <span>{s.heroPhrases?.promoBannerIcon ?? '💳'}</span> : null}
                      <span>{lang === 'ar' ? 'كود برومو RedotPay (خصم 2$ - 20$)' : lang === 'fr' ? 'Code Promo RedotPay (-2$ / -20$)' : 'RedotPay Promo Code ($2 - $20 OFF)'}</span>
                    </div>
                    <span className="text-xs opacity-70">←</span>
                  </Link>
                )}
              </nav>
            </div>

            {/* الحساب الشخصي */}
            {user ? (
              <div className="space-y-2 pt-1">
                <span className="text-[11px] font-bold text-[var(--store-text-muted)] px-1">{t('nav.personalAccount')}</span>
                <div className="flex flex-col gap-2">
                  <Link 
                    href="/account" 
                    onClick={() => setMobileMenuOpen(false)} 
                    className="flex items-center gap-3 px-4 py-3 rounded-xl bg-[var(--store-card)] border border-[var(--store-border)] hover:border-emerald-500/50 text-sm sm:text-base font-bold text-[var(--store-text)] transition-all active:scale-[0.98] cursor-pointer shadow-xs"
                  >
                    <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0">
                      <User className="w-4 h-4" />
                    </div>
                    <span>{t('nav.myAccount')}</span>
                  </Link>

                  {isAdmin && (
                    <Link 
                      href="/admin" 
                      onClick={() => setMobileMenuOpen(false)} 
                      className="flex items-center gap-3 px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/30 hover:bg-amber-500/15 text-sm sm:text-base font-bold text-amber-500 transition-all active:scale-[0.98] cursor-pointer shadow-xs"
                    >
                      <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-500 flex items-center justify-center shrink-0">
                        <Settings className="w-4 h-4" />
                      </div>
                      <span>{t('nav.admin')}</span>
                    </Link>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5 pt-2">
                <button 
                  onClick={() => { setMobileMenuOpen(false); openLoginModal(); }} 
                  className="w-full text-center py-3 px-4 border border-[var(--store-border)] hover:bg-[var(--store-card)] rounded-xl text-sm font-bold text-[var(--store-text)] transition-all cursor-pointer"
                >
                  {t('nav.login')}
                </button>
                <Link 
                  href="/register" 
                  onClick={() => {
                    setMobileMenuOpen(false);
                    if (typeof window !== 'undefined') {
                      sessionStorage.setItem('post_login_redirect', window.location.pathname + window.location.search);
                    }
                  }} 
                  className="w-full text-center py-3 px-4 bg-[var(--store-text)] text-[var(--store-bg)] rounded-xl text-sm font-bold transition-all shadow-sm cursor-pointer"
                >
                  {t('nav.register')}
                </Link>
              </div>
            )}

            {/* Bottom Section */}
            <div className="mt-auto pt-4 border-t border-[var(--store-border)] flex flex-col gap-3">
              {/* PWA Install Button */}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  window.dispatchEvent(new CustomEvent('open-pwa-install'));
                }}
                className="w-full flex items-center justify-between p-3 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/15 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 font-bold text-xs sm:text-sm transition-all active:scale-[0.98] shadow-xs cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Smartphone className="w-4 h-4 text-emerald-500" />
                  <span>تثبيت تطبيق لوكستور</span>
                </div>
                <span className="text-[10px] bg-emerald-500 text-white px-2 py-0.5 rounded-full font-bold">
                  تطبيق الجوال
                </span>
              </button>

              {user && (
                <button 
                  onClick={handleSignOut} 
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-red-500/10 hover:bg-red-500/15 border border-red-500/20 text-sm font-bold text-red-500 active:scale-[0.98] transition-all cursor-pointer shadow-xs"
                >
                  <LogOut className="w-4 h-4" /> 
                  <span>{t('nav.logout')}</span>
                </button>
              )}

              <div className="flex justify-between items-center pt-1">
                <button 
                  onClick={handleToggleTheme} 
                  className="p-2.5 border border-[var(--store-border)] rounded-xl text-[var(--store-text)] hover:bg-[var(--store-card)] transition-colors flex items-center gap-1.5 text-xs font-medium cursor-pointer"
                >
                  {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-400" />}
                  <span className="text-[11px] text-[var(--store-text-muted)]">{theme === 'dark' ? t('nav.themeLight') : t('nav.themeDark')}</span>
                </button>
                
                <div className="flex gap-1.5 text-xs">
                  <button onClick={() => setLang('ar')} className={`px-2.5 py-1.5 border rounded-lg font-bold cursor-pointer ${lang === 'ar' ? 'bg-[var(--store-text)] text-[var(--store-bg)] border-[var(--store-text)]' : 'border-[var(--store-border)] text-[var(--store-text)] hover:bg-[var(--store-card)]'}`}>AR</button>
                  <button onClick={() => setLang('en')} className={`px-2.5 py-1.5 border rounded-lg font-bold cursor-pointer ${lang === 'en' ? 'bg-[var(--store-text)] text-[var(--store-bg)] border-[var(--store-text)]' : 'border-[var(--store-border)] text-[var(--store-text)] hover:bg-[var(--store-card)]'}`}>EN</button>
                  <button onClick={() => setLang('fr')} className={`px-2.5 py-1.5 border rounded-lg font-bold cursor-pointer ${lang === 'fr' ? 'bg-[var(--store-text)] text-[var(--store-bg)] border-[var(--store-text)]' : 'border-[var(--store-border)] text-[var(--store-text)] hover:bg-[var(--store-card)]'}`}>FR</button>
                </div>
              </div>
            </div>

          </div>
        </div>
      </div>
    )}

    {/* Login Modal */}
    {isLoginModalOpen && (
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <div className="w-full max-w-md bg-[var(--store-bg)] border border-[var(--store-border)] rounded-xl shadow-2xl overflow-hidden relative">
          <button 
            onClick={() => setIsLoginModalOpen(false)}
            aria-label={t('nav.close')} className="absolute top-4 left-4 text-[var(--store-text-muted)] hover:text-blue-600 dark:hover:text-blue-400 font-medium transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          
          <div className="p-4 sm:p-6">
            <div className="text-center mb-3">
              <div className="w-10 h-10 rounded-xl bg-[var(--store-card)] border border-[var(--store-border)] flex items-center justify-center mx-auto mb-2">
                <Lock className="w-4 h-4 text-[var(--store-text)]" />
              </div>
              <h2 className="text-lg font-bold text-[var(--store-text)] mb-0.5">{t('auth.welcomeBack')}</h2>
              <p className="text-xs text-[var(--store-text-muted)]">{t('auth.loginToContinue')}</p>
            </div>

            {/* Google Login on Top */}
            <button 
              type="button"
              onClick={handleGoogleLogin}
              disabled={googleLoading || loading}
              className="w-full py-2.5 px-3 bg-[var(--store-bg)] border-2 border-[var(--store-border)] hover:border-emerald-500 text-[var(--store-text)] font-bold text-xs sm:text-sm rounded-xl hover:bg-[var(--store-hover)] transition-all flex items-center justify-center gap-2 cursor-pointer shadow-2xs active:scale-95 disabled:opacity-50"
            >
              {googleLoading ? (
                <div className="w-4 h-4 border-2 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin" />
              ) : (
                <GoogleIcon />
              )}
              <span>{googleLoading ? t('auth.openingGoogle') : t('auth.continueWithGoogle')}</span>
            </button>

            <div className="my-2.5 flex items-center gap-2">
              <div className="flex-1 h-px bg-[var(--store-border)]"></div>
              <span className="text-[11px] text-[var(--store-text-muted)] font-bold">{t('auth.orWithEmail')}</span>
              <div className="flex-1 h-px bg-[var(--store-border)]"></div>
            </div>

            <form onSubmit={handleLogin} className="space-y-2.5">
              <div>
                <label className="block text-xs font-bold text-[var(--store-text)] mb-1">{t('auth.email')}</label>
                <input 
                  type="email" 
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-[var(--store-card)] border border-[var(--store-border)] text-[var(--store-text)] text-xs sm:text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500 transition-colors"
                  placeholder="name@example.com"
                  dir="ltr"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-[var(--store-text)]">{t('auth.password')}</label>
                  <button type="button" onClick={handleResetPassword} className="text-[11px] text-[var(--store-text-muted)] hover:text-emerald-500 font-medium transition-colors">{t('auth.forgotPassword')}</button>
                </div>
                <div className="relative">
                  <input 
                    type={showPassword ? "text" : "password"} 
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-[var(--store-card)] border border-[var(--store-border)] text-[var(--store-text)] text-xs sm:text-sm rounded-lg pr-3 pl-9 py-2 focus:outline-none focus:border-emerald-500 transition-colors"
                    placeholder="••••••••"
                    dir="ltr"
                  />
                  <button 
                    type="button" 
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--store-text-muted)] hover:text-emerald-500 font-medium transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {error && <p className="text-red-400 text-xs text-center font-bold">{error}</p>}
              {success && (
                <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs text-center py-2 rounded-md font-medium">
                  {success}
                </div>
              )}
              <button 
                type="submit"
                disabled={loading}
                className="chargily-btn w-full py-2.5 sm:py-3 text-white font-bold text-xs sm:text-sm rounded-xl shadow-md hover:shadow-emerald-500/25 transition-all mt-1 disabled:opacity-50 cursor-pointer"
              >
                {loading ? t('auth.checking') : t('auth.loginBtn')}
              </button>
            </form>
            
            <div className="mt-3.5 text-center text-xs text-[var(--store-text-muted)]">
              {t('auth.noAccount')} <Link href="/register" onClick={() => {
                setIsLoginModalOpen(false);
                if (typeof window !== 'undefined') {
                  sessionStorage.setItem('post_login_redirect', window.location.pathname + window.location.search);
                }
              }} className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline">{t('auth.createNewAccount')}</Link>
            </div>
          </div>
        </div>
      </div>
    )}
    </>
  );
}

function Footer() {
  const s = useStoreSettings();
  const { t, lang } = useTranslation();
  return (
    <footer className="border-t border-[var(--store-border)] bg-[var(--store-bg)] mt-20" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-12 border-b border-[var(--store-border)]">
          <div>
            <Link href="/" className="inline-flex items-center gap-2 mb-4 hover:opacity-85 transition-opacity cursor-pointer group">
              <img 
                src={s.logoImageUrl || '/logo-round.png'} 
                alt={s.storeName || 'logo'} 
                className="w-8 h-8 rounded-full object-cover group-hover:scale-105 transition-transform" 
              />
              <span className="font-bold text-sm tracking-wide text-[var(--store-text)] uppercase group-hover:text-emerald-500 transition-colors">{s.storeName}</span>
            </Link>
            <p className="text-sm text-[var(--store-text-muted)] leading-relaxed mb-3">
              {lang === 'ar' ? s.storeSubtitle : t('footer.subtitle')}
            </p>
            <Link href="/redotpay-promo-code" className="inline-flex items-center gap-1.5 text-sm text-emerald-600 dark:text-emerald-400 hover:underline font-bold transition-colors w-fit">
              💳 {lang === 'ar' ? 'كود برومو RedotPay (LOKTECH)' : lang === 'fr' ? 'Code Promo RedotPay (LOKTECH)' : 'RedotPay Promo Code (LOKTECH)'}
            </Link>
          </div>

          <div className="flex flex-col space-y-4">
            <Link href="/" className="text-sm text-[var(--store-text-muted)] hover:text-emerald-500 font-medium transition-colors w-fit">{t('common.home')}</Link>
            <Link href="/about" className="text-sm text-[var(--store-text-muted)] hover:text-emerald-500 font-medium transition-colors w-fit">{t('footer.about')}</Link>
            <Link href="/terms" className="text-sm text-[var(--store-text-muted)] hover:text-emerald-500 font-medium transition-colors w-fit">{t('footer.terms')}</Link>
            <Link href="/shipping-returns" className="text-sm text-[var(--store-text-muted)] hover:text-emerald-500 font-medium transition-colors w-fit">{t('footer.shippingReturns')}</Link>
            <Link href="/privacy" className="text-sm text-[var(--store-text-muted)] hover:text-emerald-500 font-medium transition-colors w-fit">{t('footer.privacy')}</Link>
            <Link href="/faq" className="text-sm text-[var(--store-text-muted)] hover:text-emerald-500 font-medium transition-colors w-fit">{t('footer.faq')}</Link>
          </div>

          <div>
            <h4 className="font-bold text-[var(--store-text)] mb-4 text-sm flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-emerald-400" />
              <span>{t('footer.paymentMethods')}</span>
            </h4>
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="bg-transparent border border-emerald-700/40 dark:border-emerald-900/50 text-emerald-700 dark:text-emerald-400 px-3 py-1.5 rounded-md font-semibold">💳 {t('footer.edahabia')}</span>
              <span className="bg-transparent border border-teal-700/40 dark:border-teal-900/50 text-teal-700 dark:text-teal-400 px-3 py-1.5 rounded-md font-semibold">💳 {t('footer.cib')}</span>
            </div>
          </div>

          <div>
            <h4 className="font-bold text-[var(--store-text)] mb-4 text-sm flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-teal-400" />
              <span>{t('footer.security')}</span>
            </h4>
            <p className="text-xs text-[var(--store-text-muted)] leading-relaxed">
              {t('footer.securityDesc')}
            </p>
          </div>
        </div>

        <div className="pt-8 flex flex-col md:flex-row items-center justify-between text-xs text-[var(--store-text-muted)] gap-4">
          <p>© {new Date().getFullYear()} {s.storeSlug}. {t('footer.rights')}</p>
          <div className="flex items-center gap-4">
            <span>{t('footer.country')}</span>
            <span>•</span>
            <span>{t('footer.powered')}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

function TelegramFloat() {
  const { t } = useTranslation();
  return (
    <div className="fixed bottom-[calc(64px+env(safe-area-inset-bottom)+12px)] md:bottom-6 left-4 md:left-6 z-30 flex items-center justify-center pointer-events-none">
      <div className="absolute inset-0 bg-[#229ED9] rounded-full animate-ping opacity-75 pointer-events-none" />
      <a
        href="https://t.me/Loktech"
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t('footer.telegram')}
        title={t('footer.telegram')}
        className="pointer-events-auto relative flex items-center justify-center w-11 h-11 rounded-full bg-[#229ED9] hover:bg-[#1b8bc2] text-white shadow-lg shadow-sky-500/30 hover:scale-105 active:scale-95 transition-all duration-200 group"
      >
        <svg
          className="w-5 h-5 sm:w-6 sm:h-6 text-white translate-x-[-1px] group-hover:rotate-12 transition-transform duration-200 pointer-events-none"
          viewBox="0 0 24 24"
          fill="currentColor"
        >
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 0 0-.05-.18.19.19 0 0 0-.21-.02c-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.52 2.77-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z" />
        </svg>
        <span className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-emerald-500 border-2 border-white rounded-full animate-pulse pointer-events-none" />
      </a>
    </div>
  );
}

function ForcedRefreshWatcher() {
  const settings = useStoreSettings();
  const pathname = usePathname();

  useEffect(() => {
    // Never force refresh while the user is actively working inside admin panel
    if (pathname?.startsWith('/admin')) return;
    if (!settings?.forceRefreshTimestamp) return;
    if (typeof window === 'undefined') return;

    const KEY = 'lokstor_last_forced_refresh';
    const lastHandled = Number(localStorage.getItem(KEY) || 0);

    // Initial visit: record the current timestamp so we don't trigger an unnecessary reload on first entry
    if (!localStorage.getItem(KEY)) {
      localStorage.setItem(KEY, String(settings.forceRefreshTimestamp));
      return;
    }

    // A newer forced refresh timestamp has arrived from the admin!
    if (settings.forceRefreshTimestamp > lastHandled) {
      localStorage.setItem(KEY, String(settings.forceRefreshTimestamp));

      // 1. Purge CacheStorage (Service Worker & PWA offline cache)
      if ('caches' in window) {
        caches.keys().then((names) => {
          names.forEach((name) => caches.delete(name));
        }).catch(() => {});
      }

      // 2. Force Service Worker update
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then((registrations) => {
          registrations.forEach((r) => r.update());
        }).catch(() => {});
      }

      // 3. Clear session storage flags
      try {
        sessionStorage.removeItem('lokstor_analytics_done');
      } catch {}

      // 4. Hard refresh after cache purge completes
      setTimeout(() => {
        window.location.reload();
      }, 300);
    }
  }, [settings?.forceRefreshTimestamp, pathname]);

  return null;
}

function MaintenanceScreen() {
  const s = useStoreSettings();
  const { lang } = useTranslation();
  const { isAdmin, signOut } = useAuth();
  const isRTL = lang === 'ar';

  // Secret 10-tap backdoor on the logo to open Admin-only login on a new device
  const [tapState, setTapState] = useState({ count: 0, lastAt: 0 });
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const handleLogoTap = () => {
    const now = Date.now();
    const isWithinWindow = now - tapState.lastAt < 4000;
    const nextCount = isWithinWindow ? tapState.count + 1 : 1;
    if (nextCount >= 10) {
      setTapState({ count: 0, lastAt: 0 });
      setAuthError('');
      setAdminModalOpen(true);
    } else {
      setTapState({ count: nextCount, lastAt: now });
    }
  };

  const verifyAdminAndEnter = async (firebaseUser: any) => {
    try {
      const token = await firebaseUser.getIdToken(true);
      const res = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.isAdmin) {
        window.location.href = '/admin/settings';
        return;
      }
    } catch {}

    // Non-admin user: sign out immediately and show maintenance rejection
    try {
      await signOut();
    } catch {}
    setAuthError(
      lang === 'ar'
        ? '⛔ المتجر مغلق حالياً في وقت الصيانة — تسجيل الدخول متاح لحساب الإدارة فقط.'
        : lang === 'fr'
        ? '⛔ La boutique est fermée pour maintenance — connexion réservée à l’administrateur uniquement.'
        : '⛔ Store is closed for maintenance — login is restricted to admin accounts only.'
    );
  };

  const handleSecretEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminEmail.trim() || !adminPassword) return;
    setAuthError('');
    setAuthLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, adminEmail.trim(), adminPassword);
      await verifyAdminAndEnter(cred.user);
    } catch (err: any) {
      setAuthError(
        err?.message?.includes('invalid-credential')
          ? lang === 'ar'
            ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة'
            : lang === 'fr'
            ? 'Email ou mot de passe incorrect'
            : 'Invalid email or password'
          : lang === 'ar'
          ? 'حدث خطأ أثناء تسجيل الدخول'
          : 'Login failed'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSecretGoogleLogin = async () => {
    setAuthError('');
    setGoogleLoading(true);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      const cred = await signInWithPopup(auth, provider);
      await verifyAdminAndEnter(cred.user);
    } catch (err: any) {
      if (err?.code === 'auth/popup-closed-by-user' || err?.code === 'auth/cancelled-popup-request') {
        setGoogleLoading(false);
        return;
      }
      if (err?.code === 'auth/popup-blocked') {
        try {
          await signInWithRedirect(auth, provider);
          return;
        } catch {
          setAuthError(
            lang === 'ar'
              ? 'تم حظر النافذة المنبثقة من المتصفح، يرجى السماح بها'
              : 'Popup blocked by browser'
          );
        }
      } else {
        setAuthError(
          lang === 'ar' ? 'تعذّر تسجيل الدخول عبر Google' : 'Google sign-in failed'
        );
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const defaultTitle =
    lang === 'ar'
      ? 'المتجر مغلق مؤقتاً للصيانة'
      : lang === 'fr'
      ? 'Boutique temporairement fermée pour maintenance'
      : 'Store Temporarily Closed for Maintenance';

  const defaultMessage =
    lang === 'ar'
      ? 'نقوم حالياً بإجراء تحديثات وتحسينات على المتجر لتقديم تجربة أفضل. سنعود للعمل قريباً جداً!'
      : lang === 'fr'
      ? 'Nous effectuons actuellement des mises à jour pour améliorer votre expérience. Nous serons bientôt de retour !'
      : 'We are currently performing updates to improve your experience. We will be back very soon!';

  const redirectUrl = (s.maintenanceRedirectUrl || '').trim();
  const isExternalRedirect = redirectUrl.startsWith('http://') || redirectUrl.startsWith('https://');
  const redirectLabel =
    (s.maintenanceRedirectLabel || '').trim() ||
    (lang === 'ar'
      ? 'الانتقال إلى الرابط البديل'
      : lang === 'fr'
      ? 'Accéder au lien alternatif'
      : 'Visit Alternative Link');

  const displayMsg = (s.maintenanceMessage || '').trim() || defaultMessage;

  return (
    <div
      className="min-h-screen w-full bg-[var(--store-bg)] text-[var(--store-text)] flex flex-col items-center justify-center p-4 sm:p-6 transition-colors duration-200"
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      <div className="max-w-lg w-full bg-[var(--store-card)] border border-[var(--store-border)] rounded-3xl p-7 sm:p-10 text-center space-y-6 shadow-xl relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500" />

        {/* Store Logo & Brand (Secret 10-tap Admin Backdoor) */}
        <div className="flex flex-col items-center gap-3">
          <img
            src={s.logoImageUrl || '/logo-round.png'}
            alt={s.storeName || 'Lokstor'}
            onClick={handleLogoTap}
            className="w-16 h-16 rounded-2xl object-contain border border-[var(--store-border)] shadow-sm bg-[var(--store-hover)] p-1.5 select-none cursor-default"
          />
          <span className="font-black text-base tracking-wider uppercase text-[var(--store-text)] select-none">
            {s.storeName || 'LOKSTOR'}
          </span>
        </div>

        {/* Maintenance Badge & Icon */}
        <div className="flex flex-col items-center gap-3">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center shadow-inner">
            <Wrench className="w-7 h-7 animate-pulse" />
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-[var(--store-text)] leading-snug">
            {defaultTitle}
          </h1>
          <p className="text-xs sm:text-sm text-[var(--store-text-muted)] leading-relaxed max-w-md mx-auto whitespace-pre-line">
            {displayMsg}
          </p>
        </div>

        {/* Optional Redirect Link Button */}
        {redirectUrl && (
          <div className="pt-2">
            {isExternalRedirect ? (
              <a
                href={redirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl font-bold bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs sm:text-sm shadow-lg transition-all active:scale-95"
              >
                <span>{redirectLabel}</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            ) : (
              <Link
                href={redirectUrl}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl font-bold bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs sm:text-sm shadow-lg transition-all active:scale-95"
              >
                <span>{redirectLabel}</span>
                <ExternalLink className="w-4 h-4" />
              </Link>
            )}
          </div>
        )}

        {/* Quick Telegram fallback if no redirect is set, or subtle admin link if logged in as admin */}
        {isAdmin && (
          <div className="pt-4 border-t border-[var(--store-border)]">
            <Link
              href="/admin/settings"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>
                {lang === 'ar'
                  ? 'أنت مسجل كمدير — الانتقال إلى لوحة التحكم لفتح المتجر'
                  : 'Logged in as Admin — Go to Admin Settings'}
              </span>
            </Link>
          </div>
        )}
      </div>

      {/* Secret Admin-Only Login Modal */}
      {adminModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div
            className="fixed inset-0"
            onClick={() => {
              if (!authLoading && !googleLoading) setAdminModalOpen(false);
            }}
          />
          <div className="relative z-10 max-w-sm w-full bg-[var(--store-card)] border border-[var(--store-border)] rounded-3xl p-6 sm:p-7 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <button
              type="button"
              onClick={() => setAdminModalOpen(false)}
              className="absolute top-4 left-4 p-1.5 rounded-full text-[var(--store-text-muted)] hover:text-[var(--store-text)] hover:bg-[var(--store-hover)] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="text-center space-y-1.5">
              <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-500 flex items-center justify-center mx-auto">
                <Lock className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-black text-[var(--store-text)]">
                {lang === 'ar' ? 'دخول الإدارة فقط' : lang === 'fr' ? 'Accès Administrateur' : 'Admin Access Only'}
              </h2>
              <p className="text-[11px] text-[var(--store-text-muted)]">
                {lang === 'ar'
                  ? 'المتجر مغلق للصيانة — يُسمح فقط لحساب المسؤول بالدخول'
                  : lang === 'fr'
                  ? 'Boutique en maintenance — réservé à l’administrateur'
                  : 'Store in maintenance — admin account only'}
              </p>
            </div>

            <button
              type="button"
              onClick={handleSecretGoogleLogin}
              disabled={googleLoading || authLoading}
              className="w-full py-2.5 px-4 rounded-xl border border-[var(--store-border)] bg-[var(--store-hover)] hover:border-emerald-500/50 text-[var(--store-text)] font-bold text-xs sm:text-sm flex items-center justify-center gap-2.5 transition-all cursor-pointer disabled:opacity-50"
            >
              <GoogleIcon />
              <span>
                {googleLoading
                  ? lang === 'ar' ? 'جاري التحقق...' : 'Verifying...'
                  : lang === 'ar' ? 'الدخول بحساب Google (الإدارة)' : 'Sign in with Google (Admin)'}
              </span>
            </button>

            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-[var(--store-border)]" />
              <span className="text-[11px] text-[var(--store-text-muted)] font-bold">
                {lang === 'ar' ? 'أو بالبريد' : 'OR'}
              </span>
              <div className="h-px flex-1 bg-[var(--store-border)]" />
            </div>

            <form onSubmit={handleSecretEmailLogin} className="space-y-3 text-right">
              <div>
                <label className="block text-[11px] font-bold text-[var(--store-text-muted)] mb-1">
                  {lang === 'ar' ? 'بريد الإدارة' : 'Admin Email'}
                </label>
                <input
                  type="email"
                  required
                  dir="ltr"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="admin@email.com"
                  className="w-full bg-[var(--store-bg)] border border-[var(--store-border)] text-[var(--store-text)] text-xs sm:text-sm rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[var(--store-text-muted)] mb-1">
                  {lang === 'ar' ? 'كلمة المرور' : 'Password'}
                </label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    dir="ltr"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-[var(--store-bg)] border border-[var(--store-border)] text-[var(--store-text)] text-xs sm:text-sm rounded-xl pr-3.5 pl-9 py-2.5 focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--store-text-muted)] hover:text-emerald-500"
                  >
                    {showPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {authError && (
                <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs font-bold text-center leading-relaxed">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading || googleLoading}
                className="chargily-btn w-full py-2.5 text-white font-bold text-xs sm:text-sm rounded-xl shadow-md transition-all cursor-pointer disabled:opacity-50"
              >
                {authLoading
                  ? lang === 'ar' ? 'جاري التحقق من الصلاحية...' : 'Verifying...'
                  : lang === 'ar' ? 'دخول لوحة التحكم' : 'Sign In to Admin'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function StoreShell({ children, isAdminRoute, pathname }: { children: ReactNode; isAdminRoute: boolean; pathname: string }) {
  const s = useStoreSettings();
  const redirectPath = (s.maintenanceRedirectUrl || '').trim();
  const isRedirectTarget =
    redirectPath.startsWith('/') && pathname === redirectPath.split('?')[0];

  if (!isAdminRoute && s.maintenanceMode === true && !isRedirectTarget) {
    return <MaintenanceScreen />;
  }

  return (
    <>
      {!isAdminRoute && <PullToRefresh />}
      {!isAdminRoute && <NavBar />}
      <main className={!isAdminRoute ? "flex-grow pb-20 md:pb-0" : "flex-grow w-full"}>{children}</main>
      {!isAdminRoute && <Footer />}
      {!isAdminRoute && <TelegramFloat />}
      {!isAdminRoute && <MobileBottomNav />}
      {!isAdminRoute && <PwaInstallPrompt />}
    </>
  );
}

export function ClientLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname() || '/';
  const isAdminRoute = pathname?.startsWith('/admin');
  const { isAdmin } = useAuth();

  useEffect(() => {
    // Do not track automated browsers/bots
    if (typeof navigator !== 'undefined') {
      if ((navigator as Navigator & { webdriver?: boolean }).webdriver) return;
      if (/bot|crawl|spider|slurp|headless|lighthouse|pagespeed|gtmetrix|phantomjs|puppeteer|playwright|selenium/i.test(navigator.userAgent || '')) {
        return;
      }
    }

    const getOrCreateVisitorId = () => {
      try {
        let id = localStorage.getItem('lokstor_visitor_id');
        const isNew = !id;
        if (!id) {
          id = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2);
          localStorage.setItem('lokstor_visitor_id', id);
        }
        return { visitorId: id, isNewVisitor: isNew };
      } catch {
        let id = sessionStorage.getItem('lokstor_visitor_id_fallback');
        const isNew = !id;
        if (!id) {
          id = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2);
          sessionStorage.setItem('lokstor_visitor_id_fallback', id);
        }
        return { visitorId: id, isNewVisitor: isNew };
      }
    };

    const { visitorId, isNewVisitor } = getOrCreateVisitorId();

    // Regular presence ping (reuses same visitorId doc in active_users so refreshes never duplicate)
    const sendPresencePing = () =>
      fetch(`/api/analytics/presence`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visitorId, isAdmin: Boolean(isAdmin) })
      }).catch(() => {});

    // --- FIX: Use sessionStorage to ensure we count ONCE per browser tab/session
    // This also prevents React StrictMode double-invocation or page refreshes from counting twice
    const SESSION_KEY = 'lokstor_analytics_done_v2';
    if (sessionStorage.getItem(SESSION_KEY)) {
      sendPresencePing();
      const interval = setInterval(sendPresencePing, 30000);
      return () => clearInterval(interval);
    }
    sessionStorage.setItem(SESSION_KEY, 'true');

    const initialPath = window.location.pathname || '/';
    let isUniqueRedotpayOnMount = false;
    if (initialPath === '/redotpay-promo-code') {
      sessionStorage.setItem('lokstor_redotpay_mount_handled', '1');
      try {
        if (!localStorage.getItem('lokstor_redotpay_unique')) {
          localStorage.setItem('lokstor_redotpay_unique', '1');
          isUniqueRedotpayOnMount = true;
        }
      } catch {
        isUniqueRedotpayOnMount = true;
      }
    }

    // Initial visit ping
    const sendInitialPing = () =>
      fetch(`/api/analytics/presence?action=visit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visitorId,
          isNewVisitor,
          isAdmin: Boolean(isAdmin),
          path: initialPath,
          isUniqueRedotpay: isUniqueRedotpayOnMount,
        })
      }).catch(() => {});

    sendInitialPing();
    const presenceInterval = setInterval(sendPresencePing, 30000);

    return () => {
      clearInterval(presenceInterval);
    };
  }, [isAdmin]);

  // Track every RedotPay promo page visit (total repeatable + unique per visitor)
  useEffect(() => {
    if (pathname !== '/redotpay-promo-code') return;
    if (typeof navigator !== 'undefined' && (navigator as Navigator & { webdriver?: boolean }).webdriver) return;
    if (sessionStorage.getItem('lokstor_redotpay_mount_handled')) {
      sessionStorage.removeItem('lokstor_redotpay_mount_handled');
      return;
    }

    let isUniqueRedotpay = false;
    try {
      if (!localStorage.getItem('lokstor_redotpay_unique')) {
        localStorage.setItem('lokstor_redotpay_unique', '1');
        isUniqueRedotpay = true;
      }
    } catch {
      isUniqueRedotpay = false;
    }

    let visitorId = 'unknown';
    try {
      visitorId = localStorage.getItem('lokstor_visitor_id') || sessionStorage.getItem('lokstor_visitor_id_fallback') || 'unknown';
    } catch {
      visitorId = sessionStorage.getItem('lokstor_visitor_id_fallback') || 'unknown';
    }
    fetch(`/api/analytics/presence?action=page_visit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitorId, path: '/redotpay-promo-code', isUniqueRedotpay }),
    }).catch(() => {});
  }, [pathname]);

  return (
    <StoreSettingsProvider>
      <ForcedRefreshWatcher />
      <StoreShell isAdminRoute={Boolean(isAdminRoute)} pathname={pathname}>
        {children}
      </StoreShell>
    </StoreSettingsProvider>
  );
}
