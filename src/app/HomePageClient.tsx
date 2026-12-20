'use client';
import { useState, useEffect } from 'react';
import { getLocalizedProductField, localizeCategoryName } from '@/lib/product-i18n';
import { subscribeProducts } from '@/lib/products-cache';
import Link from 'next/link';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import { ShoppingCart, ShieldCheck, FileText, ChevronDown, PackageX, Check, LogIn, Search, X, Headphones, LayoutGrid, Plus, Loader2, Heart } from 'lucide-react';
import { db } from '@/lib/firebase';
import { collection, getDocs, onSnapshot, query, orderBy, doc, setDoc, addDoc } from 'firebase/firestore';
import { useTranslation } from '@/lib/i18n-context';
import { useCart } from '@/lib/cart-context';
import { useAuth } from '@/lib/auth-context';
import { useStoreSettings, DEFAULT_HERO_PHRASES } from '@/lib/store-settings';
import { CategoryIcon } from '@/components/CategoryIcon';

import { Suspense } from 'react';
import { TopTicker } from './client-layout';
import { Star as StarIcon, Quote } from 'lucide-react';

function AddReviewModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { lang } = useTranslation();
  const { user } = useAuth();
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [userName, setUserName] = useState('');
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  // Auto pre-fill username if user is logged in
  useEffect(() => {
    if (user?.displayName) {
      setUserName(user.displayName);
    } else if (user?.email) {
      setUserName(user.email.split('@')[0]);
    }
  }, [user]);

  if (!isOpen) return null;

  const handleOpenLogin = () => {
    onClose();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('open-login-modal'));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setError(lang === 'ar' ? 'يجب تسجيل الدخول أولاً' : 'Please log in first');
      return;
    }
    if (!userName.trim()) {
      setError(lang === 'ar' ? 'يرجى كتابة اسمك' : lang === 'fr' ? 'Veuillez saisir votre nom' : 'Please enter your name');
      return;
    }
    if (!comment.trim()) {
      setError(lang === 'ar' ? 'يرجى كتابة تعليقك أو رأيك' : lang === 'fr' ? 'Veuillez écrire votre avis' : 'Please enter your comment');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          userName: userName.trim(),
          rating: Number(rating),
          comment: comment.trim()
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || (lang === 'ar' ? 'حدث خطأ أثناء إرسال التقييم' : 'Failed to submit review'));
      }

      setSubmitted(true);
    } catch (err: any) {
      console.error('Failed to submit review:', err);
      setError(err?.message || (lang === 'ar' ? 'حدث خطأ أثناء إرسال التقييم، حاول مجدداً' : 'Failed to submit review'));
    } finally {
      setLoading(false);
    }
  };

  const getRatingLabel = (val: number) => {
    switch (val) {
      case 5: return lang === 'ar' ? 'ممتاز جداً 🌟' : 'Excellent 🌟';
      case 4: return lang === 'ar' ? 'جيد جداً 👍' : 'Very Good 👍';
      case 3: return lang === 'ar' ? 'جيد 👏' : 'Good 👏';
      case 2: return lang === 'ar' ? 'مقبول 😐' : 'Fair 😐';
      case 1: return lang === 'ar' ? 'يحتاج تحسين ⚠️' : 'Poor ⚠️';
      default: return '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div 
        className="fixed inset-0" 
        onClick={() => { if (!loading) { onClose(); setSubmitted(false); } }} 
      />
      <div className="relative bg-[var(--store-card)] border border-[var(--store-border)] rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl animate-in fade-in zoom-in-95 duration-200 z-10" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <button
          type="button"
          onClick={() => { onClose(); setSubmitted(false); }}
          className="absolute top-5 left-5 text-[var(--store-text-muted)] hover:text-[var(--store-text)] p-1 rounded-full hover:bg-[var(--store-hover)] transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {submitted ? (
          <div className="text-center py-6 space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 flex items-center justify-center mx-auto">
              <Check className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h3 className="text-xl font-bold text-[var(--store-text)]">
                {lang === 'ar' ? 'شكراً لمشاركتك رأيك! 💚' : 'Thank You for Your Review!'}
              </h3>
              <p className="text-xs text-[var(--store-text-muted)] leading-relaxed max-w-sm mx-auto">
                {lang === 'ar' 
                  ? 'تم إرسال تقييمك بنجاح وهو الآن قيد مراجعة الإدارة، وسيظهر في المتجر فور اعتماده.' 
                  : 'Your review has been submitted and is currently pending admin approval.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => { onClose(); setSubmitted(false); setComment(''); }}
              className="px-6 py-2.5 rounded-xl bg-emerald-500 text-black font-bold text-sm hover:bg-emerald-400 transition-colors shadow-md active:scale-95 cursor-pointer"
            >
              {lang === 'ar' ? 'حسناً، إغلاق' : 'Close'}
            </button>
          </div>
        ) : !user ? (
          <div className="text-center py-6 space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto shadow-inner">
              <LogIn className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h3 className="text-xl font-bold text-[var(--store-text)]">
                {lang === 'ar' ? 'تسجيل الدخول مطلوب' : lang === 'fr' ? 'Connexion requise' : 'Login Required'}
              </h3>
              <p className="text-xs text-[var(--store-text-muted)] leading-relaxed max-w-sm mx-auto">
                {lang === 'ar' 
                  ? 'لضمان مصداقية التقييمات ومنع التقييمات العشوائية، يشترط تسجيل الدخول أولاً قبل كتابة التقييم.' 
                  : lang === 'fr'
                  ? 'Pour garantir la crédibilité des avis, vous devez vous connecter avant de publier.'
                  : 'To ensure review authenticity, please log in before writing a review.'}
              </p>
            </div>
            <div className="pt-2 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleOpenLogin}
                className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-sm transition-all shadow-md active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>{lang === 'ar' ? 'تسجيل الدخول / إنشاء حساب' : lang === 'fr' ? 'Connexion / S\'inscrire' : 'Log In / Register'}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 rounded-xl border border-[var(--store-border)] text-xs text-[var(--store-text-muted)] hover:text-[var(--store-text)] transition-colors cursor-pointer"
              >
                {lang === 'ar' ? 'إلغاء' : lang === 'fr' ? 'Annuler' : 'Cancel'}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <StarIcon className="w-5 h-5 text-amber-400 fill-amber-400" />
                <h3 className="text-lg font-bold text-[var(--store-text)]">
                  {lang === 'ar' ? 'شاركنا تقييمك وتجربتك' : 'Share Your Review'}
                </h3>
              </div>
              <p className="text-xs text-[var(--store-text-muted)]">
                {lang === 'ar' ? 'رأيك يهمنا ويساعد العملاء الآخرين في اختيار أفضل المنتجات' : 'Your feedback helps other customers'}
              </p>
            </div>

            {/* Authenticated User Badge */}
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-6 h-6 rounded-full bg-emerald-500 text-black font-bold flex items-center justify-center text-[11px] shrink-0">
                  {(user.displayName || user.email || 'U')[0].toUpperCase()}
                </div>
                <span className="font-semibold text-emerald-400 truncate">
                  {user.displayName || user.email}
                </span>
              </div>
              <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full font-bold shrink-0">
                {lang === 'ar' ? 'حساب موثق ✓' : 'Verified ✓'}
              </span>
            </div>

            {/* Star Rating Selector */}
            <div className="p-3.5 rounded-2xl bg-[var(--store-bg)] border border-[var(--store-border)] text-center space-y-2">
              <span className="text-xs font-semibold text-[var(--store-text-muted)] block">
                {lang === 'ar' ? 'اختر عدد النجوم:' : 'Select rating:'}
              </span>
              <div className="flex items-center justify-center gap-2" dir="ltr">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    onMouseEnter={() => setHoverRating(star)}
                    onMouseLeave={() => setHoverRating(0)}
                    className="p-1 transition-transform hover:scale-125 focus:outline-none cursor-pointer"
                  >
                    <StarIcon
                      className={`w-7 h-7 transition-colors ${
                        star <= (hoverRating || rating)
                          ? 'fill-amber-400 text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.5)]'
                          : 'text-slate-600'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <div className="text-xs font-bold text-amber-400">
                {getRatingLabel(hoverRating || rating)}
              </div>
            </div>

            {/* Name Input */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[var(--store-text)] block">
                {lang === 'ar' ? 'اسمك أو اللقب' : 'Your Name'}
              </label>
              <input
                type="text"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                placeholder={lang === 'ar' ? 'مثال: محمد، أمين، أو اسمك المستعار' : 'e.g. John'}
                maxLength={40}
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--store-bg)] border border-[var(--store-border)] text-sm text-[var(--store-text)] placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>

            {/* Comment Textarea */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[var(--store-text)] block">
                {lang === 'ar' ? 'رأيك أو تجربتك' : 'Your Review'}
              </label>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={lang === 'ar' ? 'اكتب رأيك بصراحة عن سرعة التسليم، جودة الخدمة، أو الدعم الفني...' : 'Write your feedback here...'}
                rows={3}
                maxLength={300}
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--store-bg)] border border-[var(--store-border)] text-sm text-[var(--store-text)] placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 transition-colors resize-none"
              />
              <div className="flex justify-between text-[10px] text-[var(--store-text-muted)]">
                <span>{lang === 'ar' ? '🔒 يمر التقييم على الإدارة قبل نشره' : 'Reviewed by admin before publishing'}</span>
                <span>{comment.length}/300</span>
              </div>
            </div>

            {error && (
              <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs text-center font-medium">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-sm transition-all shadow-md hover:shadow-emerald-500/25 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer active:scale-95"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{lang === 'ar' ? 'جاري الإرسال...' : 'Submitting...'}</span>
                </>
              ) : (
                <>
                  <StarIcon className="w-4 h-4 fill-black" />
                  <span>{lang === 'ar' ? 'إرسال التقييم للمراجعة' : 'Submit Review'}</span>
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

function ReviewsCarousel({ products = [] }: { products?: any[] }) {
  const { t, lang } = useTranslation();
  const [reviews, setReviews] = useState<any[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);

  useEffect(() => {
    // Fetch approved reviews from all products
    const q = query(collection(db, 'reviews'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      const data: any[] = [];
      snap.forEach(d => {
        const r = d.data();
        if (r.status === 'approved') {
          data.push({ id: d.id, ...r });
        }
      });
      setReviews(data);
    });
    return () => unsub();
  }, []);

  const ACCENTS = [
    { star: 'text-emerald-400', ring: 'border-emerald-500/50 shadow-[0_0_24px_rgba(16,185,129,0.28)]', glow: 'from-emerald-500/10' },
    { star: 'text-sky-400', ring: 'border-sky-500/50 shadow-[0_0_24px_rgba(56,189,248,0.28)]', glow: 'from-sky-500/10' },
    { star: 'text-violet-400', ring: 'border-violet-500/50 shadow-[0_0_24px_rgba(167,139,250,0.28)]', glow: 'from-violet-500/10' },
    { star: 'text-amber-400', ring: 'border-amber-500/50 shadow-[0_0_24px_rgba(251,191,36,0.28)]', glow: 'from-amber-500/10' },
  ];

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-16 mb-12">
      <div className="text-center space-y-3 mb-8">
        <h2 className="text-2xl sm:text-4xl font-black text-[var(--store-text)] tracking-tight">
          {t('store.testimonials')}
        </h2>
        <div className="flex items-center justify-center gap-3 flex-wrap">
          {reviews.length > 0 && (
            <span className="text-xs px-3 py-1 rounded-full bg-[var(--store-card)] text-[var(--store-text-muted)] border border-[var(--store-border)] font-bold inline-flex items-center gap-1.5">
              <StarIcon className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span>{reviews.length} {lang === 'ar' ? 'تقييم موثق' : lang === 'fr' ? 'avis vérifiés' : 'verified reviews'}</span>
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-sm transition-all cursor-pointer active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'أضف تقييمك' : lang === 'fr' ? 'Laisser un avis' : 'Add Review'}</span>
          </button>
        </div>
      </div>
      
      {reviews.length === 0 ? (
        <div className="p-8 rounded-3xl bg-[var(--store-card)] border border-[var(--store-border)] text-center space-y-3 max-w-md mx-auto my-4 shadow-sm">
          <StarIcon className="w-10 h-10 text-amber-400 mx-auto fill-amber-400/20" />
          <h3 className="font-bold text-[var(--store-text)] text-base">
            {lang === 'ar' ? 'كن أول من يشاركنا تجربته!' : 'Be the first to review!'}
          </h3>
          <p className="text-xs text-[var(--store-text-muted)] leading-relaxed">
            {lang === 'ar' ? 'رأيك يهمنا ويساعد الآخرين. شاركنا تقييمك وسنكون سعداء بنشره في متجرنا بعد المراجعة.' : 'Share your feedback with us.'}
          </p>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs hover:bg-emerald-400 transition-all shadow-md active:scale-95 cursor-pointer"
          >
            {lang === 'ar' ? 'أضف تقييمك الآن ⭐' : 'Write a Review ⭐'}
          </button>
        </div>
      ) : (
        <div className="relative overflow-hidden pt-8 pb-4 group">
          <div className="flex gap-4 sm:gap-6 w-max animate-scroll-reviews">
            {/* Triple the array to create seamless infinite scroll */}
            {[...reviews, ...reviews, ...reviews].map((review, i) => {
              const customerFallback = lang === 'ar' ? 'عميل موثق' : lang === 'fr' ? 'Client vérifié' : 'Verified Customer';
              const authorName = review.userName || review.customerName || customerFallback;
              const matchedProd = products.find((p) => p.id === review.productId);
              const prodImg = (matchedProd?.imageUrl || matchedProd?.image || '').replace(/^"+|"+$/g, '').trim();
              const prodLabel = matchedProd
                ? getLocalizedProductField(matchedProd, 'name', lang)
                : (review.productName || (lang === 'ar' ? 'منتج رقمي' : 'Digital Product'));
              const accent = ACCENTS[i % ACCENTS.length];
              return (
                <div
                  key={`${review.id}-${i}`}
                  className={`w-72 sm:w-80 shrink-0 bg-[var(--store-card)] bg-gradient-to-b ${accent.glow} to-transparent border border-[var(--store-border)] rounded-2xl pt-9 pb-5 px-5 relative flex flex-col justify-between min-h-[215px] shadow-sm`}
                >
                  {/* Floating Product Logo / Avatar */}
                  <div className={`absolute -top-6 left-1/2 -translate-x-1/2 w-12 h-12 rounded-full bg-[var(--store-bg)] border-2 overflow-hidden flex items-center justify-center ${accent.ring}`}>
                    {prodImg ? (
                      <img src={prodImg} alt={prodLabel} className="w-full h-full object-cover" />
                    ) : (
                      <img
                        src={`https://ui-avatars.com/api/?name=${encodeURIComponent(authorName)}&background=10b981&color=fff&size=128`}
                        alt={authorName}
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>

                  {/* Stars */}
                  <div className={`flex items-center justify-center gap-1 mb-3 ${accent.star}`}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <StarIcon
                        key={star}
                        className={`w-3.5 h-3.5 ${star <= review.rating ? 'fill-current' : 'text-[var(--store-border)]'}`}
                      />
                    ))}
                  </div>

                  {/* Quote */}
                  <p className="text-[var(--store-text)] text-center text-xs sm:text-sm leading-relaxed font-medium line-clamp-4 my-auto">
                    &quot;{review.comment}&quot;
                  </p>

                  {/* Footer: Author + Product + Verified Check */}
                  <div className="pt-4 mt-3 border-t border-[var(--store-border)]/50 text-center space-y-0.5">
                    <h3 className="font-bold text-[var(--store-text)] text-xs sm:text-sm truncate">
                      {authorName}
                    </h3>
                    <div className="flex items-center justify-center gap-1 text-[11px] text-[var(--store-text-muted)]">
                      <span className="truncate max-w-[190px]">{prodLabel}</span>
                      <Check className={`w-3.5 h-3.5 shrink-0 ${accent.star}`} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Add Review Modal */}
      <AddReviewModal isOpen={showAddModal} onClose={() => setShowAddModal(false)} />
    </section>
  );
}


