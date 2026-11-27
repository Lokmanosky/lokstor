'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  CreditCard,
  Check,
  Copy,
  Gift,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  ExternalLink,
  HelpCircle,
  ShoppingBag,
  Zap,
  Globe,
  Share2,
} from 'lucide-react';

export default function RedotpayPromoClient() {
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const copyToClipboard = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 3000);
  };

  const schemaData = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: 'ما هو كود برومو بطاقة ريدوت باي الافتراضية؟',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'استخدم كود برومو بطاقة ريدوت باي الافتراضية LOKTECH لخصم 2 دولار وتخفيض سعر البطاقة من 10$ إلى 8$ مباشرة.',
        },
      },
      {
        '@type': 'Question',
        name: 'ما هو كود خصم بطاقة ريدوت باي البلاستيكية؟',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'استخدم كود LOKSTOR لخصم 20 دولار فوراً من سعر البطاقة البلاستيكية التي تصل إلى باب منزلك في الجزائر.',
        },
      },
      {
        '@type': 'Question',
        name: 'كيف أستخدم كود الخصم في تطبيق RedotPay؟',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'عند اختيار البطاقة في تطبيق RedotPay وقبل الدفع، اضغط على خانة Promo Code أو Coupon وأدخل LOKTECH أو LOKSTOR ثم اضغط Apply وسيتم تطبيق التخفيض فوراً.',
        },
      },
    ],
  };

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] py-10 px-4 sm:px-6 lg:px-8">
      {/* Schema.org Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaData) }}
      />

      <div className="max-w-4xl mx-auto space-y-12">
        {/* Breadcrumb & Navigation */}
        <div className="flex items-center gap-2 text-xs text-[var(--admin-text-muted)] font-medium">
          <Link href="/" className="hover:text-emerald-500 transition-colors flex items-center gap-1">
            <span>الرئيسية</span>
          </Link>
          <span>/</span>
          <span className="text-emerald-500 font-bold">كود برومو بطاقة ريدوت باي</span>
        </div>

        {/* Hero Header */}
        <div className="text-center space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs sm:text-sm font-bold shadow-xs">
            <Sparkles className="w-4 h-4" />
            <span>أحدث أكواد خصم وتخفيض حصرية لسنة 2026</span>
          </div>

          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight">
            كود برومو بطاقة ريدوت باي <span className="text-emerald-500">RedotPay</span>
          </h1>

          <p className="text-sm sm:text-base text-[var(--admin-text-muted)] max-w-2xl mx-auto leading-relaxed">
            استخدم كود برومو بطاقة ريدوت باي الافتراضية <strong className="text-emerald-500 font-black">LOKTECH</strong> لخصم 2 دولار وتخفيض السعر من 10$ إلى 8$، وكود <strong className="text-purple-500 font-black">LOKSTOR</strong> لخصم 20 دولار من البطاقة البلاستيكية.
          </p>
        </div>

        {/* Promo Codes Showcase Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Virtual Card Card */}
          <div className="relative overflow-hidden rounded-3xl border-2 border-emerald-500/40 bg-gradient-to-b from-emerald-500/10 via-[var(--admin-card)] to-[var(--admin-card)] p-6 sm:p-8 space-y-6 shadow-lg">
            <div className="flex items-center justify-between">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500 text-white shadow-xs">
                البطاقة الافتراضية (Virtual)
              </span>
              <span className="text-2xl font-black text-emerald-500">خصم 2$</span>
            </div>

            <div className="space-y-2">
              <h2 className="text-xl font-bold">تخفيض السعر من 10$ إلى 8$</h2>
              <p className="text-xs text-[var(--admin-text-muted)] leading-relaxed">
                صالحة للشراء الفوري من علي إكسبرس (AliExpress)، إعلانات الفيسبوك وتيك توك، وتفعيل الباي بال (PayPal).
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[var(--background)] border border-[var(--admin-border)] space-y-2">
              <span className="text-[11px] font-bold text-[var(--admin-text-muted)] block text-right">
                انسخ الكود وأدخله عند طلب البطاقة:
              </span>
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-2xl font-black tracking-widest text-emerald-500 select-all">
                  LOKTECH
                </span>
                <button
                  type="button"
                  onClick={() => copyToClipboard('LOKTECH')}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-xs ${
                    copiedCode === 'LOKTECH'
                      ? 'bg-emerald-600 text-white scale-105'
                      : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500 hover:text-white'
                  }`}
                >
                  {copiedCode === 'LOKTECH' ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>تم النسخ!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>نسخ الكود</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <ul className="space-y-2 text-xs text-[var(--admin-text-muted)]">
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>تخفيض فوري بنسبة 20%</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>تسليم وتفعيل فوري خلال ثوانٍ</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>كود شغال ومضمون 100%</span>
              </li>
            </ul>
          </div>

          {/* Physical Plastic Card Card */}
          <div className="relative overflow-hidden rounded-3xl border-2 border-purple-500/40 bg-gradient-to-b from-purple-500/10 via-[var(--admin-card)] to-[var(--admin-card)] p-6 sm:p-8 space-y-6 shadow-lg">
            <div className="flex items-center justify-between">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-purple-600 text-white shadow-xs">
                البطاقة البلاستيكية (Physical)
              </span>
              <span className="text-2xl font-black text-purple-500">خصم 20$</span>
            </div>

            <div className="space-y-2">
              <h2 className="text-xl font-bold">تخفيض ضخم بمقدار 20 دولار</h2>
              <p className="text-xs text-[var(--admin-text-muted)] leading-relaxed">
                بطاقة مصرفية حقيقية للشراء من نقاط البيع والسحب من الصرافات الآلية وتصل حتى باب منزلك في الجزائر.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[var(--background)] border border-[var(--admin-border)] space-y-2">
              <span className="text-[11px] font-bold text-[var(--admin-text-muted)] block text-right">
                انسخ الكود وأدخله عند طلب البطاقة البلاستيكية:
              </span>
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-2xl font-black tracking-widest text-purple-500 select-all">
                  LOKSTOR
                </span>
                <button
                  type="button"
                  onClick={() => copyToClipboard('LOKSTOR')}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-xs ${
                    copiedCode === 'LOKSTOR'
                      ? 'bg-purple-600 text-white scale-105'
                      : 'bg-purple-500/15 text-purple-600 dark:text-purple-400 hover:bg-purple-500 hover:text-white'
                  }`}
                >
                  {copiedCode === 'LOKSTOR' ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>تم النسخ!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>نسخ الكود</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <ul className="space-y-2 text-xs text-[var(--admin-text-muted)]">
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-purple-500 shrink-0" />
                <span>تخفيض هائل بقيمة 20$</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-purple-500 shrink-0" />
                <span>شحن وتوصيل للجزائر وجميع الدول</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-purple-500 shrink-0" />
                <span>بطاقة فيزا دولية مقبولة عالمياً</span>
              </li>
            </ul>
          </div>
        </div>

        {/* How to use Promo Code Guide */}
        <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-3xl p-6 sm:p-8 space-y-6 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center font-bold">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold">طريقة استخدام كود برومو ريدوت باي في التطبيق</h3>
              <p className="text-xs text-[var(--admin-text-muted)]">خطوات بسيطة جداً لا تتجاوز دقيقة واحدة</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-[var(--background)] border border-[var(--admin-border)] space-y-2">
              <span className="w-7 h-7 rounded-full bg-emerald-500 text-white font-bold flex items-center justify-center text-xs">
                1
              </span>
              <h4 className="font-bold text-sm">افتح تطبيق RedotPay</h4>
              <p className="text-xs text-[var(--admin-text-muted)] leading-relaxed">
                حمّل التطبيق وسجّل حسابك ووثقه، ثم اضغط على زر طلب البطاقة (Card).
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[var(--background)] border border-[var(--admin-border)] space-y-2">
              <span className="w-7 h-7 rounded-full bg-emerald-500 text-white font-bold flex items-center justify-center text-xs">
                2
              </span>
              <h4 className="font-bold text-sm">أدخل كود البرومو</h4>
              <p className="text-xs text-[var(--admin-text-muted)] leading-relaxed">
                في خانة Promo Code أدخل الكود <strong className="text-emerald-500 font-mono">LOKTECH</strong> للبطاقة الافتراضية أو <strong className="text-purple-500 font-mono">LOKSTOR</strong> للبلاستيكية.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[var(--background)] border border-[var(--admin-border)] space-y-2">
              <span className="w-7 h-7 rounded-full bg-emerald-500 text-white font-bold flex items-center justify-center text-xs">
                3
              </span>
              <h4 className="font-bold text-sm">اضغط تطبيق ومبروك الخصم</h4>
              <p className="text-xs text-[var(--admin-text-muted)] leading-relaxed">
                اضغط Apply وسيتم خفض السعر مباشرة من 10$ إلى 8$ أو خصم 20$ على البلاستيكية.
              </p>
            </div>
          </div>
        </div>

        {/* Features of RedotPay in Algeria */}
        <div className="space-y-6">
          <div className="text-center space-y-1">
            <h3 className="text-xl font-bold">لماذا بطاقة ريدوت باي هي الأفضل في الجزائر؟</h3>
            <p className="text-xs text-[var(--admin-text-muted)]">حل مثالي ومريح لجميع مدفوعاتك الدولية</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-[var(--admin-card)] border border-[var(--admin-border)] space-y-2">
              <Globe className="w-5 h-5 text-emerald-500" />
              <h4 className="font-bold text-sm">شراء من AliExpress</h4>
              <p className="text-xs text-[var(--admin-text-muted)]">مقبولة 100% بدون أي حظر أو رفض للطلبات.</p>
            </div>

            <div className="p-4 rounded-2xl bg-[var(--admin-card)] border border-[var(--admin-border)] space-y-2">
              <Zap className="w-5 h-5 text-amber-500" />
              <h4 className="font-bold text-sm">تمويل الإعلانات الممولة</h4>
              <p className="text-xs text-[var(--admin-text-muted)]">تدعم فيسبوك، إنستغرام، تيك توك وغوغل آدس.</p>
            </div>

            <div className="p-4 rounded-2xl bg-[var(--admin-card)] border border-[var(--admin-border)] space-y-2">
              <ShieldCheck className="w-5 h-5 text-sky-500" />
              <h4 className="font-bold text-sm">تفعيل الباي بال PayPal</h4>
              <p className="text-xs text-[var(--admin-text-muted)]">ترتبط بالباي بال الجزائري وتسحب وترسل بأمان.</p>
            </div>

            <div className="p-4 rounded-2xl bg-[var(--admin-card)] border border-[var(--admin-border)] space-y-2">
              <Gift className="w-5 h-5 text-purple-500" />
              <h4 className="font-bold text-sm">شحن الألعاب والاشتراكات</h4>
              <p className="text-xs text-[var(--admin-text-muted)]">Netflix، Spotify، ببجي، فري فاير و PlayStation.</p>
            </div>
          </div>
        </div>

        {/* Need Help CTA */}
        <div className="rounded-3xl bg-gradient-to-r from-emerald-600 to-teal-700 p-8 text-white text-center space-y-4 shadow-xl">
          <h3 className="text-xl sm:text-2xl font-black">تحتاج مساعدة في فتح أو شحن بطاقتك؟</h3>
          <p className="text-xs sm:text-sm text-emerald-100 max-w-xl mx-auto leading-relaxed">
            فريق متجر Loktech جاهز لمساعدتك في فتح البطاقة، شحن رصيد USDT، أو دفع الاشتراكات بالدينار الجزائري وبطاقة الذهبية / CIB.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl font-bold bg-white text-emerald-800 hover:bg-emerald-50 text-xs sm:text-sm shadow-md transition-all active:scale-95"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>تصفح خدمات ومنتجات المتجر</span>
            </Link>
            <a
              href="https://t.me/lokmanosky"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl font-bold bg-emerald-800/60 hover:bg-emerald-800 text-white border border-white/20 text-xs sm:text-sm transition-all active:scale-95"
            >
              <span>راسلنا على تلغرام</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
