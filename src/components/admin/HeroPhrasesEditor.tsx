'use client';

import { useState, useEffect } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useStoreSettings, saveStoreSettings, DEFAULT_HERO_PHRASES, HeroPhrasesConfig } from '@/lib/store-settings';
import { logAdminActivity } from '@/lib/admin-logger';
import { 
  Sparkles, Type, AlignLeft, AlignCenter, AlignRight, ShieldCheck, Headphones, 
  Save, RotateCcw, Check, AlertCircle, Loader2, Eye, CreditCard, Link2, Upload, Trash2
} from 'lucide-react';

const PROMO_QUICK_EMOJIS = ['💳', '🎁', '🔥', '✨', '⚡', '🚀', '💎', '🏷️'];

interface Props {
  compact?: boolean;
}

export default function HeroPhrasesEditor({ compact = false }: Props) {
  const currentSettings = useStoreSettings();
  
  const [phrases, setPhrases] = useState<HeroPhrasesConfig>(() => ({
    badge: currentSettings.heroPhrases?.badge ?? DEFAULT_HERO_PHRASES.badge,
    titleLine1: currentSettings.heroPhrases?.titleLine1 ?? DEFAULT_HERO_PHRASES.titleLine1,
    titleLine2: currentSettings.heroPhrases?.titleLine2 ?? DEFAULT_HERO_PHRASES.titleLine2,
    description: currentSettings.heroPhrases?.description ?? DEFAULT_HERO_PHRASES.description,
    feature1: currentSettings.heroPhrases?.feature1 ?? DEFAULT_HERO_PHRASES.feature1,
    feature2: currentSettings.heroPhrases?.feature2 ?? DEFAULT_HERO_PHRASES.feature2,
    promoBannerEnabled: currentSettings.heroPhrases?.promoBannerEnabled !== false,
    promoBannerIcon: currentSettings.heroPhrases?.promoBannerIcon ?? DEFAULT_HERO_PHRASES.promoBannerIcon,
    promoBannerText: currentSettings.heroPhrases?.promoBannerText ?? DEFAULT_HERO_PHRASES.promoBannerText,
    promoBannerHref: currentSettings.heroPhrases?.promoBannerHref ?? DEFAULT_HERO_PHRASES.promoBannerHref,
    textAlign: currentSettings.heroPhrases?.textAlign ?? DEFAULT_HERO_PHRASES.textAlign ?? 'center',
    titleColor: currentSettings.heroPhrases?.titleColor ?? DEFAULT_HERO_PHRASES.titleColor ?? '#FFFFFF',
    descColor: currentSettings.heroPhrases?.descColor ?? DEFAULT_HERO_PHRASES.descColor ?? '#F8FAFC',
    promoStyle: currentSettings.heroPhrases?.promoStyle ?? DEFAULT_HERO_PHRASES.promoStyle ?? 'dark',
    promoFontScale: currentSettings.heroPhrases?.promoFontScale ?? 100,
    promoPadScale: currentSettings.heroPhrases?.promoPadScale ?? 100,
    badgeFontScale: currentSettings.heroPhrases?.badgeFontScale ?? 100,
    titleFontScale: currentSettings.heroPhrases?.titleFontScale ?? 100,
    descFontScale: currentSettings.heroPhrases?.descFontScale ?? 100,
    featuresFontScale: currentSettings.heroPhrases?.featuresFontScale ?? 100,
    heroBgStart: currentSettings.heroPhrases?.heroBgStart ?? '#10C97F',
    heroBgMid: currentSettings.heroPhrases?.heroBgMid ?? '#0B9CA8',
    heroBgEnd: currentSettings.heroPhrases?.heroBgEnd ?? '#075E73',
    heroBgImageUrl: currentSettings.heroPhrases?.heroBgImageUrl ?? '',
  }));

  const [saving, setSaving] = useState(false);
  const [uploadingBg, setUploadingBg] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [activeBanner, setActiveBanner] = useState<{ imageUrl?: string; scale?: number } | null>(null);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'storeBanners'), (snap) => {
      const list: any[] = [];
      snap.forEach((d) => {
        const data = d.data();
        if (data.status === 'draft' || data.status === 'archived') return;
        list.push({ id: d.id, ...data });
      });
      list.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
      setActiveBanner(list[0] || null);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (currentSettings.heroPhrases) {
      setPhrases({
        badge: currentSettings.heroPhrases.badge ?? DEFAULT_HERO_PHRASES.badge,
        titleLine1: currentSettings.heroPhrases.titleLine1 ?? DEFAULT_HERO_PHRASES.titleLine1,
        titleLine2: currentSettings.heroPhrases.titleLine2 ?? DEFAULT_HERO_PHRASES.titleLine2,
        description: currentSettings.heroPhrases.description ?? DEFAULT_HERO_PHRASES.description,
        feature1: currentSettings.heroPhrases.feature1 ?? DEFAULT_HERO_PHRASES.feature1,
        feature2: currentSettings.heroPhrases.feature2 ?? DEFAULT_HERO_PHRASES.feature2,
        promoBannerEnabled: currentSettings.heroPhrases.promoBannerEnabled !== false,
        promoBannerIcon: currentSettings.heroPhrases.promoBannerIcon ?? DEFAULT_HERO_PHRASES.promoBannerIcon,
        promoBannerText: currentSettings.heroPhrases.promoBannerText ?? DEFAULT_HERO_PHRASES.promoBannerText,
        promoBannerHref: currentSettings.heroPhrases.promoBannerHref ?? DEFAULT_HERO_PHRASES.promoBannerHref,
        textAlign: currentSettings.heroPhrases.textAlign ?? DEFAULT_HERO_PHRASES.textAlign ?? 'center',
        titleColor: currentSettings.heroPhrases.titleColor ?? DEFAULT_HERO_PHRASES.titleColor ?? '#FFFFFF',
        descColor: currentSettings.heroPhrases.descColor ?? DEFAULT_HERO_PHRASES.descColor ?? '#F8FAFC',
        promoStyle: currentSettings.heroPhrases.promoStyle ?? DEFAULT_HERO_PHRASES.promoStyle ?? 'dark',
        promoFontScale: currentSettings.heroPhrases.promoFontScale ?? 100,
        promoPadScale: currentSettings.heroPhrases.promoPadScale ?? 100,
        badgeFontScale: currentSettings.heroPhrases.badgeFontScale ?? 100,
        titleFontScale: currentSettings.heroPhrases.titleFontScale ?? 100,
        descFontScale: currentSettings.heroPhrases.descFontScale ?? 100,
        featuresFontScale: currentSettings.heroPhrases.featuresFontScale ?? 100,
        heroBgStart: currentSettings.heroPhrases.heroBgStart ?? '#10C97F',
        heroBgMid: currentSettings.heroPhrases.heroBgMid ?? '#0B9CA8',
        heroBgEnd: currentSettings.heroPhrases.heroBgEnd ?? '#075E73',
        heroBgImageUrl: currentSettings.heroPhrases.heroBgImageUrl ?? '',
      });
    }
  }, [currentSettings.heroPhrases]);

  const notify = (text: string, type: 'success' | 'error' = 'success') => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSaving(true);
    try {
      await saveStoreSettings({
        heroPhrases: {
          badge: (phrases.badge || '').trim(),
          titleLine1: (phrases.titleLine1 || '').trim(),
          titleLine2: (phrases.titleLine2 || '').trim(),
          description: (phrases.description || '').trim(),
          feature1: (phrases.feature1 || '').trim(),
          feature2: (phrases.feature2 || '').trim(),
          promoBannerEnabled: phrases.promoBannerEnabled !== false,
          promoBannerIcon: (phrases.promoBannerIcon ?? '💳').trim(),
          promoBannerText: (phrases.promoBannerText || '').trim(),
          promoBannerHref: (phrases.promoBannerHref || '/redotpay-promo-code').trim(),
          textAlign: phrases.textAlign || 'center',
          titleColor: phrases.titleColor || '#FFFFFF',
          descColor: phrases.descColor || '#F8FAFC',
          promoStyle: phrases.promoStyle || 'dark',
          promoFontScale: phrases.promoFontScale ?? 100,
          promoPadScale: phrases.promoPadScale ?? 100,
          badgeFontScale: phrases.badgeFontScale ?? 100,
          titleFontScale: phrases.titleFontScale ?? 100,
          descFontScale: phrases.descFontScale ?? 100,
          featuresFontScale: phrases.featuresFontScale ?? 100,
          heroBgStart: phrases.heroBgStart || '#10C97F',
          heroBgMid: phrases.heroBgMid || '#0B9CA8',
          heroBgEnd: phrases.heroBgEnd || '#075E73',
          heroBgImageUrl: (phrases.heroBgImageUrl || '').trim(),
        }
      });

      await logAdminActivity({
        category: 'settings',
        actionType: 'update',
        title: 'تحديث نصوص وعبارات الواجهة الترحيبية (الهيرو)',
        description: 'تم تحديث عبارات الهيرو والعناوين والشارات من لوحة التحكم',
      });

      notify('تم حفظ عبارات الواجهة بنجاح وتحديثها فورياً على المتجر!');
    } catch (err: any) {
      notify('فشل الحفظ: ' + (err?.message || 'خطأ غير معروف'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    if (!confirm('هل أنت متأكد من استعادة العبارات والنصوص الافتراضية؟')) return;
    setPhrases({ ...DEFAULT_HERO_PHRASES });
  };

  // Helper for title preview formatting
  const renderPreviewTitle1 = (val?: string) => {
    const text = val || DEFAULT_HERO_PHRASES.titleLine1 || '';
    const parts = text.split(' ');
    if (parts.length > 1) {
      return (
        <span>
          {parts[0]} <span className="text-emerald-400 drop-shadow-[0_0_10px_rgba(52,211,153,0.3)]">{parts.slice(1).join(' ')}</span>
        </span>
      );
    }
    return <span className="text-emerald-400">{text}</span>;
  };

  const inputCls = "w-full bg-[var(--admin-bg)] border border-[var(--admin-border)] rounded-xl px-3.5 py-2.5 text-sm text-[var(--admin-text)] focus:outline-none focus:border-[var(--admin-primary)] transition-all placeholder:text-[var(--admin-text-muted)]/50";

  return (
    <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-2xl p-5 sm:p-6 space-y-6 shadow-xs" dir="rtl">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--admin-border)] pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0 border border-emerald-500/20">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[var(--admin-text)] flex items-center gap-2">
              <span>نصوص وعبارات الواجهة الترحيبية (الهيرو)</span>
              <span className="text-[11px] font-normal px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                مباشر للزوار
              </span>
            </h2>
            <p className="text-xs text-[var(--admin-text-muted)] mt-0.5">
              تحكّم بكل عبارة وعنوان وشارة تظهر في واجهة المتجر الرئيسية مع الحفاظ على التنسيق والجمالية
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleResetDefaults}
            disabled={saving}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-bg)] text-xs font-semibold text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] hover:bg-[var(--admin-hover)] transition-all"
            title="استعادة النصوص الأصلية"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>الافتراضي</span>
          </button>

          <button
            type="button"
            onClick={() => handleSave()}
            disabled={saving}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--admin-primary)] text-[var(--admin-bg)] text-xs sm:text-sm font-bold hover:opacity-90 transition-opacity shadow-xs disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{saving ? 'جاري الحفظ...' : 'حفظ التعديلات'}</span>
          </button>
        </div>
      </div>

      {/* Feedback Toast */}
      {feedback && (
        <div className={`p-3 rounded-xl text-sm font-medium flex items-center gap-2 border animate-in fade-in duration-200 ${
          feedback.type === 'success' 
            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' 
            : 'bg-red-500/10 text-red-500 border-red-500/20'
        }`}>
          {feedback.type === 'success' ? <Check className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Input Fields Grid */}
      <form onSubmit={handleSave} className="space-y-5">
        
        {/* Text Alignment Selector */}
        <div className="p-3.5 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-bg)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs sm:text-sm font-bold text-[var(--admin-text)]">مكان وضع النصوص في البانر (المحاذاة)</p>
            <p className="text-[11px] text-[var(--admin-text-muted)]">اختر يمين أو يسار إذا كان البانر يحتوي على رسمة في الجهة المقابلة</p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--admin-card)] border border-[var(--admin-border)] self-start sm:self-auto">
            {[
              { key: 'right' as const, label: 'يمين', icon: AlignRight },
              { key: 'center' as const, label: 'وسط', icon: AlignCenter },
              { key: 'left' as const, label: 'يسار', icon: AlignLeft },
            ].map((opt) => {
              const Icon = opt.icon;
              const active = (phrases.textAlign || 'center') === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setPhrases((p) => ({ ...p, textAlign: opt.key }))}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-emerald-500 text-slate-950 shadow-xs'
                      : 'text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 1. Badge (الشارة العلوية) */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs sm:text-sm font-bold text-[var(--admin-text)] flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              <span>1. الشارة الترويجية العلوية (Badge)</span>
              <span className="text-[11px] font-normal text-[var(--admin-text-muted)]">(الإطار البيضاوي أعلى العنوان)</span>
            </label>
            <div className="flex items-center gap-2 text-[11px] font-bold text-[var(--admin-text-muted)]">
              <span>الحجم:</span>
              <input
                type="range"
                min={60}
                max={160}
                step={5}
                value={phrases.badgeFontScale ?? 100}
                onChange={(e) => setPhrases((p) => ({ ...p, badgeFontScale: Number(e.target.value) }))}
                className="w-24 accent-emerald-500 cursor-pointer"
              />
              <span className="font-mono text-emerald-500 w-9 text-left">{phrases.badgeFontScale ?? 100}%</span>
            </div>
          </div>
          <div className="relative">
            <input
              type="text"
              value={phrases.badge || ''}
              onChange={(e) => setPhrases(p => ({ ...p, badge: e.target.value }))}
              placeholder="مثال: متجر المنتجات الرقمية الأول في الجزائر"
              className={inputCls}
            />
          </div>
        </div>

        {/* 2 & 3. Title Lines (سطرا العنوان) */}
        <div className="space-y-2">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs sm:text-sm font-bold text-[var(--admin-text)] flex items-center gap-2">
                <Type className="w-4 h-4 text-emerald-500" />
                <span>2. العنوان الرئيسي - السطر الأول</span>
              </label>
              <input
                type="text"
                value={phrases.titleLine1 || ''}
                onChange={(e) => setPhrases(p => ({ ...p, titleLine1: e.target.value }))}
                placeholder="مثال: أفضل المنتجات الرقمية"
                className={inputCls}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs sm:text-sm font-bold text-[var(--admin-text)] flex items-center gap-2">
                <Type className="w-4 h-4 text-emerald-500" />
                <span>3. العنوان الرئيسي - السطر الثاني</span>
              </label>
              <input
                type="text"
                value={phrases.titleLine2 || ''}
                onChange={(e) => setPhrases(p => ({ ...p, titleLine2: e.target.value }))}
                placeholder="مثال: بدفع إلكتروني آمن"
                className={inputCls}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--admin-text-muted)]">
            <span>💡 يظهر كل سطر مستقلاً، مع تكيف تلقائي حسب حجم الشاشة.</span>
            <div className="flex items-center gap-2 font-bold">
              <span>حجم خط العنوان:</span>
              <input
                type="range"
                min={60}
                max={160}
                step={5}
                value={phrases.titleFontScale ?? 100}
                onChange={(e) => setPhrases((p) => ({ ...p, titleFontScale: Number(e.target.value) }))}
                className="w-28 accent-emerald-500 cursor-pointer"
              />
              <span className="font-mono text-emerald-500 w-9 text-left">{phrases.titleFontScale ?? 100}%</span>
            </div>
          </div>

          {/* Custom Background Image Upload */}
          <div className="pt-3 border-t border-[var(--admin-border)] flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs font-bold text-[var(--admin-text)]">أو رفع صورة خلفية مخصصة من جهازك:</div>
              <p className="text-[11px] text-[var(--admin-text-muted)]">تُعرض بجودتها الكاملة مكان التدرج اللوني، ويمكنك إزالتها في أي وقت.</p>
            </div>
            <div className="flex items-center gap-2.5">
              {phrases.heroBgImageUrl && (
                <div className="flex items-center gap-2">
                  <img
                    src={phrases.heroBgImageUrl}
                    alt="خلفية البانر"
                    className="w-16 h-9 rounded-lg object-cover border border-[var(--admin-border)]"
                  />
                  <button
                    type="button"
                    onClick={() => setPhrases((p) => ({ ...p, heroBgImageUrl: '' }))}
                    className="p-2 rounded-lg border border-red-500/30 bg-red-500/10 text-red-500 hover:bg-red-500/20 cursor-pointer"
                    title="إزالة صورة الخلفية"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer transition-colors shadow-xs">
                {uploadingBg ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                <span>{uploadingBg ? 'جاري الرفع...' : 'رفع صورة خلفية'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploadingBg}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setUploadingBg(true);
                    try {
                      const fd = new FormData();
                      fd.append('image', file);
                      const res = await fetch('/api/admin/upload-image', { method: 'POST', body: fd });
                      const data = await res.json();
                      if (data.success && data.url) {
                        setPhrases((p) => ({ ...p, heroBgImageUrl: data.url }));
                        notify('تم رفع صورة الخلفية! اضغط حفظ التعديلات لتطبيقها.');
                      } else {
                        notify(data.error || 'فشل رفع الصورة', 'error');
                      }
                    } catch {
                      notify('حدث خطأ أثناء رفع صورة الخلفية', 'error');
                    } finally {
                      setUploadingBg(false);
                      e.target.value = '';
                    }
                  }}
                />
              </label>
            </div>
          </div>
        </div>

        {/* 4. Description (الوصف التوضيحي) */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs sm:text-sm font-bold text-[var(--admin-text)] flex items-center gap-2">
              <AlignLeft className="w-4 h-4 text-emerald-500" />
              <span>4. الوصف والفقرة التوضيحية (Description)</span>
            </label>
            <div className="flex items-center gap-2 text-[11px] font-bold text-[var(--admin-text-muted)]">
              <span>الحجم:</span>
              <input
                type="range"
                min={60}
                max={160}
                step={5}
                value={phrases.descFontScale ?? 100}
                onChange={(e) => setPhrases((p) => ({ ...p, descFontScale: Number(e.target.value) }))}
                className="w-24 accent-emerald-500 cursor-pointer"
              />
              <span className="font-mono text-emerald-500 w-9 text-left">{phrases.descFontScale ?? 100}%</span>
            </div>
          </div>
          <textarea
            rows={2}
            value={phrases.description || ''}
            onChange={(e) => setPhrases(p => ({ ...p, description: e.target.value }))}
            placeholder="مثال: كتب، قوالب جاهزة، واشتراكات مدفوعة مع تسليم فوري وتلقائي مباشرة بعد الدفع."
            className={`${inputCls} resize-none leading-relaxed`}
          />
        </div>

        {/* 5 & 6. Features (شارات الميزات) */}
        <div className="space-y-2">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs sm:text-sm font-bold text-[var(--admin-text)] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                <span>5. شارة الميزة الأولى (مع أيقونة الدرع)</span>
              </label>
              <input
                type="text"
                value={phrases.feature1 || ''}
                onChange={(e) => setPhrases(p => ({ ...p, feature1: e.target.value }))}
                placeholder="مثال: بوابات دفع رسمية جزائرية"
                className={inputCls}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs sm:text-sm font-bold text-[var(--admin-text)] flex items-center gap-2">
                <Headphones className="w-4 h-4 text-indigo-400" />
                <span>6. شارة الميزة الثانية (مع أيقونة الدعم)</span>
              </label>
              <input
                type="text"
                value={phrases.feature2 || ''}
                onChange={(e) => setPhrases(p => ({ ...p, feature2: e.target.value }))}
                placeholder="مثال: دعم فني متواصل 24/7"
                className={inputCls}
              />
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 text-[11px] font-bold text-[var(--admin-text-muted)]">
            <span>حجم خط المميزات:</span>
            <input
              type="range"
              min={60}
              max={160}
              step={5}
              value={phrases.featuresFontScale ?? 100}
              onChange={(e) => setPhrases((p) => ({ ...p, featuresFontScale: Number(e.target.value) }))}
              className="w-28 accent-emerald-500 cursor-pointer"
            />
            <span className="font-mono text-emerald-500 w-9 text-left">{phrases.featuresFontScale ?? 100}%</span>
          </div>
        </div>

        {/* 7. RedotPay Promo Banner Button Controls */}
        <div className="p-4 rounded-2xl bg-[var(--admin-bg)] border border-emerald-500/25 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--admin-border)] pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
                <CreditCard className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-[var(--admin-text)]">
                  7. زر وأيقونة كود خصم RedotPay (يظهر في الأعلى تحت الدعم الفني)
                </h3>
                <p className="text-[11px] text-[var(--admin-text-muted)]">
                  تحكّم بإظهار أو إخفاء الزر وتعديل الأيقونة والنص والرابط من هنا مباشرة
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setPhrases(p => ({ ...p, promoBannerEnabled: !(p.promoBannerEnabled !== false) }))}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer shrink-0 ${
                phrases.promoBannerEnabled !== false
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/40'
                  : 'bg-[var(--admin-card)] text-[var(--admin-text-muted)] border-[var(--admin-border)]'
              }`}
            >
              {phrases.promoBannerEnabled !== false ? '✅ الزر مفعّل وظاهر' : '⏸️ الزر مخفي حالياً'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
            <div className="sm:col-span-3 space-y-1.5">
              <label className="text-xs font-bold text-[var(--admin-text)] block">
                الأيقونة / الإيموجي:
              </label>
              <input
                type="text"
                maxLength={6}
                value={phrases.promoBannerIcon ?? '💳'}
                onChange={(e) => setPhrases(p => ({ ...p, promoBannerIcon: e.target.value }))}
                placeholder="💳"
                className={`${inputCls} text-center text-lg font-bold`}
              />
            </div>

            <div className="sm:col-span-5 space-y-1.5">
              <label className="text-xs font-bold text-[var(--admin-text)] block">
                نص الزر الظاهر للزوار:
              </label>
              <input
                type="text"
                value={phrases.promoBannerText || ''}
                onChange={(e) => setPhrases(p => ({ ...p, promoBannerText: e.target.value }))}
                placeholder="كود خصم RedotPay (خصم 2$ - 20$ + هدية 5$)"
                className={inputCls}
              />
            </div>

            <div className="sm:col-span-4 space-y-1.5">
              <label className="text-xs font-bold text-[var(--admin-text)] flex items-center gap-1">
                <Link2 className="w-3.5 h-3.5 text-emerald-500" />
                <span>رابط الانتقال:</span>
              </label>
              <input
                type="text"
                dir="ltr"
                value={phrases.promoBannerHref || ''}
                onChange={(e) => setPhrases(p => ({ ...p, promoBannerHref: e.target.value }))}
                placeholder="/redotpay-promo-code"
                className={`${inputCls} font-mono text-xs`}
              />
            </div>
          </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-[var(--admin-text-muted)] font-medium pl-1">أيقونات سريعة:</span>
              {PROMO_QUICK_EMOJIS.map(emoji => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setPhrases(p => ({ ...p, promoBannerIcon: emoji }))}
                  className={`w-7 h-7 flex items-center justify-center rounded-lg text-sm border transition-all cursor-pointer ${
                    phrases.promoBannerIcon === emoji
                      ? 'bg-emerald-500/20 border-emerald-500/50 scale-110 shadow-xs'
                      : 'bg-[var(--admin-card)] border-[var(--admin-border)] hover:bg-[var(--admin-hover)]'
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>

            {/* Promo Pill Style Selector */}
            <div className="pt-2 border-t border-emerald-500/20 space-y-2">
              <label className="text-xs font-bold text-[var(--admin-text)] block">
                شكل وإطار زر RedotPay:
              </label>
              <div className="flex flex-wrap gap-2">
                {[
                  { key: 'dark' as const, label: 'داكن بحدود مضيئة', cls: 'bg-slate-950/85 border-emerald-400/70 text-white' },
                  { key: 'gradient' as const, label: 'تدرج زمردي متوهج', cls: 'bg-gradient-to-r from-emerald-400 to-teal-300 border-white/60 text-slate-950' },
                  { key: 'gold' as const, label: 'ذهبي فاخر', cls: 'bg-gradient-to-r from-amber-300 to-yellow-400 border-amber-200 text-slate-950' },
                  { key: 'white' as const, label: 'أبيض ناصع', cls: 'bg-white border-white text-slate-900' },
                  { key: 'glass' as const, label: 'زجاجي شفاف', cls: 'bg-black/40 border-white/50 text-white' },
                ].map((st) => {
                  const active = (phrases.promoStyle || 'dark') === st.key;
                  return (
                    <button
                      key={st.key}
                      type="button"
                      onClick={() => setPhrases((p) => ({ ...p, promoStyle: st.key }))}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${st.cls} ${
                        active ? 'ring-2 ring-emerald-500 ring-offset-2 ring-offset-[var(--admin-bg)] scale-105' : 'opacity-75 hover:opacity-100'
                      }`}
                    >
                      {st.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Promo Font & Frame Scale Sliders */}
            <div className="pt-2 border-t border-emerald-500/20 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-[var(--admin-text)]">
                  <span>حجم خط RedotPay:</span>
                  <span className="font-mono text-emerald-500">{phrases.promoFontScale ?? 100}%</span>
                </div>
                <input
                  type="range"
                  min={70}
                  max={150}
                  step={5}
                  value={phrases.promoFontScale ?? 100}
                  onChange={(e) => setPhrases((p) => ({ ...p, promoFontScale: Number(e.target.value) }))}
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-[var(--admin-text)]">
                  <span>حجم الإطار (الحشوة):</span>
                  <span className="font-mono text-emerald-500">{phrases.promoPadScale ?? 100}%</span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={160}
                  step={5}
                  value={phrases.promoPadScale ?? 100}
                  onChange={(e) => setPhrases((p) => ({ ...p, promoPadScale: Number(e.target.value) }))}
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </div>
            </div>
        </div>

        {/* Hero Background Gradient Picker */}
        <div className="p-4 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-bg)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-[var(--admin-text)]">خلفية البانر (التدرج اللوني):</div>
              <p className="text-[11px] text-[var(--admin-text-muted)]">تحكم بألوان التدرج الثلاثة لخلفية البانر أو اختر تدرجاً جاهزاً.</p>
            </div>
            <button
              type="button"
              onClick={() => setPhrases((p) => ({ ...p, heroBgStart: '#10C97F', heroBgMid: '#0B9CA8', heroBgEnd: '#075E73' }))}
              className="px-2.5 py-1 rounded-lg text-[11px] font-bold border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 cursor-pointer"
            >
              استعادة الخلفية الافتراضية
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-xs font-bold text-[var(--admin-text)]">
              <input
                type="color"
                value={phrases.heroBgStart || '#10C97F'}
                onChange={(e) => setPhrases((p) => ({ ...p, heroBgStart: e.target.value }))}
                className="w-8 h-8 rounded-lg border border-[var(--admin-border)] cursor-pointer bg-transparent"
              />
              <span>البداية</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-bold text-[var(--admin-text)]">
              <input
                type="color"
                value={phrases.heroBgMid || '#0B9CA8'}
                onChange={(e) => setPhrases((p) => ({ ...p, heroBgMid: e.target.value }))}
                className="w-8 h-8 rounded-lg border border-[var(--admin-border)] cursor-pointer bg-transparent"
              />
              <span>الوسط</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-bold text-[var(--admin-text)]">
              <input
                type="color"
                value={phrases.heroBgEnd || '#075E73'}
                onChange={(e) => setPhrases((p) => ({ ...p, heroBgEnd: e.target.value }))}
                className="w-8 h-8 rounded-lg border border-[var(--admin-border)] cursor-pointer bg-transparent"
              />
              <span>النهاية</span>
            </label>
            <div className="flex items-center gap-1.5 mr-auto">
              {[
                { name: 'الزمردي الحالي', s: '#10C97F', m: '#0B9CA8', e: '#075E73' },
                { name: 'بنفسجي عصري', s: '#7C3AED', m: '#5B21B6', e: '#312E81' },
                { name: 'أزرق ليلي', s: '#0EA5E9', m: '#0369A1', e: '#0F172A' },
                { name: 'زمردي داكن', s: '#059669', m: '#065F46', e: '#022C22' },
              ].map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  title={preset.name}
                  onClick={() => setPhrases((p) => ({ ...p, heroBgStart: preset.s, heroBgMid: preset.m, heroBgEnd: preset.e }))}
                  style={{ background: `linear-gradient(135deg, ${preset.s}, ${preset.m}, ${preset.e})` }}
                  className="w-7 h-7 rounded-full border border-white/40 shadow-xs cursor-pointer hover:scale-110 transition-transform"
                />
              ))}
            </div>
          </div>

          {/* Custom Background Image Upload */}
          <div className="pt-3 border-t border-[var(--admin-border)] flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs font-bold text-[var(--admin-text)]">أو رفع صورة خلفية مخصصة من جهازك:</div>
              <p className="text-[11px] text-[var(--admin-text-muted)]">تُعرض بجودتها الكاملة مكان التدرج اللوني، ويمكنك إزالتها في أي وقت.</p>
            </div>
            <div className="flex items-center gap-2.5">
              {phrases.heroBgImageUrl && (
                <div className="flex items-center gap-2">
                  <img
                    src={phrases.heroBgImageUrl}
                    alt="خلفية البانر"
                    className="w-16 h-9 rounded-lg object-cover border border-[var(--admin-border)]"
                  />
                  <button
                    type="button"
                    onClick={() => setPhrases((p) => ({ ...p, heroBgImageUrl: '' }))}
                    className="p-2 rounded-lg border border-red-500/30 bg-red-500/10 text-red-500 hover:bg-red-500/20 cursor-pointer"
                    title="إزالة صورة الخلفية"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer transition-colors shadow-xs">
                {uploadingBg ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                <span>{uploadingBg ? 'جاري الرفع...' : 'رفع صورة خلفية'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploadingBg}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setUploadingBg(true);
                    try {
                      const fd = new FormData();
                      fd.append('image', file);
                      const res = await fetch('/api/admin/upload-image', { method: 'POST', body: fd });
                      const data = await res.json();
                      if (data.success && data.url) {
                        setPhrases((p) => ({ ...p, heroBgImageUrl: data.url }));
                        notify('تم رفع صورة الخلفية! اضغط حفظ التعديلات لتطبيقها.');
                      } else {
                        notify(data.error || 'فشل رفع الصورة', 'error');
                      }
                    } catch {
                      notify('حدث خطأ أثناء رفع صورة الخلفية', 'error');
                    } finally {
                      setUploadingBg(false);
                      e.target.value = '';
                    }
                  }}
                />
              </label>
            </div>
          </div>
        </div>

        {/* Text Colors Picker */}
        <div className="p-4 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-bg)] grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-xs font-bold text-[var(--admin-text)] block">لون العنوان الرئيسي:</label>
            <div className="flex items-center gap-2 flex-wrap">
              <input
                type="color"
                value={phrases.titleColor || '#FFFFFF'}
                onChange={(e) => setPhrases((p) => ({ ...p, titleColor: e.target.value }))}
                className="w-9 h-9 rounded-lg border border-[var(--admin-border)] cursor-pointer bg-transparent"
              />
              {['#FFFFFF', '#FDE047', '#A7F3D0', '#BAE6FD', '#0F172A'].map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => setPhrases((p) => ({ ...p, titleColor: col }))}
                  style={{ backgroundColor: col }}
                  className={`w-7 h-7 rounded-full border cursor-pointer transition-transform ${
                    (phrases.titleColor || '#FFFFFF').toUpperCase() === col ? 'ring-2 ring-emerald-500 scale-110' : 'border-slate-400/50'
                  }`}
                  title={col}
                />
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-[var(--admin-text)] block">لون الوصف الفرعي:</label>
            <div className="flex items-center gap-2 flex-wrap">
              <input
                type="color"
                value={phrases.descColor || '#F8FAFC'}
                onChange={(e) => setPhrases((p) => ({ ...p, descColor: e.target.value }))}
                className="w-9 h-9 rounded-lg border border-[var(--admin-border)] cursor-pointer bg-transparent"
              />
              {['#F8FAFC', '#E2E8F0', '#FDE68A', '#A7F3D0', '#1E293B'].map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => setPhrases((p) => ({ ...p, descColor: col }))}
                  style={{ backgroundColor: col }}
                  className={`w-7 h-7 rounded-full border cursor-pointer transition-transform ${
                    (phrases.descColor || '#F8FAFC').toUpperCase() === col ? 'ring-2 ring-emerald-500 scale-110' : 'border-slate-400/50'
                  }`}
                  title={col}
                />
              ))}
            </div>
          </div>

          {/* Custom Background Image Upload */}
          <div className="pt-3 border-t border-[var(--admin-border)] flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs font-bold text-[var(--admin-text)]">أو رفع صورة خلفية مخصصة من جهازك:</div>
              <p className="text-[11px] text-[var(--admin-text-muted)]">تُعرض بجودتها الكاملة مكان التدرج اللوني، ويمكنك إزالتها في أي وقت.</p>
            </div>
            <div className="flex items-center gap-2.5">
              {phrases.heroBgImageUrl && (
                <div className="flex items-center gap-2">
                  <img
                    src={phrases.heroBgImageUrl}
                    alt="خلفية البانر"
                    className="w-16 h-9 rounded-lg object-cover border border-[var(--admin-border)]"
                  />
                  <button
                    type="button"
                    onClick={() => setPhrases((p) => ({ ...p, heroBgImageUrl: '' }))}
                    className="p-2 rounded-lg border border-red-500/30 bg-red-500/10 text-red-500 hover:bg-red-500/20 cursor-pointer"
                    title="إزالة صورة الخلفية"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer transition-colors shadow-xs">
                {uploadingBg ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                <span>{uploadingBg ? 'جاري الرفع...' : 'رفع صورة خلفية'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploadingBg}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setUploadingBg(true);
                    try {
                      const fd = new FormData();
                      fd.append('image', file);
                      const res = await fetch('/api/admin/upload-image', { method: 'POST', body: fd });
                      const data = await res.json();
                      if (data.success && data.url) {
                        setPhrases((p) => ({ ...p, heroBgImageUrl: data.url }));
                        notify('تم رفع صورة الخلفية! اضغط حفظ التعديلات لتطبيقها.');
                      } else {
                        notify(data.error || 'فشل رفع الصورة', 'error');
                      }
                    } catch {
                      notify('حدث خطأ أثناء رفع صورة الخلفية', 'error');
                    } finally {
                      setUploadingBg(false);
                      e.target.value = '';
                    }
                  }}
                />
              </label>
            </div>
          </div>
        </div>
      </form>

      {/* ── Live Preview Card ── */}
      <div className="space-y-2 pt-2 border-t border-[var(--admin-border)]">
        <div className="flex items-center justify-between text-xs font-bold text-[var(--admin-text-muted)]">
          <span className="flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5 text-emerald-500" />
            <span>معاينة حية فورية كما ستظهر للزوار في واجهة المتجر:</span>
          </span>
          <span className="text-[10px] bg-black/10 dark:bg-white/10 px-2 py-0.5 rounded font-mono">LIVE PREVIEW</span>
        </div>

        {(() => {
          const previewPromoClasses: Record<string, string> = {
            dark: 'bg-slate-950/80 border border-emerald-400/70 text-white shadow-[0_4px_16px_rgba(0,0,0,0.3)]',
            gradient: 'bg-gradient-to-r from-emerald-400 to-teal-300 border border-white/60 text-slate-950 shadow-[0_4px_18px_rgba(16,185,129,0.4)]',
            gold: 'bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 border border-amber-200 text-slate-950 shadow-[0_4px_18px_rgba(245,158,11,0.35)]',
            white: 'bg-white border border-white text-slate-900 shadow-lg',
            glass: 'bg-black/35 border border-white/45 text-white backdrop-blur-md shadow-sm',
          };
          const previewPromoCls = previewPromoClasses[phrases.promoStyle || 'dark'] || previewPromoClasses.dark;
          const previewPromoText = (phrases.promoBannerText || '').trim();
          const scaleFactor = (typeof activeBanner?.scale === 'number' ? activeBanner.scale : 100) / 100;

          return (
            <div
              className="relative overflow-hidden rounded-[20px] flex items-center gap-3 min-h-[120px] sm:min-h-[155px] shadow-lg"
              style={{
                padding: 'clamp(12px, 2vw, 22px) clamp(14px, 3vw, 28px)',
                background: phrases.heroBgImageUrl
                  ? `url("${phrases.heroBgImageUrl}") center / cover no-repeat, linear-gradient(135deg, ${phrases.heroBgStart || '#10C97F'} 0%, ${phrases.heroBgMid || '#0B9CA8'} 55%, ${phrases.heroBgEnd || '#075E73'} 100%)`
                  : `linear-gradient(135deg, ${phrases.heroBgStart || '#10C97F'} 0%, ${phrases.heroBgMid || '#0B9CA8'} 55%, ${phrases.heroBgEnd || '#075E73'} 100%)`,
              }}
            >
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none"
                style={{
                  background: 'linear-gradient(90deg, rgba(0,0,0,0.06) 0%, rgba(0,0,0,0.22) 100%)',
                }}
              />

              {/* Text Column (Right in RTL) */}
              <div className="relative z-10 flex-1 min-w-0 space-y-1.5 sm:space-y-2.5 text-start">
                {phrases.badge && (
                  <div
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/25 font-semibold text-white bg-black/25 backdrop-blur-sm max-w-full truncate"
                    style={{ fontSize: `calc(clamp(8.5px, 1.2vw, 12px) * ${(phrases.badgeFontScale ?? 100) / 100})` }}
                  >
                    <span className="truncate">{phrases.badge}</span>
                  </div>
                )}

                {(phrases.titleLine1 || phrases.titleLine2) && (
                  <h3
                    className="font-black tracking-tight"
                    style={{
                      color: phrases.titleColor || '#FFFFFF',
                      fontSize: `calc(clamp(14px, 2.6vw, 28px) * ${(phrases.titleFontScale ?? 100) / 100})`,
                      lineHeight: 1.3,
                      textShadow: '0 2px 8px rgba(0, 0, 0, 0.25)',
                    }}
                  >
                    {phrases.titleLine1 && <span className="block">{phrases.titleLine1}</span>}
                    {phrases.titleLine2 && <span className="block">{phrases.titleLine2}</span>}
                  </h3>
                )}

                {phrases.description && (
                  <p
                    className="font-medium max-w-xl leading-snug"
                    style={{
                      color: phrases.descColor || '#F8FAFC',
                      fontSize: `calc(clamp(11px, 1.5vw, 14px) * ${(phrases.descFontScale ?? 100) / 100})`,
                      textShadow: '0 1px 4px rgba(0, 0, 0, 0.22)',
                    }}
                  >
                    {phrases.description}
                  </p>
                )}

                {(phrases.feature1 || phrases.feature2) && (
                  <div
                    className="flex flex-wrap items-center gap-x-4 gap-y-1 font-bold text-white"
                    style={{ fontSize: `calc(clamp(10px, 1.2vw, 13px) * ${(phrases.featuresFontScale ?? 100) / 100})` }}
                  >
                    {phrases.feature1 && (
                      <div className="inline-flex items-center gap-1.5 max-w-full truncate">
                        <ShieldCheck className="w-4 h-4 text-emerald-200 shrink-0" />
                        <span className="truncate">{phrases.feature1}</span>
                      </div>
                    )}
                    {phrases.feature2 && (
                      <div className="inline-flex items-center gap-1.5 max-w-full truncate">
                        <Headphones className="w-4 h-4 text-cyan-200 shrink-0" />
                        <span className="truncate">{phrases.feature2}</span>
                      </div>
                    )}
                  </div>
                )}

                {phrases.promoBannerEnabled !== false && previewPromoText && (
                  <div className="pt-1">
                    <span
                      className={`inline-flex items-center gap-1.5 sm:gap-2 max-w-full rounded-full font-bold leading-tight ${previewPromoCls}`}
                      style={{
                        fontSize: `calc(clamp(9.5px, 1.4vw, 13px) * ${(phrases.promoFontScale ?? 100) / 100})`,
                        paddingBlock: `calc(clamp(4px, 0.7vw, 6px) * ${(phrases.promoPadScale ?? 100) / 100})`,
                        paddingInline: `calc(clamp(10px, 1.8vw, 16px) * ${(phrases.promoPadScale ?? 100) / 100})`,
                      }}
                    >
                      {phrases.promoBannerIcon ? <span className="shrink-0">{phrases.promoBannerIcon}</span> : null}
                      <span>{previewPromoText}</span>
                    </span>
                  </div>
                )}
              </div>

              {/* Artwork Column (Left in RTL) */}
              {activeBanner?.imageUrl && (
                <div
                  className="relative z-10 shrink-0 flex items-center justify-center"
                  style={{ width: `calc(clamp(90px, 28%, 260px) * ${scaleFactor})` }}
                >
                  <img
                    src={activeBanner.imageUrl}
                    alt="Store Artwork Preview"
                    className="w-full h-auto object-contain block rounded-xl"
                    style={{ maxHeight: `calc(clamp(85px, 14vw, 145px) * ${scaleFactor})` }}
                  />
                </div>
              )}
            </div>
          );
        })()}
      </div>

    </div>
  );
}