function HeroSection({
  banners,
  bgStart,
  bgMid,
  bgEnd,
  bgImageUrl,
  children,
}: {
  banners: any[];
  bgStart?: string;
  bgMid?: string;
  bgEnd?: string;
  bgImageUrl?: string;
  children: React.ReactNode;
}) {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (banners.length <= 1) return;
    const interval = setInterval(() => {
      setCurrent((c) => (c + 1) % banners.length);
    }, 4500);
    return () => clearInterval(interval);
  }, [banners.length]);

  const activeBanner = banners.length > 0 ? banners[current % banners.length] : null;

  return (
    <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 mt-2 sm:mt-3">
      <section
        className="relative overflow-hidden rounded-[20px] flex items-center gap-3 min-h-[104px] md:min-h-[155px] shadow-lg"
        style={{
          padding: 'clamp(10px, 2vw, 20px) clamp(14px, 3vw, 28px)',
          background: bgImageUrl
            ? `url("${bgImageUrl}") center / cover no-repeat, linear-gradient(135deg, ${bgStart || 'var(--hero-grad-start)'} 0%, ${bgMid || 'var(--hero-grad-mid)'} 55%, ${bgEnd || 'var(--hero-grad-end)'} 100%)`
            : `linear-gradient(135deg, ${bgStart || 'var(--hero-grad-start)'} 0%, ${bgMid || 'var(--hero-grad-mid)'} 55%, ${bgEnd || 'var(--hero-grad-end)'} 100%)`,
        }}
      >
        {/* Subtle contrast vignette for >= 4.5:1 text readability */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, rgba(0,0,0,0.06) 0%, rgba(0,0,0,0.22) 100%)',
          }}
        />

        {/* Text Column (Right in RTL) */}
        <div className="relative z-10 flex-1 min-w-0">
          {children}
        </div>

        {/* Artwork Column (Left in RTL) */}
        {activeBanner?.imageUrl && (() => {
          const scaleFactor = (typeof activeBanner.scale === 'number' ? activeBanner.scale : 100) / 100;
          return (
            <Link
              href={activeBanner.link || '#'}
              className="relative z-10 shrink-0 flex items-center justify-center"
              style={{ width: `calc(clamp(110px, 32%, 420px) * ${scaleFactor})` }}
            >
              <img
                src={activeBanner.imageUrl}
                alt="Store Artwork"
                decoding="async"
                className="w-full h-auto object-contain block rounded-xl transition-all duration-300"
                style={{ maxHeight: `calc(clamp(96px, 16vw, 155px) * ${scaleFactor})` }}
              />
            </Link>
          );
        })()}

        {/* Dots if multiple banners */}
        {banners.length > 1 && (
          <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex gap-1.5 bg-black/25 px-2.5 py-1 rounded-full backdrop-blur-xs">
            {banners.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setCurrent(i)}
                aria-label={`Banner ${i + 1}`}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  i === current ? 'bg-white w-4' : 'bg-white/50 hover:bg-white/80 w-1.5'
                }`}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function HomePageContent({ initialProducts, initialCategories, initialBanners, initialHeroPhrases }: { initialProducts: any[], initialCategories: any[], initialBanners: any[], initialHeroPhrases?: any }) {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get('tab') || 'all';
  const [activeTab, setActiveTab] = useState(initialTab);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('lokstor_favorites');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setFavoriteIds(parsed);
      }
    } catch {}
  }, []);

  const toggleFavorite = (productId: string) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId];
      try {
        localStorage.setItem('lokstor_favorites', JSON.stringify(next));
      } catch {}
      return next;
    });
  };
  const [products, setProducts] = useState<any[]>(initialProducts);
  const [banners, setBanners] = useState<any[]>(initialBanners);
  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'storeBanners'), snap => {
      const list: any[] = [];
      snap.forEach(d => {
          const data = d.data();
          if (data.status === 'draft' || data.status === 'archived') return;
          list.push({ id: d.id, ...data });
        });
      list.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
      setBanners(list);
    });
    return () => unsub();
  }, []);

  const [loading, setLoading] = useState(initialProducts.length === 0);
  const [storeCategories, setStoreCategories] = useState<{id:string;name:string;slug:string;emoji?:string;sortOrder:number}[]>(initialCategories);
  const { t, lang, localizeCategory, formatCurrency } = useTranslation();
  const storeSettings = useStoreSettings();
  const heroPhrases = storeSettings.isLoaded
    ? storeSettings.heroPhrases
    : (initialHeroPhrases ?? storeSettings.heroPhrases);
  const heroBadge = heroPhrases?.badge ?? t('hero.badge');
  const heroTitle1 = heroPhrases?.titleLine1 ?? `${t('hero.title1')} ${t('hero.title2')}`;
  const heroTitle2 = heroPhrases?.titleLine2 ?? t('hero.title3');
  const heroDesc = heroPhrases?.description ?? t('hero.desc');
  const heroFeature1 = heroPhrases?.feature1 ?? t('feat.secure');
  const heroFeature2 = heroPhrases?.feature2 ?? t('feat.support');

  const promoEnabled = heroPhrases?.promoBannerEnabled !== false;
  const promoIcon = heroPhrases?.promoBannerIcon ?? DEFAULT_HERO_PHRASES.promoBannerIcon ?? '💳';
  const promoStyleKey = heroPhrases?.promoStyle || 'dark';
  const PROMO_PILL_CLASSES: Record<string, string> = {
    dark: 'bg-slate-950/80 hover:bg-slate-950/95 border border-emerald-400/70 text-white shadow-[0_4px_16px_rgba(0,0,0,0.3)]',
    gradient: 'bg-gradient-to-r from-emerald-400 to-teal-300 hover:brightness-105 border border-white/60 text-slate-950 shadow-[0_4px_18px_rgba(16,185,129,0.4)]',
    gold: 'bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 hover:brightness-105 border border-amber-200 text-slate-950 shadow-[0_4px_18px_rgba(245,158,11,0.35)]',
    white: 'bg-white hover:bg-white/95 border border-white text-slate-900 shadow-lg',
    glass: 'bg-black/35 hover:bg-black/50 border border-white/45 text-white backdrop-blur-md shadow-sm',
  };
  const promoPillCls = PROMO_PILL_CLASSES[promoStyleKey] || PROMO_PILL_CLASSES.dark;
  const heroTitleColor = heroPhrases?.titleColor || '#FFFFFF';
  const heroDescColor = heroPhrases?.descColor || '#F8FAFC';
  const heroAlign = heroPhrases?.textAlign || 'center';
  const alignContainerCls =
    heroAlign === 'right'
      ? 'text-right ml-auto mr-0 max-w-[62%] sm:max-w-xl lg:max-w-2xl px-1 sm:px-4'
      : heroAlign === 'left'
        ? 'text-left mr-auto ml-0 max-w-[62%] sm:max-w-xl lg:max-w-2xl px-1 sm:px-4'
        : 'text-center mx-auto max-w-3xl';
  const alignFlexCls =
    heroAlign === 'right'
      ? 'justify-start rtl:justify-start ltr:justify-end'
      : heroAlign === 'left'
        ? 'justify-end rtl:justify-end ltr:justify-start'
        : 'justify-center';
  const promoHref = (heroPhrases?.promoBannerHref || DEFAULT_HERO_PHRASES.promoBannerHref || '/redotpay-promo-code').trim();
  const defaultPromoText =
    lang === 'ar'
      ? (DEFAULT_HERO_PHRASES.promoBannerText || 'كود خصم RedotPay (خصم 2$ - 20$ + هدية 5$)')
      : lang === 'fr'
      ? 'Code Promo RedotPay (-2$ / -20$ + 5$)'
      : 'RedotPay Promo Code ($2 - $20 OFF + $5)';
  const customPromoText = (heroPhrases?.promoBannerText || '').trim();
  const promoText =
    lang === 'ar'
      ? (customPromoText || defaultPromoText)
      : (customPromoText && customPromoText !== DEFAULT_HERO_PHRASES.promoBannerText ? customPromoText : defaultPromoText);

  const renderHeroTitle1 = (text: string, isLightMode = false) => {
    const parts = (text || '').trim().split(' ');
    if (parts.length > 1) {
      return (
        <>
          {parts[0]}{' '}
          <span className={`text-[var(--store-primary)] ${isLightMode ? '' : 'drop-shadow-[0_0_10px_rgba(255,255,255,0.2)]'}`}>
            {parts.slice(1).join(' ')}
          </span>
        </>
      );
    }
    return (
      <span className={`text-[var(--store-primary)] ${isLightMode ? '' : 'drop-shadow-[0_0_10px_rgba(255,255,255,0.2)]'}`}>
        {text}
      </span>
    );
  };

  const { addToCart } = useCart();
  const [addedProductId, setAddedProductId] = useState<string | null>(null);
  const [showLoginToast, setShowLoginToast] = useState(false);
  const { user } = useAuth();
  const urlQuery = searchParams.get('q') || '';
  const [searchQuery, setSearchQuery] = useState(urlQuery);

  // Sync tab and search query from URL search params
  useEffect(() => {
    setSearchQuery(searchParams.get('q') || '');
    const currentTab = searchParams.get('tab');
    if (currentTab) {
      setActiveTab(currentTab);
    }
  }, [searchParams]);

  // Listen to custom category and search events from navbar / sidebar
  useEffect(() => {
    const handleCategorySelect = (e: any) => {
      if (typeof e.detail === 'string') {
        const tab = e.detail;
        setActiveTab(tab);
        setSearchQuery('');
        const url = new URL(window.location.href);
        url.searchParams.delete('q');
        if (tab === 'all') {
          url.searchParams.delete('tab');
        } else {
          url.searchParams.set('tab', tab);
        }
        window.history.replaceState({}, '', url.toString());
      }
    };

    const handleGlobalSearch = (e: any) => {
      if (typeof e.detail === 'string') {
        setSearchQuery(e.detail);
      }
    };

    window.addEventListener('store-category-select', handleCategorySelect);
    window.addEventListener('store-search-query', handleGlobalSearch);
    return () => {
      window.removeEventListener('store-category-select', handleCategorySelect);
      window.removeEventListener('store-search-query', handleGlobalSearch);
    };
  }, []);

  const selectTab = (tab: string) => {
    setActiveTab(tab);
    setSearchQuery('');
    const url = new URL(window.location.href);
    url.searchParams.delete('q');
    if (tab === 'all') {
      url.searchParams.delete('tab');
    } else {
      url.searchParams.set('tab', tab);
    }
    window.history.replaceState({}, '', url.toString());
  };

  // Load custom categories from Firestore
  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'storeCategories'), snap => {
      const list: {id:string;name:string;slug:string;emoji?:string;sortOrder:number}[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() } as any));
      list.sort((a, b) => a.sortOrder - b.sortOrder);
      setStoreCategories(list);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsub = subscribeProducts((rawList) => {
      const list = rawList.filter((data) => data.status !== 'draft' && data.status !== 'archived');
      // Sort by admin-set sortOrder, fallback to createdAt desc
      list.sort((a, b) => {
        const aO = typeof a.sortOrder === 'number' ? a.sortOrder : 999999;
        const bO = typeof b.sortOrder === 'number' ? b.sortOrder : 999999;
        if (aO !== bO) return aO - bO;
        const aT = typeof a.createdAt === 'number' ? a.createdAt : Number(a.createdAt || 0);
        const bT = typeof b.createdAt === 'number' ? b.createdAt : Number(b.createdAt || 0);
        return bT - aT;
      });
      setProducts(list);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const seedProducts = async () => {
    setLoading(true);
    const MOCK_PRODUCTS = [
      { id: '1', name: 'قالب سيرة ذاتية احترافي', price: 1500, type: 'digital', image: 'https://images.unsplash.com/photo-1586281380349-632531db7ed4?w=500&q=80', stock: 0, description: 'قالب سيرة ذاتية مميز واحترافي', status: 'published', createdAt: Date.now() },
      { id: '2', name: 'اشتراك نتفليكس شهر واحد', price: 2500, type: 'subscription', image: 'https://images.unsplash.com/photo-1574375927938-d5a98e8ffe85?w=500&q=80', stock: 0, description: 'اشتراك نتفليكس رسمي', status: 'published', createdAt: Date.now() - 1000 },
      { id: '3', name: 'كتاب تعلم البرمجة من الصفر', price: 900, type: 'digital', image: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=500&q=80', stock: 0, description: 'كتاب شامل لتعلم البرمجة', status: 'published', createdAt: Date.now() - 2000 },
      { id: '4', name: 'اشتراك سبوتيفاي بريميوم', price: 1200, type: 'subscription', image: 'https://images.unsplash.com/photo-1614680376573-df3480f0c6ff?w=500&q=80', stock: 0, description: 'استمع بدون إعلانات', status: 'published', createdAt: Date.now() - 3000 },
    ];
    for (const p of MOCK_PRODUCTS) {
      const { id, ...data } = p;
      await setDoc(doc(db, 'products', id), data);
    }
    setProducts(MOCK_PRODUCTS);
    setLoading(false);
  };

  const filteredProducts = products.filter(p => {
    // 1. Live Instant Search Query Match (any character typed matches name, description, or type)
    const term = searchQuery.trim().toLowerCase();
    if (term) {
      const matchName = (p.name || '').toLowerCase().includes(term) || (p.nameEn || '').toLowerCase().includes(term) || (p.nameFr || '').toLowerCase().includes(term);
      const matchDesc = (p.description || '').toLowerCase().includes(term) || (p.descriptionEn || '').toLowerCase().includes(term) || (p.descriptionFr || '').toLowerCase().includes(term);
      const matchType = (p.type || '').toLowerCase().includes(term);
      if (!matchName && !matchDesc && !matchType) return false;
    }
    // 2. Tab Match with smart type & category matching
    if (activeTab === 'all') return true;
    if (activeTab === 'favorites') return favoriteIds.includes(p.id);
    const cat = (p.category || '').toLowerCase();
    const name = (p.name || '').toLowerCase();
    if (activeTab === 'games') {
      return p.type === 'games' || cat.includes('لعب') || cat.includes('شحن');
    }
    if (activeTab === 'digital') {
      return p.type === 'digital' || cat.includes('رقمي') || cat.includes('كتب') || cat.includes('قوالب') || cat.includes('دورات');
    }
    if (activeTab === 'subscription') {
      return p.type === 'subscription' || cat.includes('اشتراك');
    }
    // Also match against dynamic storeCategories slugs
    const matchingCat = storeCategories.find(c => c.slug === activeTab);
    if (matchingCat) {
      return p.type === activeTab || (p.category || '').toLowerCase().includes(activeTab.toLowerCase()) || p.category === matchingCat.name;
    }
    return p.type === activeTab || p.category === activeTab;
  });

  return (
    <div className="pb-24">
      {/* Top Announcement Ticker Bar */}
      <div className="w-full border-b border-black/5 dark:border-white/5 bg-slate-100 dark:bg-[#131417] shadow-2xs">
        <TopTicker />
      </div>

      {/* 1. Hero Section (Gradient + Separate Artwork + HTML Text) */}
      <HeroSection
        banners={banners}
        bgStart={heroPhrases?.heroBgStart}
        bgMid={heroPhrases?.heroBgMid}
        bgEnd={heroPhrases?.heroBgEnd}
        bgImageUrl={heroPhrases?.heroBgImageUrl}
      >
        <div className="space-y-1.5 sm:space-y-2.5 text-start">
          {heroBadge && (
            <div
              className="inline-flex items-center gap-1 px-2 py-0.5 sm:px-3 sm:py-1 rounded-full border border-white/25 font-semibold text-white bg-black/25 backdrop-blur-sm max-w-full truncate"
              style={{ fontSize: `calc(clamp(8.5px, 1.9vw, 12px) * ${(heroPhrases?.badgeFontScale ?? 100) / 100})` }}
            >
              <span className="truncate">{heroBadge}</span>
            </div>
          )}

          {(heroTitle1 || heroTitle2) && (
            <h1
              className="font-black tracking-tight"
              style={{
                color: heroTitleColor,
                fontSize: `calc(clamp(14px, 3.6vw, 38px) * ${(heroPhrases?.titleFontScale ?? 100) / 100})`,
                lineHeight: 1.3,
                textShadow: '0 2px 8px rgba(0, 0, 0, 0.25)',
              }}
            >
              {heroTitle1 && <span className="block">{heroTitle1}</span>}
              {heroTitle2 && <span className="block">{heroTitle2}</span>}
            </h1>
          )}

          {heroDesc && (
            <p
              className="font-medium max-w-xl leading-snug"
              style={{
                color: heroDescColor,
                fontSize: `calc(clamp(10px, 2vw, 15px) * ${(heroPhrases?.descFontScale ?? 100) / 100})`,
                textShadow: '0 1px 4px rgba(0, 0, 0, 0.22)',
              }}
            >
              {heroDesc}
            </p>
          )}

          {(heroFeature1 || heroFeature2) && (
            <div
              className="flex flex-wrap items-center gap-x-4 gap-y-1 text-white font-bold"
              style={{ fontSize: `calc(clamp(10px, 1.8vw, 14px) * ${(heroPhrases?.featuresFontScale ?? 100) / 100})` }}
            >
              {heroFeature1 && (
                <div className="inline-flex items-center gap-1.5 max-w-full truncate">
                  <ShieldCheck className="w-4 h-4 text-emerald-200 shrink-0" />
                  <span className="truncate">{heroFeature1}</span>
                </div>
              )}
              {heroFeature2 && (
                <div className="hidden sm:inline-flex items-center gap-1.5 max-w-full truncate">
                  <Headphones className="w-4 h-4 text-cyan-200 shrink-0" />
                  <span className="truncate">{heroFeature2}</span>
                </div>
              )}
            </div>
          )}

          {promoEnabled && promoText && (() => {
            const promoFontScale = (heroPhrases?.promoFontScale ?? 100) / 100;
            const promoPadScale = (heroPhrases?.promoPadScale ?? 100) / 100;
            return (
              <div className="pt-1">
                <Link
                  href={promoHref}
                  className={`inline-flex items-center gap-1.5 sm:gap-2 max-w-full rounded-full font-bold leading-tight transition-all active:scale-95 ${promoPillCls}`}
                  style={{
                    fontSize: `calc(clamp(9.5px, 2.2vw, 14px) * ${promoFontScale})`,
                    paddingBlock: `calc(clamp(4px, 0.8vw, 6px) * ${promoPadScale})`,
                    paddingInline: `calc(clamp(10px, 2.2vw, 16px) * ${promoPadScale})`,
                  }}
                >
                  {promoIcon ? <span className="shrink-0">{promoIcon}</span> : null}
                  <span>{promoText}</span>
                </Link>
              </div>
            );
          })()}
        </div>
      </HeroSection>

      {/* 2. Products Section */}
      <section id="products-section" className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 mt-2 sm:mt-4 space-y-2 sm:space-y-4">
        
        {/* Filter Bar & Live Search — Modern Pill Style matching reference */}
        <div className="space-y-1.5">
          {/* 1. Full-Width Rounded Pill Search Bar (Desktop only) */}
          <div className="relative w-full hidden md:block">
            <div className="relative flex items-center w-full bg-slate-50 dark:bg-[var(--surface)] border border-slate-200/90 dark:border-[var(--border)] rounded-full shadow-xs transition-all focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--accent-soft)] px-3.5 sm:px-4 py-2 sm:py-2.5">
              <Search className="w-5 h-5 text-slate-400 dark:text-slate-500 shrink-0 select-none" />
              <input 
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchQuery(val);
                  window.dispatchEvent(new CustomEvent('store-search-query', { detail: val }));
                  const url = new URL(window.location.href);
                  if (val.trim()) {
                    url.searchParams.set('q', val);
                  } else {
                    url.searchParams.delete('q');
                  }
                  window.history.replaceState({}, '', url.toString());
                }}
                placeholder={t('store.searchPlaceholder')}
                className="w-full bg-transparent border-none text-xs sm:text-sm text-[var(--store-text)] px-3 focus:outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500 font-medium"
              />
              {searchQuery && (
                <button 
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    window.dispatchEvent(new CustomEvent('store-search-query', { detail: '' }));
                    const url = new URL(window.location.href);
                    url.searchParams.delete('q');
                    window.history.replaceState({}, '', url.toString());
                  }}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-full hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors mx-1"
                  title={t('store.clearSearch')}
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <div className="px-3.5 py-1.5 rounded-full bg-slate-200/70 dark:bg-slate-800 text-[11px] sm:text-xs font-bold text-slate-600 dark:text-slate-300 shrink-0 select-none">
                {lang === 'ar' ? 'بحث' : lang === 'fr' ? 'Chercher' : 'Search'}
              </div>
            </div>
          </div>

          {/* 2. Category Pills Row with Hidden Scrollbar */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 -mx-2.5 px-2.5 sm:mx-0 sm:px-0">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('open-mobile-search'))}
              aria-label={t('nav.search')}
              className="md:hidden w-10 h-10 rounded-full bg-white dark:bg-[#131417] border border-slate-200/90 dark:border-slate-800 text-[var(--store-text)] flex items-center justify-center shrink-0 shadow-xs active:scale-95 transition-all cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
            <button 
              onClick={() => selectTab('all')}
              className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                activeTab === 'all' 
                  ? 'bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border-2 border-emerald-500 shadow-xs' 
                  : 'bg-white dark:bg-[#131417] text-slate-700 dark:text-slate-300 border border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 font-medium hover:text-[var(--store-text)]'
              }`}
            >
              <LayoutGrid className="w-4 h-4 shrink-0" />
              <span>{t('nav.all')}</span>
            </button>
            {favoriteIds.length > 0 && (
              <button
                onClick={() => selectTab('favorites')}
                className={`px-3.5 py-2 rounded-full text-xs sm:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  activeTab === 'favorites'
                    ? 'bg-rose-500/15 text-rose-500 border-2 border-rose-500 shadow-xs'
                    : 'bg-white dark:bg-[#131417] text-slate-700 dark:text-slate-300 border border-slate-200/90 dark:border-slate-800 hover:border-rose-400/60 font-medium'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 shrink-0 ${activeTab === 'favorites' ? 'fill-rose-500 text-rose-500' : 'text-rose-500'}`} />
                <span>{lang === 'ar' ? 'المفضلة' : lang === 'fr' ? 'Favoris' : 'Favorites'}</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-rose-500/15 text-rose-500">{favoriteIds.length}</span>
              </button>
            )}
            {storeCategories.length > 0 ? storeCategories.map(cat => {
              const isActive = activeTab === cat.slug;
              return (
                <button
                  key={cat.id}
                  onClick={() => selectTab(cat.slug)}
                  className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    isActive 
                      ? 'bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border-2 border-emerald-500 shadow-xs' 
                      : 'bg-white dark:bg-[#131417] text-slate-700 dark:text-slate-300 border border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 font-medium hover:text-[var(--store-text)]'
                  }`}
                >
                  {cat.emoji && <CategoryIcon value={cat.emoji} sizeClass="w-4 h-4" />}
                  <span>{localizeCategoryName(cat.name, lang)}</span>
                </button>
              );
            }) : (
              <>
                {['digital', 'subscription', 'games'].map((slug) => {
                  const isActive = activeTab === slug;
                  const label = slug === 'digital' ? t('nav.digital') : slug === 'subscription' ? t('nav.subs') : t('category.games');
                  const emoji = slug === 'digital' ? '💻' : slug === 'subscription' ? '🔑' : '🎮';
                  return (
                    <button 
                      key={slug}
                      onClick={() => selectTab(slug)} 
                      className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                        isActive 
                          ? 'bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border-2 border-emerald-500 shadow-xs' 
                          : 'bg-white dark:bg-[#131417] text-slate-700 dark:text-slate-300 border border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 font-medium hover:text-[var(--store-text)]'
                      }`}
                    >
                      <span className="text-base leading-none shrink-0">{emoji}</span>
                      <span>{label}</span>
                    </button>
                  );
                })}
              </>
            )}
          </div>
        </div>

        {/* Live Search Result Indicator */}
        {searchQuery.trim() && (
          <div className="flex items-center justify-between text-xs text-[var(--store-text-muted)] bg-[var(--store-card)] border border-[var(--store-border)] px-4 py-2 rounded-xl">
            <span>{t('store.searchResultsFor')} <strong className="text-[var(--store-text)]">"{searchQuery}"</strong> ({filteredProducts.length} {t('store.productsCount')})</span>
            <button 
              type="button"
              onClick={() => {
                setSearchQuery('');
                window.dispatchEvent(new CustomEvent('store-search-query', { detail: '' }));
                const url = new URL(window.location.href);
                url.searchParams.delete('q');
                window.history.replaceState({}, '', url.toString());
              }}
              className="text-emerald-500 hover:underline font-bold"
            >
              {t('store.clearFilter')}
            </button>
          </div>
        )}
        {/* Development Seed Button */}
        {!loading && products.length === 0 && (
          <div className="text-center py-10">
            <button onClick={seedProducts} className="px-4 py-2 bg-emerald-500 text-white rounded-md font-medium text-sm">
              رفع المنتجات إلى قاعدة البيانات (Firestore)
            </button>
          </div>
        )}

        {/* ── Product Display: Sectioned by category ──────────────────────── */}
        {loading ? (
          <div className="space-y-10">
            {[1, 2, 3].map(s => (
              <div key={s} className="space-y-3">
                <div className="h-7 w-36 bg-[var(--store-card)] border border-[var(--store-border)] rounded-lg animate-pulse" />
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                  {[1,2,3,4,5].map(i => (
                    <div key={i} className="rounded-2xl bg-[var(--store-card)] border border-[var(--store-border)] animate-pulse" style={{aspectRatio:'1'}} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="text-center py-16 px-4 bg-[var(--store-card)] border border-[var(--store-border)] rounded-2xl space-y-4">
            <Search className="w-8 h-8 mx-auto text-emerald-500 opacity-60" />
            <div className="space-y-1">
              <h3 className="font-bold text-base text-[var(--store-text)]">{t('store.noProductsFound')}</h3>
              <p className="text-sm text-[var(--store-text-muted)]">
                {searchQuery ? `${t('store.noResults')} "${searchQuery}"` : t('store.noProductsInCat')}
              </p>
            </div>
            {(searchQuery || activeTab !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  selectTab('all');
                  window.dispatchEvent(new CustomEvent('store-search-query', { detail: '' }));
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-sm"
              >
                <span>{t('store.viewAllProducts')}</span>
              </button>
            )}
          </div>
        ) : (() => {
          const isNextImageSupported = (src: string) => {
            if (!src) return false;
            if (src.startsWith('/')) return true;
            try {
              const host = new URL(src).hostname;
              return (
                host === 'i.ibb.co' ||
                host.endsWith('.ibb.co') ||
                host === 'images.unsplash.com' ||
                host === 'storage.googleapis.com' ||
                host === 'firebasestorage.googleapis.com' ||
                host.endsWith('.firebasestorage.app') ||
                host.endsWith('.googleusercontent.com')
              );
            } catch {
              return false;
            }
          };

          // ── reusable product card ──────────────────────────────────────────
          const renderCard = (product: any) => {
            const rawImg = (product.imageUrl || product.image || '').replace(/^"+|"+$/g, '').trim();
            const useNextImg = isNextImageSupported(rawImg);
            const isFav = favoriteIds.includes(product.id);
            const outOfStock = Boolean(
              product.status === 'out_of_stock' ||
              (product.stockType === 'numeric'
                ? (!product.unlimitedStock && typeof product.stock === 'number' && product.stock <= 0)
                : (product.stockLinks && Array.isArray(product.stockLinks)
                    ? product.stockLinks.length === 0
                    : typeof product.stock === 'number' && product.stock <= 0))
            );
            return (
              <div key={product.id} className={`group store-card rounded-2xl overflow-hidden flex flex-col h-full border border-[var(--store-border)] transition-all duration-300 ${outOfStock ? 'hover:border-rose-500/40' : 'hover:border-[var(--store-primary)]/50'}`}>
                <Link href={`/product/${product.id}`} className="block relative bg-[var(--store-bg)]" aria-label={product.name}>
                  <div className="aspect-square w-full relative overflow-hidden flex items-center justify-center bg-[var(--store-bg)]">
                    {useNextImg ? (
                      <Image
                        src={rawImg}
                        alt={product.name}
                        fill
                        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 240px"
                        className={`object-contain transition-transform duration-300 ${outOfStock ? 'grayscale opacity-80' : 'group-hover:scale-105'}`}
                      />
                    ) : (
                      <img
                        src={rawImg}
                        alt={product.name}
                        loading="lazy"
                        decoding="async"
                        width={400}
                        height={400}
                        className={`w-full h-full object-contain transition-transform duration-300 ${outOfStock ? 'grayscale opacity-80' : 'group-hover:scale-105'}`}
                      />
                    )}
                    {outOfStock && (
                      <div className="absolute inset-0 bg-black/25 flex items-center justify-center z-10 pointer-events-none">
                        <span className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-black shadow-lg border border-white/20">
                          {t('store.outOfStock')}
                        </span>
                      </div>
                    )}
                    {Boolean(product.showTypeBadge) && (
                      <div className="absolute top-2.5 left-2.5 z-10 pointer-events-none">
                        <span className="bg-black/75 backdrop-blur-md border border-white/10 text-white text-[10px] font-bold px-2 py-0.5 rounded-md">
                          {product.category === 'شحن ألعاب' || product.type === 'games' ? t('badge.games') : (product.type === 'digital' ? t('badge.digital') : t('badge.sub'))}
                        </span>
                      </div>
                    )}
                    {/* Semi-transparent Favorite Heart Button (opposite LOKSTOR logo) */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        toggleFavorite(product.id);
                      }}
                      aria-label={isFav ? (lang === 'ar' ? 'إزالة من المفضلة' : 'Remove from favorites') : (lang === 'ar' ? 'إضافة للمفضلة' : 'Add to favorites')}
                      title={isFav ? (lang === 'ar' ? 'إزالة من المفضلة' : 'Remove from favorites') : (lang === 'ar' ? 'إضافة للمفضلة' : 'Add to favorites')}
                      className={`absolute top-2.5 right-2.5 z-20 w-8 h-8 rounded-full backdrop-blur-md border flex items-center justify-center transition-all cursor-pointer active:scale-90 ${
                        isFav
                          ? 'bg-rose-500/20 border-rose-500/50 text-rose-500 shadow-sm'
                          : 'bg-white/60 dark:bg-black/40 border-black/10 dark:border-white/15 text-slate-700 dark:text-white/85 hover:text-rose-500 hover:bg-white/90 dark:hover:bg-black/65'
                      }`}
                    >
                      <Heart className={`w-4 h-4 transition-transform ${isFav ? 'fill-rose-500 text-rose-500 scale-110' : ''}`} />
                    </button>
                  </div>
                </Link>
                <div className="p-2.5 sm:p-4 border-t border-[var(--store-border)]/60 flex-1 flex flex-col justify-between gap-2 sm:gap-2.5 bg-[var(--store-card)]">
                  <Link href={`/product/${product.id}`}>
                    <h2 className="font-bold text-[var(--store-text)] text-xs sm:text-sm line-clamp-2 min-h-[2rem] sm:min-h-[2.5rem] leading-snug hover:text-[var(--store-primary)] transition-colors" title={getLocalizedProductField(product, 'name', lang)}>{getLocalizedProductField(product, 'name', lang)}</h2>
                  </Link>
                  <div className="flex items-end sm:items-center justify-between gap-1 sm:gap-2 flex-wrap pt-1 mt-auto">
                    {product.priceUnspecified ? (
                      <span className="inline-flex items-center gap-1 font-bold text-amber-500 text-[11px] sm:text-sm whitespace-nowrap bg-amber-500/10 px-1.5 sm:px-2 py-0.5 rounded border border-amber-500/20">{t('store.priceUnspecified')}</span>
                    ) : (
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="font-bold text-[var(--store-primary)] dark:text-white text-sm sm:text-lg leading-none whitespace-nowrap">
                          {formatCurrency(product.price)}
                        </span>
                        {product.originalPrice && product.originalPrice > product.price && (
                          <div className="flex items-center gap-1">
                            <span className="text-[10px] sm:text-[11px] font-medium text-[var(--store-text-muted)] line-through decoration-red-500/50">
                              {product.originalPrice}
                            </span>
                            <span className="text-[8px] sm:text-[9px] font-bold text-red-500 bg-red-500/10 px-1 py-0.5 rounded">
                              <span className="hidden sm:inline">{t('store.save')} </span>{Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)}%
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                    {outOfStock ? (
                      <div className="flex items-center gap-1 px-1.5 sm:px-2.5 py-1 sm:py-1.5 rounded-md font-bold text-[10px] sm:text-xs bg-red-500/10 border border-red-500/30 text-red-500 cursor-not-allowed shrink-0">
                        <PackageX className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                        <span>{t('store.outOfStock')}</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 shrink-0">
                        {product.hasVariants || product.priceUnspecified ? (
                          <Link href={`/product/${product.id}`}
                            className="flex items-center justify-center px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-md font-bold text-[11px] sm:text-xs bg-[var(--store-primary)] dark:bg-[var(--accent)] dark:text-[var(--on-accent)] text-white hover:opacity-90 transition-opacity shadow-sm whitespace-nowrap"
                            title={t('store.viewProduct')}>
                            <span>{product.priceUnspecified ? t('store.topUp') : t('store.options')}</span>
                          </Link>
                        ) : (
                          <>
                            <Link href={`/checkout/${product.id}`}
                              className="flex items-center justify-center px-1.5 sm:px-2.5 py-1 sm:py-1.5 rounded-md font-bold text-[11px] sm:text-xs bg-[var(--store-primary)] dark:bg-[var(--accent)] dark:text-[var(--on-accent)] text-white hover:opacity-90 transition-opacity shadow-sm whitespace-nowrap"
                              title={t('store.directBuy')}>
                              <span>{t('store.buy')}</span>
                            </Link>
                            <button type="button"
                              onClick={() => {
                                if (!user) { setShowLoginToast(true); setTimeout(() => setShowLoginToast(false), 3500); return; }
                                addToCart({ id: product.id, name: product.name, price: product.price, imageUrl: (product.imageUrl || product.image || '').replace(/^"+|"+$/g, ''), quantity: 1, type: product.type });
                                setAddedProductId(product.id);
                                setTimeout(() => setAddedProductId(null), 1500);
                              }}
                              className={`p-1 sm:p-1.5 rounded-md border text-[10px] sm:text-xs font-bold transition-all flex items-center justify-center shrink-0 ${addedProductId === product.id ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-400 scale-105' : 'border-[var(--store-border)] bg-[var(--store-bg)] text-[var(--store-text)] hover:border-[var(--store-primary)] hover:text-[var(--store-primary)] hover:bg-[var(--store-card)]'}`}
                              title={t('store.addToCart')}
                              aria-label={addedProductId === product.id ? t('store.addedToCart') : `${t('store.addToCart')} - ${product.name}`}
                            >
                              {addedProductId === product.id ? <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400" /> : <ShoppingCart className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          };

          // ── Section renderer ───────────────────────────────────────────────
          const renderSection = (emoji: string | undefined, title: string, slug: string, prods: any[], showViewAll: boolean) => (
            <section key={slug} className="space-y-2 sm:space-y-3">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => showViewAll && selectTab(slug)}
                  className={`flex items-center gap-2 flex-1 min-w-0 text-start group ${showViewAll ? 'cursor-pointer' : 'cursor-default'}`}
                >
                  {emoji && <CategoryIcon value={emoji} sizeClass="w-4 h-4 sm:w-5 sm:h-5" withBadge />}
                  <h2 className="text-xs sm:text-lg font-extrabold text-[var(--store-text)] tracking-tight leading-snug line-clamp-2 group-hover:text-[var(--store-primary)] transition-colors">{localizeCategory(title)}</h2>
                  <span className="hidden sm:inline text-xs text-[var(--store-text-muted)] bg-[var(--store-card)] border border-[var(--store-border)] rounded-full px-2 py-0.5 font-medium flex-shrink-0">
                    {prods.length} {t('store.productsCount')}
                  </span>
                </button>
                {showViewAll && (
                  <button
                    type="button"
                    onClick={() => selectTab(slug)}
                    aria-label={t('store.viewSection')}
                    title={t('store.viewSection')}
                    className="w-8 h-8 rounded-full border border-[var(--store-border)] bg-[var(--store-card)] text-[var(--store-primary)] hover:bg-[var(--store-primary)] hover:text-white flex items-center justify-center flex-shrink-0 transition-all shadow-2xs cursor-pointer active:scale-95 text-sm font-black"
                  >
                    {lang === 'ar' ? '←' : '→'}
                  </button>
                )}
              </div>
              {/* Divider */}
              <div className="h-px bg-gradient-to-l from-transparent via-[var(--store-border)] to-transparent" />
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-4">
                {prods.map(p => renderCard(p))}
              </div>
            </section>
          );

          // ─────────────────────────────────────────────────────────────────
          // CASE 1: Searching → flat results with no section headers
          // ─────────────────────────────────────────────────────────────────
          if (searchQuery.trim()) {
            return (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {filteredProducts.map(p => renderCard(p))}
              </div>
            );
          }

          // ─────────────────────────────────────────────────────────────────
          // CASE 2: specific tab selected → show only that section
          // ─────────────────────────────────────────────────────────────────
          if (activeTab !== 'all') {
            const activeCat = storeCategories.find(c => c.slug === activeTab);
            const title = activeCat ? activeCat.name : activeTab;
            const emoji = activeCat?.emoji;
            return renderSection(emoji, title, activeTab, filteredProducts, false);
          }

          // ─────────────────────────────────────────────────────────────────
          // CASE 3: All tab → show each category as its own section
          // ─────────────────────────────────────────────────────────────────
          if (storeCategories.length > 0) {
            const assigned = new Set<string>();
            const sections = storeCategories.map(cat => {
              const slugLower = (cat.slug || '').trim().toLowerCase();
              const nameLower = (cat.name || '').trim().toLowerCase();
              const catProds = products.filter(p => {
                const pType = (p.type || '').trim().toLowerCase();
                const pCat = (p.category || '').trim().toLowerCase();
                const match =
                  (slugLower !== '' && (pType === slugLower || pCat === slugLower)) ||
                  (nameLower !== '' && pCat === nameLower);
                if (match) assigned.add(p.id);
                return match;
              });
              return { cat, prods: catProds };
            }).filter(s => s.prods.length > 0);

            const uncategorized = products.filter(p => !assigned.has(p.id));

            return (
              <div className="space-y-6 sm:space-y-8">
                {sections.map(({ cat, prods }) =>
                  renderSection(cat.emoji, localizeCategoryName(cat.name, lang), cat.slug, prods, true)
                )}
                {uncategorized.length > 0 &&
                  renderSection('📦', t('store.otherProducts'), '__other__', uncategorized, false)}
              </div>
            );
          }

          // Fallback: no categories defined → flat grid
          return (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {filteredProducts.map(p => renderCard(p))}
            </div>
          );
        })()}

      </section>
      <ReviewsCarousel products={products} />

    {/* Toast: Login required to add to cart */}
    {showLoginToast && (
      <div
        role="alert"
        aria-live="assertive"
        style={{
          position: 'fixed',
          bottom: '80px',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 9999,
        }}
        className="flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-2xl shadow-black/30 border border-amber-500/30 bg-[#1c1200] text-amber-300 text-sm font-bold w-max"
      >
        <div className="w-8 h-8 rounded-full bg-amber-500/20 flex items-center justify-center shrink-0">
          <LogIn className="w-4 h-4 text-amber-400" />
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-amber-200 font-bold text-sm">{t('store.loginRequired')}</span>
          <span className="text-amber-400/80 text-xs font-medium">{t('store.loginRequiredDesc')}</span>
        </div>
      </div>
    )}
    </div>
  );
}


export default function HomePageClient({ initialProducts, initialCategories, initialBanners, initialHeroPhrases }: { initialProducts: any[], initialCategories: any[], initialBanners: any[], initialHeroPhrases?: any }) {
  return (
    <Suspense fallback={<div className="min-h-screen"></div>}>
      <HomePageContent initialProducts={initialProducts} initialCategories={initialCategories} initialBanners={initialBanners} initialHeroPhrases={initialHeroPhrases} />
    </Suspense>
  );
}
