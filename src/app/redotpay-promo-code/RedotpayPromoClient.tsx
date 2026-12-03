'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslation } from '@/lib/i18n-context';
import {
  Check,
  Copy,
  Gift,
  ShieldCheck,
  Sparkles,
  ExternalLink,
  HelpCircle,
  ShoppingBag,
  Zap,
  Globe,
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Images,
  Maximize2,
  X,
  Share2,
} from 'lucide-react';

const REFERRAL_URL = 'https://url.hk/i/ar/7spve';

const REGISTRATION_GUIDE_IMAGES = [
  '/RED/0.jpg',
  '/RED/1.5.jpg',
  '/RED/2.5.jpg',
  '/RED/3.5.jpg',
  '/RED/3.9.jpg',
  '/RED/4.jpg',
  '/RED/5.jpg',
  '/RED/6.jpg',
  '/RED/7.jpg',
  '/RED/8.jpg',
  '/RED/8.5.png',
  '/RED/9.jpg',
  '/RED/10.jpg',
  '/RED/11.jpg',
  '/RED/12.png',
  '/RED/13.png',
  '/RED/14.png',
  '/RED/15.png',
  '/RED/16.png',
  '/RED/17.jpg',
  '/RED/23.jpg',
  '/RED/24.jpg',
];

const CONTENT = {
  ar: {
    breadcrumbHome: 'الرئيسية',
    breadcrumbCurrent: 'كود برومو بطاقة ريدوت باي',
    shareBtn: 'مشاركة الصفحة',
    shareCopied: 'تم نسخ الرابط!',
    badge: 'أحدث أكواد خصم وتخفيض حصرية لسنة 2026',
    titlePrefix: 'كود برومو بطاقة ريدوت باي',
    titleBrand: 'RedotPay',
    subtitle1: 'استخدم كود برومو بطاقة ريدوت باي الافتراضية',
    subtitle2: 'لخصم 2 دولار وتخفيض السعر من 10$ إلى 8$، وكود',
    subtitle3: 'لخصم 20 دولار من البطاقة البلاستيكية.',
    bonusBadge: 'هدية ترحيبية مجانية 5$',
    bonusTitle: 'سجّل في RedotPay واحصل على هدية 5 دولار!',
    bonusDesc: 'افتح حسابك الجديد عبر رابط التسجيل الرسمي أدناه لتحصل فوراً على رصيد 5$ هدية، ثم استخدم كود الخصم عند طلب البطاقة.',
    bonusBtn: 'التسجيل والحصول على هدية 5$',
    step1LinkLabel: 'اضغط هنا للتسجيل وأخذ هدية 5$',
    virtualBadge: 'البطاقة الافتراضية (Virtual)',
    virtualDiscount: 'خصم 2$',
    virtualTitle: 'تخفيض السعر من 10$ إلى 8$',
    virtualDesc: 'صالحة للشراء الفوري من علي إكسبرس (AliExpress)، إعلانات الفيسبوك وتيك توك، وتفعيل الباي بال (PayPal).',
    virtualCopyLabel: 'انسخ الكود وأدخله عند طلب البطاقة:',
    copyBtn: 'نسخ الكود',
    copiedBtn: 'تم النسخ!',
    virtualFeatures: [
      'تخفيض فوري بنسبة 20%',
      'تسليم وتفعيل فوري خلال ثوانٍ',
      'كود شغال ومضمون 100%',
    ],
    physicalBadge: 'البطاقة البلاستيكية (Physical)',
    physicalDiscount: 'خصم 20$',
    physicalTitle: 'تخفيض ضخم بمقدار 20 دولار',
    physicalDesc: 'بطاقة مصرفية حقيقية للشراء من نقاط البيع والسحب من الصرافات الآلية وتصل حتى باب منزلك في الجزائر.',
    physicalCopyLabel: 'انسخ الكود وأدخله عند طلب البطاقة البلاستيكية:',
    physicalFeatures: [
      'تخفيض هائل بقيمة 20$',
      'شحن وتوصيل للجزائر وجميع الدول',
      'بطاقة فيزا دولية مقبولة عالمياً',
    ],
    guideTitle: 'طريقة استخدام كود برومو ريدوت باي في التطبيق',
    guideSubtitle: 'خطوات بسيطة جداً لا تتجاوز دقيقة واحدة',
    steps: [
      {
        title: 'افتح تطبيق RedotPay',
        desc: 'حمّل التطبيق وسجّل حسابك ووثقه، ثم اضغط على زر طلب البطاقة (Card).',
      },
      {
        title: 'أدخل كود البرومو',
        descPrefix: 'في خانة Promo Code أدخل الكود',
        descMiddle: 'للبطاقة الافتراضية أو',
        descSuffix: 'للبلاستيكية.',
      },
      {
        title: 'اضغط تطبيق ومبروك الخصم',
        desc: 'اضغط Apply وسيتم خفض السعر مباشرة من 10$ إلى 8$ أو خصم 20$ على البلاستيكية.',
      },
    ],
    whyTitle: 'لماذا بطاقة ريدوت باي هي الأفضل في الجزائر؟',
    whySubtitle: 'حل مثالي ومريح لجميع مدفوعاتك الدولية',
    benefits: [
      { title: 'شراء من AliExpress', desc: 'مقبولة 100% بدون أي حظر أو رفض للطلبات.' },
      { title: 'تمويل الإعلانات الممولة', desc: 'تدعم فيسبوك، إنستغرام، تيك توك وغوغل آدس.' },
      { title: 'تفعيل الباي بال PayPal', desc: 'ترتبط بالباي بال الجزائري وتسحب وترسل بأمان.' },
      { title: 'شحن الألعاب والاشتراكات', desc: 'Netflix، Spotify، ببجي، فري فاير و PlayStation.' },
    ],
    ctaTitle: 'تحتاج مساعدة في فتح أو شحن بطاقتك؟',
    ctaDesc: 'فريق متجر Loktech جاهز لمساعدتك في فتح البطاقة، شحن رصيد USDT، أو دفع الاشتراكات بالدينار الجزائري وبطاقة الذهبية / CIB.',
    ctaStoreBtn: 'تصفح خدمات ومنتجات المتجر',
    ctaTelegramBtn: 'راسلنا على تلغرام',
    visualTitle: 'الشرح المصور لطريقة التسجيل وتفعيل الكود',
    visualSubtitle: 'تصفح الصور بالترتيب خطوة بخطوة لتسجيل حسابك وطلب بطاقة RedotPay بنجاح',
    stepWord: 'خطوة',
    ofWord: 'من',
    prevBtn: 'السابق',
    nextBtn: 'التالي',
    zoomHint: 'اضغط للتكبير',
  },
  en: {
    breadcrumbHome: 'Home',
    breadcrumbCurrent: 'RedotPay Promo Code',
    shareBtn: 'Share Page',
    shareCopied: 'Link Copied!',
    badge: 'Exclusive RedotPay Discount Codes 2026',
    titlePrefix: 'RedotPay Card Promo Code',
    titleBrand: 'RedotPay',
    subtitle1: 'Use the RedotPay virtual card promo code',
    subtitle2: 'for a $2 discount reducing the price from $10 to $8, and code',
    subtitle3: 'for $20 off the physical plastic card.',
    bonusBadge: 'Free $5 Welcome Gift',
    bonusTitle: 'Sign Up to RedotPay & Claim a $5 Bonus!',
    bonusDesc: 'Create your new account via the official registration link below to receive a $5 welcome bonus immediately, then apply the promo code when ordering your card.',
    bonusBtn: 'Sign Up & Get $5 Gift',
    step1LinkLabel: 'Click here to register & claim $5 bonus',
    virtualBadge: 'Virtual Card',
    virtualDiscount: '$2 OFF',
    virtualTitle: 'Reduce Price from $10 to $8',
    virtualDesc: 'Valid for instant shopping on AliExpress, Facebook & TikTok Ads, and verifying PayPal.',
    virtualCopyLabel: 'Copy the code and enter it when ordering your card:',
    copyBtn: 'Copy Code',
    copiedBtn: 'Copied!',
    virtualFeatures: [
      'Instant 20% discount applied immediately',
      'Instant issuance & activation within seconds',
      '100% verified and active promo code',
    ],
    physicalBadge: 'Physical Card',
    physicalDiscount: '$20 OFF',
    physicalTitle: 'Massive $20 Discount',
    physicalDesc: 'A real physical Visa card for POS payments and ATM withdrawals delivered straight to your door.',
    physicalCopyLabel: 'Copy the code and enter it when ordering the physical card:',
    physicalFeatures: [
      'Huge $20 direct discount',
      'Worldwide shipping including Algeria',
      'Global Visa card accepted everywhere',
    ],
    guideTitle: 'How to Use the RedotPay Promo Code in the App',
    guideSubtitle: 'Simple steps that take less than a minute',
    steps: [
      {
        title: 'Open the RedotPay App',
        desc: 'Download the app, register & verify your account, then tap Order Card.',
      },
      {
        title: 'Enter the Promo Code',
        descPrefix: 'In the Promo Code field enter',
        descMiddle: 'for the virtual card or',
        descSuffix: 'for the physical card.',
      },
      {
        title: 'Tap Apply & Enjoy the Discount',
        desc: 'Tap Apply to instantly drop the price from $10 to $8 or get $20 off the physical card.',
      },
    ],
    whyTitle: 'Why is RedotPay the Best Card in Algeria?',
    whySubtitle: 'The ideal solution for all your international online payments',
    benefits: [
      { title: 'Shop on AliExpress', desc: '100% accepted with zero declines or blocks.' },
      { title: 'Sponsor & Ad Campaigns', desc: 'Works seamlessly with Facebook, Instagram, TikTok & Google Ads.' },
      { title: 'Activate PayPal', desc: 'Links easily to PayPal Algeria for smooth transactions.' },
      { title: 'Games & Subscriptions', desc: 'Netflix, Spotify, PUBG, Free Fire, and PlayStation.' },
    ],
    ctaTitle: 'Need help opening or funding your card?',
    ctaDesc: 'The Loktech team is ready to help you activate your card, top up USDT, or pay subscriptions in DZD via Edahabia / CIB.',
    ctaStoreBtn: 'Browse Store Products',
    ctaTelegramBtn: 'Message us on Telegram',
    visualTitle: 'Visual Step-by-Step Registration Guide',
    visualSubtitle: 'Follow these screenshots in order to sign up and activate your RedotPay promo code',
    stepWord: 'Step',
    ofWord: 'of',
    prevBtn: 'Previous',
    nextBtn: 'Next',
    zoomHint: 'Click to zoom',
  },
  fr: {
    breadcrumbHome: 'Accueil',
    breadcrumbCurrent: 'Code Promo RedotPay',
    shareBtn: 'Partager',
    shareCopied: 'Lien copié !',
    badge: 'Codes Promo Exclusifs RedotPay 2026',
    titlePrefix: 'Code Promo Carte',
    titleBrand: 'RedotPay',
    subtitle1: 'Utilisez le code promo carte virtuelle RedotPay',
    subtitle2: 'pour 2 $ de réduction (de 10 $ à 8 $), et le code',
    subtitle3: 'pour 20 $ de remise sur la carte physique.',
    bonusBadge: 'Cadeau de bienvenue de 5 $',
    bonusTitle: 'Inscrivez-vous sur RedotPay et recevez 5 $ offerts !',
    bonusDesc: 'Ouvrez votre nouveau compte via le lien officiel ci-dessous pour recevoir immédiatement 5 $ de bonus, puis utilisez le code promo lors de la commande de la carte.',
    bonusBtn: 'S’inscrire et obtenir 5 $',
    step1LinkLabel: 'Cliquez ici pour vous inscrire et recevoir 5 $',
    virtualBadge: 'Carte Virtuelle',
    virtualDiscount: '-2 $',
    virtualTitle: 'Réduction de 10 $ à 8 $',
    virtualDesc: 'Idéale pour vos achats sur AliExpress, publicités Facebook & TikTok, et vérification PayPal.',
    virtualCopyLabel: 'Copiez le code et saisissez-le lors de la commande :',
    copyBtn: 'Copier le code',
    copiedBtn: 'Copié !',
    virtualFeatures: [
      'Remise immédiate de 20 %',
      'Activation et livraison en quelques secondes',
      'Code promo officiel vérifié à 100 %',
    ],
    physicalBadge: 'Carte Physique',
    physicalDiscount: '-20 $',
    physicalTitle: 'Énorme réduction de 20 $',
    physicalDesc: 'Véritable carte bancaire physique pour terminaux de paiement et retraits ATM livrée chez vous en Algérie.',
    physicalCopyLabel: 'Copiez le code pour commander la carte physique :',
    physicalFeatures: [
      'Remise exceptionnelle de 20 $',
      'Expédition vers l’Algérie et l’international',
      'Carte Visa internationale acceptée partout',
    ],
    guideTitle: 'Comment utiliser le code promo dans l’application RedotPay',
    guideSubtitle: 'Des étapes simples en moins d’une minute',
    steps: [
      {
        title: 'Ouvrez l’application RedotPay',
        desc: 'Téléchargez l’app, créez et vérifiez votre compte, puis appuyez sur Commander une carte.',
      },
      {
        title: 'Saisissez le code promo',
        descPrefix: 'Dans le champ Promo Code entrez',
        descMiddle: 'pour la carte virtuelle ou',
        descSuffix: 'pour la carte physique.',
      },
      {
        title: 'Appuyez sur Apply et profitez',
        desc: 'Appuyez sur Apply pour réduire instantanément le prix de 10 $ à 8 $ ou obtenir -20 $ sur la carte physique.',
      },
    ],
    whyTitle: 'Pourquoi la carte RedotPay est la meilleure en Algérie ?',
    whySubtitle: 'Une solution fiable et pratique pour tous vos paiements en ligne',
    benefits: [
      { title: 'Achats sur AliExpress', desc: 'Acceptée à 100 % sans aucun refus ni blocage.' },
      { title: 'Publicités sponsorisées', desc: 'Compatible avec Facebook, Instagram, TikTok et Google Ads.' },
      { title: 'Activation PayPal', desc: 'S’associe facilement à votre compte PayPal algérien.' },
      { title: 'Jeux & Abonnements', desc: 'Netflix, Spotify, PUBG, Free Fire et PlayStation.' },
    ],
    ctaTitle: 'Besoin d’aide pour ouvrir ou recharger votre carte ?',
    ctaDesc: 'L’équipe Loktech vous accompagne pour l’ouverture de votre carte, la recharge USDT ou vos abonnements en DZD via Edahabia / CIB.',
    ctaStoreBtn: 'Parcourir la boutique',
    ctaTelegramBtn: 'Contacter sur Telegram',
    visualTitle: 'Guide visuel d’inscription étape par étape',
    visualSubtitle: 'Parcourez les captures d’écran dans l’ordre pour créer votre compte et activer le code promo',
    stepWord: 'Étape',
    ofWord: 'sur',
    prevBtn: 'Précédent',
    nextBtn: 'Suivant',
    zoomHint: 'Cliquer pour agrandir',
  },
};

export default function RedotpayPromoClient() {
  const { lang } = useTranslation();
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState<boolean>(false);
  const [activeSlide, setActiveSlide] = useState<number>(0);
  const [zoomOpen, setZoomOpen] = useState<boolean>(false);
  const [touchStart, setTouchStart] = useState<{ x: number; y: number } | null>(null);

  const c = CONTENT[lang] || CONTENT.ar;
  const isRTL = lang === 'ar';
  const BackArrow = isRTL ? ArrowRight : ArrowLeft;

  const goToNextSlide = () => {
    setActiveSlide((prev) => (prev < REGISTRATION_GUIDE_IMAGES.length - 1 ? prev + 1 : 0));
  };

  const goToPrevSlide = () => {
    setActiveSlide((prev) => (prev > 0 ? prev - 1 : REGISTRATION_GUIDE_IMAGES.length - 1));
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    setTouchStart({ x: e.touches[0].clientX, y: e.touches[0].clientY });
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStart || e.changedTouches.length === 0) return;
    const diffX = e.changedTouches[0].clientX - touchStart.x;
    const diffY = e.changedTouches[0].clientY - touchStart.y;
    setTouchStart(null);

    // Only treat as horizontal swipe if horizontal movement is dominant and > 45px
    if (Math.abs(diffX) > 45 && Math.abs(diffX) > Math.abs(diffY)) {
      if (isRTL) {
        if (diffX > 0) goToNextSlide();
        else goToPrevSlide();
      } else {
        if (diffX < 0) goToNextSlide();
        else goToPrevSlide();
      }
    }
  };

  const copyToClipboard = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 3000);
  };

  const handleSharePage = async () => {
    const shareUrl = typeof window !== 'undefined' ? window.location.href : 'https://www.loktech.store/redotpay-promo-code';
    const shareTitle = `${c.titlePrefix} ${c.titleBrand}`;
    const shareText = `${c.subtitle1} LOKTECH ${c.subtitle2} LOKSTOR ${c.subtitle3}`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }

    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(shareUrl);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 3000);
    }
  };

  const schemaData = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: 'كيف أحصل على هدية 5 دولار عند التسجيل في ريدوت باي؟',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'سجّل حسابك الجديد في تطبيق RedotPay عبر رابط الإحالة الرسمي https://url.hk/i/ar/7spve لتحصل على هدية ترحيبية بقيمة 5 دولار.',
        },
      },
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

  const benefitIcons = [
    { icon: Globe, colorClass: 'text-emerald-600 dark:text-emerald-400', bgClass: 'bg-emerald-500/10' },
    { icon: Zap, colorClass: 'text-amber-600 dark:text-amber-400', bgClass: 'bg-amber-500/10' },
    { icon: ShieldCheck, colorClass: 'text-sky-600 dark:text-sky-400', bgClass: 'bg-sky-500/10' },
    { icon: Gift, colorClass: 'text-purple-600 dark:text-purple-400', bgClass: 'bg-purple-500/10' },
  ];

  return (
    <div
      className="min-h-screen bg-[var(--store-bg)] text-[var(--store-text)] py-10 px-4 sm:px-6 lg:px-8 transition-colors duration-200"
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      {/* Schema.org Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaData) }}
      />

      <div className="max-w-4xl mx-auto space-y-12">
        {/* Breadcrumb & Navigation */}
        <div className="flex items-center justify-between gap-2 text-xs text-[var(--store-text-muted)] font-semibold">
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <Link
              href="/"
              className="hover:text-[var(--store-primary)] transition-colors flex items-center gap-1 shrink-0"
            >
              <BackArrow className="w-3.5 h-3.5" />
              <span>{c.breadcrumbHome}</span>
            </Link>
            <span className="shrink-0">/</span>
            <span className="text-[var(--store-primary)] font-bold truncate">{c.breadcrumbCurrent}</span>
          </div>

          <button
            type="button"
            onClick={handleSharePage}
            className={`shrink-0 inline-flex items-center justify-center gap-1.5 p-2 sm:px-3 sm:py-1.5 rounded-full border text-xs font-bold transition-all cursor-pointer active:scale-95 ${
              shareCopied
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/40'
                : 'bg-[var(--store-card)] text-[var(--store-text)] border-[var(--store-border)] hover:border-emerald-500/50 hover:text-emerald-600 dark:hover:text-emerald-400 shadow-xs'
            }`}
            title={c.shareBtn}
            aria-label={c.shareBtn}
          >
            {shareCopied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                <span className="hidden sm:inline">{c.shareCopied}</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{c.shareBtn}</span>
              </>
            )}
          </button>
        </div>

        {/* Hero Header */}
        <div className="text-center space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-400 text-xs sm:text-sm font-bold shadow-xs">
            <Sparkles className="w-4 h-4" />
            <span>{c.badge}</span>
          </div>

          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight text-[var(--store-text)]">
            {c.titlePrefix}{' '}
            <span className="text-emerald-600 dark:text-emerald-400">{c.titleBrand}</span>
          </h1>

          <p className="text-sm sm:text-base text-[var(--store-text-muted)] max-w-2xl mx-auto leading-relaxed">
            {c.subtitle1}{' '}
            <strong className="text-emerald-600 dark:text-emerald-400 font-black font-mono">
              LOKTECH
            </strong>{' '}
            {c.subtitle2}{' '}
            <strong className="text-purple-600 dark:text-purple-400 font-black font-mono">
              LOKSTOR
            </strong>{' '}
            {c.subtitle3}
          </p>
        </div>

        {/* $5 Welcome Bonus Referral Banner */}
        <div className="relative overflow-hidden rounded-3xl border-2 border-amber-500/40 bg-[var(--store-card)] p-6 sm:p-7 shadow-md transition-colors">
          <div className="absolute inset-0 bg-gradient-to-r from-amber-500/10 via-transparent to-emerald-500/10 pointer-events-none" />
          <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                <Gift className="w-3.5 h-3.5" />
                <span>{c.bonusBadge}</span>
              </div>
              <h2 className="text-lg sm:text-xl font-black text-[var(--store-text)]">
                {c.bonusTitle}
              </h2>
              <p className="text-xs sm:text-sm text-[var(--store-text-muted)] max-w-xl leading-relaxed">
                {c.bonusDesc}
              </p>
            </div>

            <a
              href={REFERRAL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl font-bold bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white text-xs sm:text-sm shadow-lg transition-all active:scale-95 shrink-0"
            >
              <Gift className="w-4 h-4" />
              <span>{c.bonusBtn}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* Promo Codes Showcase Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Virtual Card Card */}
          <div className="relative overflow-hidden rounded-3xl border-2 border-emerald-500/40 bg-[var(--store-card)] p-6 sm:p-8 space-y-6 shadow-md transition-colors">
            <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-emerald-500/10 to-transparent pointer-events-none" />

            <div className="relative flex items-center justify-between gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-600 text-white shadow-xs">
                {c.virtualBadge}
              </span>
              <span className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400">
                {c.virtualDiscount}
              </span>
            </div>

            <div className="relative space-y-2">
              <h2 className="text-xl font-bold text-[var(--store-text)]">{c.virtualTitle}</h2>
              <p className="text-xs sm:text-sm text-[var(--store-text-muted)] leading-relaxed">
                {c.virtualDesc}
              </p>
            </div>

            <div className="relative p-4 rounded-2xl bg-[var(--store-hover)] border border-[var(--store-border)] space-y-2">
              <span className="text-[11px] font-bold text-[var(--store-text-muted)] block">
                {c.virtualCopyLabel}
              </span>
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-2xl font-black tracking-widest text-emerald-600 dark:text-emerald-400 select-all">
                  LOKTECH
                </span>
                <button
                  type="button"
                  onClick={() => copyToClipboard('LOKTECH')}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-xs shrink-0 ${
                    copiedCode === 'LOKTECH'
                      ? 'bg-emerald-600 text-white scale-105'
                      : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-600 hover:text-white'
                  }`}
                >
                  {copiedCode === 'LOKTECH' ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>{c.copiedBtn}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>{c.copyBtn}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <ul className="relative space-y-2 text-xs sm:text-sm text-[var(--store-text-muted)]">
              {c.virtualFeatures.map((feat, i) => (
                <li key={i} className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Physical Plastic Card Card */}
          <div className="relative overflow-hidden rounded-3xl border-2 border-purple-500/40 bg-[var(--store-card)] p-6 sm:p-8 space-y-6 shadow-md transition-colors">
            <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-purple-500/10 to-transparent pointer-events-none" />

            <div className="relative flex items-center justify-between gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-purple-600 text-white shadow-xs">
                {c.physicalBadge}
              </span>
              <span className="text-xl sm:text-2xl font-black text-purple-600 dark:text-purple-400">
                {c.physicalDiscount}
              </span>
            </div>

            <div className="relative space-y-2">
              <h2 className="text-xl font-bold text-[var(--store-text)]">{c.physicalTitle}</h2>
              <p className="text-xs sm:text-sm text-[var(--store-text-muted)] leading-relaxed">
                {c.physicalDesc}
              </p>
            </div>

            <div className="relative p-4 rounded-2xl bg-[var(--store-hover)] border border-[var(--store-border)] space-y-2">
              <span className="text-[11px] font-bold text-[var(--store-text-muted)] block">
                {c.physicalCopyLabel}
              </span>
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-2xl font-black tracking-widest text-purple-600 dark:text-purple-400 select-all">
                  LOKSTOR
                </span>
                <button
                  type="button"
                  onClick={() => copyToClipboard('LOKSTOR')}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-xs shrink-0 ${
                    copiedCode === 'LOKSTOR'
                      ? 'bg-purple-600 text-white scale-105'
                      : 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30 hover:bg-purple-600 hover:text-white'
                  }`}
                >
                  {copiedCode === 'LOKSTOR' ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>{c.copiedBtn}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>{c.copyBtn}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <ul className="relative space-y-2 text-xs sm:text-sm text-[var(--store-text-muted)]">
              {c.physicalFeatures.map((feat, i) => (
                <li key={i} className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* How to use Promo Code Guide */}
        <div className="bg-[var(--store-card)] border border-[var(--store-border)] rounded-3xl p-6 sm:p-8 space-y-6 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold shrink-0">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[var(--store-text)]">{c.guideTitle}</h3>
              <p className="text-xs text-[var(--store-text-muted)]">{c.guideSubtitle}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-[var(--store-hover)] border border-[var(--store-border)] space-y-2">
              <span className="w-7 h-7 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center text-xs">
                1
              </span>
              <h4 className="font-bold text-sm text-[var(--store-text)]">{c.steps[0].title}</h4>
              <p className="text-xs text-[var(--store-text-muted)] leading-relaxed">
                {c.steps[0].desc}
              </p>
              <a
                href={REFERRAL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline pt-1"
              >
                <span>{c.step1LinkLabel}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="p-4 rounded-2xl bg-[var(--store-hover)] border border-[var(--store-border)] space-y-2">
              <span className="w-7 h-7 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center text-xs">
                2
              </span>
              <h4 className="font-bold text-sm text-[var(--store-text)]">{c.steps[1].title}</h4>
              <p className="text-xs text-[var(--store-text-muted)] leading-relaxed">
                {c.steps[1].descPrefix}{' '}
                <strong className="text-emerald-600 dark:text-emerald-400 font-mono">
                  LOKTECH
                </strong>{' '}
                {c.steps[1].descMiddle}{' '}
                <strong className="text-purple-600 dark:text-purple-400 font-mono">
                  LOKSTOR
                </strong>{' '}
                {c.steps[1].descSuffix}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[var(--store-hover)] border border-[var(--store-border)] space-y-2">
              <span className="w-7 h-7 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center text-xs">
                3
              </span>
              <h4 className="font-bold text-sm text-[var(--store-text)]">{c.steps[2].title}</h4>
              <p className="text-xs text-[var(--store-text-muted)] leading-relaxed">
                {c.steps[2].desc}
              </p>
            </div>
          </div>
        </div>

        {/* Visual Step-by-Step Registration Screenshots Gallery */}
        <div className="bg-[var(--store-card)] border border-[var(--store-border)] rounded-3xl p-5 sm:p-8 space-y-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--store-border)] pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Images className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-[var(--store-text)]">{c.visualTitle}</h3>
                <p className="text-xs text-[var(--store-text-muted)]">{c.visualSubtitle}</p>
              </div>
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-bold self-start sm:self-auto">
              <span>{c.stepWord}</span>
              <span className="font-mono">{activeSlide + 1}</span>
              <span>{c.ofWord}</span>
              <span className="font-mono">{REGISTRATION_GUIDE_IMAGES.length}</span>
            </div>
          </div>

          {/* Main Active Screenshot Frame */}
          <div className="relative rounded-2xl bg-[var(--store-hover)] border border-[var(--store-border)] p-3 sm:p-5 flex flex-col items-center justify-center">
            <div
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="relative w-full flex items-center justify-center touch-pan-y select-none"
            >
              <img
                src={REGISTRATION_GUIDE_IMAGES[activeSlide]}
                alt={`${c.visualTitle} - ${c.stepWord} ${activeSlide + 1}`}
                onClick={() => setZoomOpen(true)}
                draggable={false}
                className="max-h-[480px] w-auto rounded-xl object-contain shadow-md cursor-zoom-in transition-transform"
              />

              <button
                type="button"
                onClick={() => setZoomOpen(true)}
                className="absolute bottom-3 right-3 px-2.5 py-1.5 rounded-lg bg-black/70 hover:bg-black/90 text-white text-[11px] font-bold flex items-center gap-1 backdrop-blur-xs transition-all cursor-pointer shadow"
                title={c.zoomHint}
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{c.zoomHint}</span>
              </button>
            </div>

            {/* Navigation Controls */}
            <div className="w-full flex items-center justify-between gap-3 pt-4 mt-4 border-t border-[var(--store-border)]">
              <button
                type="button"
                onClick={goToPrevSlide}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--store-card)] border border-[var(--store-border)] hover:border-emerald-500/50 text-xs font-bold text-[var(--store-text)] transition-all cursor-pointer active:scale-95"
              >
                {isRTL ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                <span>{c.prevBtn}</span>
              </button>

              {/* Progress Bar */}
              <div className="flex-1 max-w-xs hidden sm:block">
                <div className="w-full h-1.5 rounded-full bg-[var(--store-border)] overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                    style={{ width: `${Math.round(((activeSlide + 1) / REGISTRATION_GUIDE_IMAGES.length) * 100)}%` }}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={goToNextSlide}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-xs transition-all cursor-pointer active:scale-95"
              >
                <span>{c.nextBtn}</span>
                {isRTL ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Scrollable Thumbnails Strip */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar">
            {REGISTRATION_GUIDE_IMAGES.map((src, idx) => {
              const isActive = idx === activeSlide;
              return (
                <button
                  key={src}
                  type="button"
                  onClick={() => setActiveSlide(idx)}
                  className={`relative shrink-0 w-14 h-20 rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                    isActive
                      ? 'border-emerald-500 ring-2 ring-emerald-500/30 scale-105'
                      : 'border-[var(--store-border)] opacity-65 hover:opacity-100'
                  }`}
                  title={`${c.stepWord} ${idx + 1}`}
                >
                  <img
                    src={src}
                    alt={`${c.stepWord} ${idx + 1}`}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                  <span
                    className={`absolute bottom-0.5 right-0.5 px-1.5 py-0.2 rounded text-[10px] font-mono font-bold ${
                      isActive ? 'bg-emerald-600 text-white' : 'bg-black/70 text-white'
                    }`}
                  >
                    {idx + 1}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Fullscreen Lightbox Modal for Registration Guide */}
        {zoomOpen && (
          <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex flex-col items-center justify-center p-4">
            <div className="fixed inset-0" onClick={() => setZoomOpen(false)} />

            <div className="relative z-10 max-w-4xl w-full flex items-center justify-between text-white mb-3">
              <span className="text-xs sm:text-sm font-bold bg-white/10 px-3 py-1 rounded-full">
                {c.stepWord} {activeSlide + 1} {c.ofWord} {REGISTRATION_GUIDE_IMAGES.length}
              </span>
              <button
                type="button"
                onClick={() => setZoomOpen(false)}
                className="p-2 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="relative z-10 max-w-4xl w-full flex items-center justify-center gap-2 sm:gap-4 touch-pan-y select-none"
            >
              <button
                type="button"
                onClick={goToPrevSlide}
                className="p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer shrink-0"
              >
                {isRTL ? <ChevronRight className="w-6 h-6" /> : <ChevronLeft className="w-6 h-6" />}
              </button>

              <img
                src={REGISTRATION_GUIDE_IMAGES[activeSlide]}
                alt={`${c.visualTitle} - ${c.stepWord} ${activeSlide + 1}`}
                draggable={false}
                className="max-h-[82vh] max-w-full rounded-2xl object-contain shadow-2xl"
              />

              <button
                type="button"
                onClick={goToNextSlide}
                className="p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer shrink-0"
              >
                {isRTL ? <ChevronLeft className="w-6 h-6" /> : <ChevronRight className="w-6 h-6" />}
              </button>
            </div>
          </div>
        )}

        {/* Features of RedotPay */}
        <div className="space-y-6">
          <div className="text-center space-y-1">
            <h3 className="text-xl font-bold text-[var(--store-text)]">{c.whyTitle}</h3>
            <p className="text-xs sm:text-sm text-[var(--store-text-muted)]">{c.whySubtitle}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {c.benefits.map((benefit, idx) => {
              const IconMeta = benefitIcons[idx];
              const Icon = IconMeta.icon;
              return (
                <div
                  key={idx}
                  className="p-5 rounded-2xl bg-[var(--store-card)] border border-[var(--store-border)] space-y-2.5 shadow-2xs hover:border-[var(--store-primary)]/40 transition-colors"
                >
                  <div className={`w-9 h-9 rounded-lg ${IconMeta.bgClass} ${IconMeta.colorClass} flex items-center justify-center`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <h4 className="font-bold text-sm text-[var(--store-text)]">{benefit.title}</h4>
                  <p className="text-xs text-[var(--store-text-muted)] leading-relaxed">
                    {benefit.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Need Help CTA */}
        <div className="rounded-3xl bg-gradient-to-r from-emerald-600 to-teal-700 p-8 text-white text-center space-y-4 shadow-xl">
          <h3 className="text-xl sm:text-2xl font-black">{c.ctaTitle}</h3>
          <p className="text-xs sm:text-sm text-emerald-50 max-w-xl mx-auto leading-relaxed">
            {c.ctaDesc}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl font-bold bg-white text-emerald-800 hover:bg-emerald-50 text-xs sm:text-sm shadow-md transition-all active:scale-95"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{c.ctaStoreBtn}</span>
            </Link>
            <a
              href="https://t.me/Loktech"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl font-bold bg-emerald-800/60 hover:bg-emerald-800 text-white border border-white/25 text-xs sm:text-sm transition-all active:scale-95"
            >
              <span>{c.ctaTelegramBtn}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
