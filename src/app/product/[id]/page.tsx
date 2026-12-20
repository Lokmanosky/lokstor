'use client';

import { use, useEffect, useState, useMemo, useRef } from 'react';
import Link from 'next/link';
import { db } from '@/lib/firebase';
import { doc, query, collection, where, onSnapshot, limit } from 'firebase/firestore';
import { Product, ProductVariant, GameFieldRequirement } from '@/types';
import type { DiscountCode } from '@/types/discount';
import { INITIAL_PRODUCTS } from '@/lib/seed-data';
import { useCart } from '@/lib/cart-context';
import { useAuth } from '@/lib/auth-context';
import { useTranslation } from '@/lib/i18n-context';
import { useStoreSettings } from '@/lib/store-settings';
import { parseProductDescription, formatOptionLabel, groupVariantsByTypeAndDuration, PRODUCT_FAQ_ITEMS } from './product-helpers';
import { getLocalizedProductField, getLocalizedVariantField, getLocalizedProductFeatures, getLocalizedProductFaqs, localizeOptionText } from '@/lib/product-i18n';
import { Star, 
  ArrowRight, 
  CheckCircle2, 
  ShieldCheck, 
  Lock, 
  Ban, 
  ShoppingCart, 
  Check, 
  Share2, 
  Heart, 
  Sparkles, 
  Maximize2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  X, 
  ZoomIn, 
  ZoomOut, 
  LogIn, 
  ClipboardList, 
  Send,
  Tag,
  Loader2,
  Clock,
  Zap,
  HelpCircle,
} from 'lucide-react';

const DEFAULT_COD_VARIANTS: ProductVariant[] = [
  { id: 'cod_80', name: '80 CP', price: 290, image: '/images/game-coin.jpg' },
  { id: 'cod_420', name: '420 CP', price: 1390, image: '/images/game-coin.jpg' },
  { id: 'cod_880', name: '880 CP', price: 2690, image: '/images/game-coin.jpg' },
  { id: 'cod_2400', name: '2400 CP', price: 6790, image: '/images/game-coin.jpg' },
  { id: 'cod_5000', name: '5000 CP', price: 13990, image: '/images/game-coin.jpg' },
  { id: 'cod_10800', name: '10800 CP', price: 29500, image: '/images/game-coin.jpg' },
  { id: 'cod_pass_w', name: 'تذكرة الإمداد الأسبوعية', price: 290, image: '/images/game-coin.jpg' },
  { id: 'cod_pass_m', name: 'تذكرة الإمداد الشهرية', price: 990, image: '/images/game-coin.jpg' },
];

const DEFAULT_COD_FIELDS: GameFieldRequirement[] = [
  { id: 'game_email', label: 'E-Mail (البريد الإلكتروني للعبة Call Of Duty)', placeholder: 'Call Of Duty / Activision Email', required: true, type: 'text' },
  { id: 'game_password', label: 'Password (كلمة المرور)', placeholder: 'أدخل كلمة مرور الحساب', required: true, type: 'password' },
];

export default function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: productId } = use(params);
  const { t, lang, localizeCategory, formatCurrency } = useTranslation();
  const storeSettings = useStoreSettings();
  const gateways = storeSettings.paymentGateways || {};
  const chargilyOn = gateways.chargilyEnabled ?? true;
  const oneclickOn = gateways.oneclickEnabled ?? true;
  const binanceOn = gateways.binanceEnabled ?? true;
  const redotpayOn = gateways.redotpayEnabled ?? true;
  const cardsOn = chargilyOn || oneclickOn;

  const getCategoryName = (cat?: string) => {
    if (!cat) return '';
    return localizeCategory(cat);
  };

  const getFieldLabel = (field: GameFieldRequirement) => {
    if (lang === 'ar') return field.label;
    if (field.id === 'game_email' || field.label.includes('البريد')) return t('field.gameEmail');
    if (field.id === 'game_password' || field.label.includes('كلمة المرور')) return t('field.gamePassword');
    if (field.id === 'player_id' || field.label.includes('معرف')) return t('field.playerId');
    return field.label;
  };

  const getFieldPlaceholder = (field: GameFieldRequirement) => {
    if (lang === 'ar') return field.placeholder || `أدخل ${field.label}...`;
    if (field.id === 'game_email') return 'Call Of Duty / Activision Email';
    if (field.id === 'game_password') return lang === 'fr' ? 'Entrez le mot de passe' : 'Enter account password';
    if (field.id === 'player_id') return lang === 'fr' ? 'Entrez votre Player ID' : 'Enter Player ID';
    return lang === 'fr' ? `Entrez ${getFieldLabel(field)}...` : `Enter ${getFieldLabel(field)}...`;
  };
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const { addToCart } = useCart();
  const { user } = useAuth();
  const [showLoginToast, setShowLoginToast] = useState(false);
  const [addedToCart, setAddedToCart] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [liked, setLiked] = useState(false);
  const [isImagePreviewOpen, setIsImagePreviewOpen] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [showAllDetails, setShowAllDetails] = useState(false);
  const [durationMenuOpen, setDurationMenuOpen] = useState(false);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [isLeftTaller, setIsLeftTaller] = useState(false);
  const [isMainCtaVisible, setIsMainCtaVisible] = useState(true);

  const leftColRef = useRef<HTMLDivElement>(null);
  const rightColRef = useRef<HTMLDivElement>(null);
  const mainCtaRef = useRef<HTMLAnchorElement>(null);

  const productImages: string[] = useMemo(() => {
    if (!product) return [];
    const list: string[] = [];
    if (product.images && Array.isArray(product.images)) {
      product.images.forEach(img => {
        const clean = (img || '').replace(/^"+|"+$/g, '').trim();
        if (clean && !list.includes(clean)) list.push(clean);
      });
    }
    const mainClean = (product.imageUrl || product.image || '').replace(/^"+|"+$/g, '').trim();
    if (mainClean && !list.includes(mainClean)) {
      list.unshift(mainClean);
    }
    return list;
  }, [product]);

  useEffect(() => {
    setActiveImageIndex(0);
    try {
      const saved = JSON.parse(localStorage.getItem('lokstor_favorites') || '[]');
      if (Array.isArray(saved)) {
        setLiked(saved.some((item: { id?: string }) => item?.id === productId));
      }
    } catch {
      setLiked(false);
    }
  }, [productId]);

  const prevImage = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setActiveImageIndex(prev => (prev > 0 ? prev - 1 : productImages.length - 1));
  };

  const nextImage = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setActiveImageIndex(prev => (prev < productImages.length - 1 ? prev + 1 : 0));
  };

  // Variants & Game recharge states
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [customFieldsData, setCustomFieldsData] = useState<Record<string, string>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsImagePreviewOpen(false);
        setZoomLevel(1);
      } else if (e.key === 'ArrowLeft') {
        nextImage();
      } else if (e.key === 'ArrowRight') {
        prevImage();
      }
    };
    if (isImagePreviewOpen) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isImagePreviewOpen]);

  useEffect(() => {
    if (!productId) return;
    const docRef = doc(db, 'products', productId);
    const unsub = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        setProduct({ id: docSnap.id, ...docSnap.data() } as Product);
      } else {
        const seed = INITIAL_PRODUCTS.find((p) => p.id === productId);
        if (seed) setProduct(seed);
      }
      setLoading(false);
    }, (err) => {
      console.error("Failed to sync product in real time:", err);
      const seed = INITIAL_PRODUCTS.find((p) => p.id === productId);
      if (seed) setProduct(seed);
      setLoading(false);
    });
    return () => unsub();
  }, [productId]);

  // Fetch up to 4 related products from the same category
  useEffect(() => {
    if (!product?.category) {
      setRelatedProducts([]);
      return;
    }
    const q = query(
      collection(db, 'products'),
      where('category', '==', product.category),
      limit(10)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: Product[] = [];
        snap.forEach((d) => {
          const data = { id: d.id, ...d.data() } as Product;
          if (data.id !== product.id && data.status !== 'draft' && data.status !== 'hidden') {
            list.push(data);
          }
        });
        if (list.length > 0) {
          setRelatedProducts(list.slice(0, 4));
        } else {
          const fallback = INITIAL_PRODUCTS.filter(
            (p) => p.category === product.category && p.id !== product.id
          ).slice(0, 4);
          setRelatedProducts(fallback);
        }
      },
      () => {
        const fallback = INITIAL_PRODUCTS.filter(
          (p) => p.category === product.category && p.id !== product.id
        ).slice(0, 4);
        setRelatedProducts(fallback);
      }
    );
    return () => unsub();
  }, [product?.id, product?.category]);

  // Sticky image column only if left column is taller on desktop
  useEffect(() => {
    const checkHeights = () => {
      if (leftColRef.current && rightColRef.current) {
        setIsLeftTaller(leftColRef.current.offsetHeight > rightColRef.current.offsetHeight + 24);
      }
    };
    checkHeights();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(checkHeights);
    if (leftColRef.current) observer.observe(leftColRef.current);
    if (rightColRef.current) observer.observe(rightColRef.current);
    return () => observer.disconnect();
  }, [product?.id, showAllDetails, selectedVariant]);

  // Track whether main CTA is visible so mobile sticky bar only shows when scrolled past
  useEffect(() => {
    const el = mainCtaRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsMainCtaVisible(entry.isIntersecting);
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [product?.id, loading]);

  // Determine active variants (from Firestore or default fallback for game recharge products)
  const isGameProduct = Boolean(
    (product?.category && (product.category.includes('لعب') || product.category.includes('شحن'))) ||
    product?.type === 'games' ||
    (product?.name && (product.name.toLowerCase().includes('cod') || product.name.toLowerCase().includes('call of duty') || product.name.toLowerCase().includes('شدات') || product.name.toLowerCase().includes('نقاط')))
  );

  const activeVariants: ProductVariant[] = useMemo(() => {
    if (product?.variants && product.variants.length > 0) {
      return product.variants;
    }
    if (isGameProduct) {
      return DEFAULT_COD_VARIANTS;
    }
    return [];
  }, [product, isGameProduct]);

  const activeRequiredFields: GameFieldRequirement[] = useMemo(() => {
    if (product?.requiresCustomerInfo === false) {
      return [];
    }
    if (product?.requiredFields && product.requiredFields.length > 0) {
      return product.requiredFields;
    }
    if (product?.requiresCustomerInfo === true && isGameProduct) {
      return DEFAULT_COD_FIELDS;
    }
    return [];
  }, [product, isGameProduct]);

  useEffect(() => {
    if (activeVariants.length > 0 && !selectedVariant) {
      setSelectedVariant(activeVariants[0]);
    }
  }, [activeVariants, selectedVariant]);

  const handleAddToCart = () => {
    if (!product) return;
    if (!user) {
      setShowLoginToast(true);
      setTimeout(() => setShowLoginToast(false), 3500);
      return;
    }
    const finalPrice = selectedVariant ? selectedVariant.price : product.price;
    const finalName = selectedVariant ? `${product.name} (${selectedVariant.name})` : product.name;
    addToCart({
      id: selectedVariant ? `${product.id}_${selectedVariant.id}` : product.id,
      name: finalName,
      price: finalPrice,
      imageUrl: (product.imageUrl || product.image || '').replace(/^"+|"+$/g, ''),
      quantity: 1,
      type: product.fileType || 'شحن رصيد ألعاب',
    });
    setAddedToCart(true);
    setTimeout(() => setAddedToCart(false), 2000);
  };

  const handleShare = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(window.location.href);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2000);
      }
    } catch {}
  };

  const handleToggleFavorite = () => {
    if (!product) return;
    const nextLiked = !liked;
    setLiked(nextLiked);
    try {
      const raw = JSON.parse(localStorage.getItem('lokstor_favorites') || '[]');
      const list = Array.isArray(raw) ? raw.filter((item: { id?: string }) => item?.id !== product.id) : [];
      if (nextLiked) {
        list.unshift({
          id: product.id,
          name: product.name,
          price: selectedVariant ? selectedVariant.price : product.price,
          originalPrice: product.originalPrice || null,
          imageUrl: productImages[0] || (product.imageUrl || product.image || '').replace(/^"+|"+$/g, ''),
          category: product.category || '',
        });
      }
      localStorage.setItem('lokstor_favorites', JSON.stringify(list));
    } catch {}
  };

    // ─── REVIEWS STATE ──────────────────────────
  const [reviews, setReviews] = useState<any[]>([]);
  const [newReview, setNewReview] = useState({ rating: 5, comment: '', name: user?.displayName || '' });
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [reviewSubmitted, setReviewSubmitted] = useState(false);

  useEffect(() => {
    if (!product) return;
    const q = query(collection(db, 'reviews'), where('productId', '==', product.id), where('status', '==', 'approved'));
    const unsub = onSnapshot(q, (snap) => {
      const data: any[] = [];
      snap.forEach(d => data.push({ id: d.id, ...d.data() }));
      // also sort by date desc locally
      data.sort((a,b) => b.createdAt - a.createdAt);
      setReviews(data);
    });
    return () => unsub();
  }, [product]);

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('open-login-modal'));
      }
      return;
    }
    if (!newReview.name.trim() || !newReview.comment.trim()) {
      alert(lang === 'ar' ? 'يرجى كتابة الاسم والتعليق' : 'Please enter your name and comment');
      return;
    }
    setIsSubmittingReview(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          productId: product?.id,
          userName: newReview.name.trim(),
          rating: Number(newReview.rating),
          comment: newReview.comment.trim()
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || (lang === 'ar' ? 'حدث خطأ أثناء إرسال التقييم' : 'Failed to submit review'));
      }

      setReviewSubmitted(true);
      setNewReview({ rating: 5, comment: '', name: user?.displayName || '' });
    } catch (err: any) {
      console.error(err);
      alert(err?.message || (lang === 'ar' ? 'حدث خطأ أثناء إرسال التقييم' : 'Failed to submit review'));
    } finally {
      setIsSubmittingReview(false);
    }
  };

  // ── Discount Code State ─────────────────────────────
  const displayPrice = selectedVariant ? selectedVariant.price : (product?.price || 0);
  const [discountInput, setDiscountInput] = useState('');
  const [discountCode, setDiscountCode] = useState<DiscountCode | null>(null);
  const [discountError, setDiscountError] = useState('');
  const [isCheckingDiscount, setIsCheckingDiscount] = useState(false);
  const [discountApplied, setDiscountApplied] = useState(false);

  const discountedPrice = useMemo(() => {
    if (!discountCode || !discountCode.isActive) return displayPrice;
    if (discountCode.expiresAt && discountCode.expiresAt < Date.now()) return displayPrice;
    if (discountCode.maxUsage && discountCode.usageCount >= discountCode.maxUsage) return displayPrice;
    if (discountCode.minOrderAmount && displayPrice < discountCode.minOrderAmount) return displayPrice;
    if (discountCode.type === 'percentage') {
      return Math.max(0, Math.round(displayPrice * (1 - discountCode.value / 100)));
    } else {
      return Math.max(0, displayPrice - discountCode.value);
    }
  }, [discountCode, displayPrice]);

  const savingsAmount = displayPrice - discountedPrice;

  const handleCheckDiscount = async () => {
    const code = discountInput.trim().toUpperCase();
    if (!code) return;
    setIsCheckingDiscount(true);
    setDiscountError('');
    setDiscountCode(null);
    setDiscountApplied(false);
    try {
      const basePrice = selectedVariant ? selectedVariant.price : (product?.price || 0);
      const res = await fetch('/api/validate-coupon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, productId, basePrice, userEmail: user?.email }),
      });
      const data = await res.json();

      if (res.status === 429) {
        setDiscountError(data.error || 'تجاوزت عدد المحاولات. حاول مجدداً بعد دقيقة.');
        setIsCheckingDiscount(false);
        return;
      }

      if (!data.success) {
        setDiscountError(data.error || 'كود غير صحيح');
        setIsCheckingDiscount(false);
        return;
      }

      // Build a minimal DiscountCode object from the server response
      setDiscountCode({
        id: data.discountId,
        code: data.code,
        type: data.type,
        value: data.value,
        scope: data.scope,
        isActive: true,
        usageCount: 0,
        createdAt: 0,
      });
      setDiscountApplied(true);
    } catch (e: any) {
      setDiscountError('حدث خطأ، حاول مجدداً');
    }
    setIsCheckingDiscount(false);
  };

  const removeDiscount = () => {
    setDiscountCode(null);
    setDiscountApplied(false);
    setDiscountInput('');
    setDiscountError('');
  };

  const groupedVariants = useMemo(
    () => groupVariantsByTypeAndDuration(activeVariants, product?.name),
    [activeVariants, product?.name]
  );

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <div className="inline-block w-8 h-8 border-4 border-emerald-500/20 border-t-emerald-600 rounded-full animate-spin mb-4" />
        <p className="text-[var(--store-text-muted)] text-sm font-semibold">{t('common.loading')}</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center bg-[var(--store-card)] border border-[var(--store-border)] rounded-3xl p-12 my-12 shadow-sm" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <h2 className="text-2xl font-bold text-[var(--store-text)] mb-4">{t('product.notFound')}</h2>
        <p className="text-[var(--store-text-muted)] text-sm mb-6">{t('product.notFoundDesc')}</p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 transition-colors"
        >
          <ArrowRight className={`w-4 h-4 ${lang !== 'ar' ? 'rotate-180' : ''}`} />
          <span>{t('common.backToStore')}</span>
        </Link>
      </div>
    );
  }


  const variantOutOfStock = Boolean(
    selectedVariant &&
    selectedVariant.unlimitedStock === false &&
    Number(selectedVariant.stock ?? 0) <= 0
  );

  const productOutOfStock = Boolean(
    product.status === 'out_of_stock' ||
    (product.stockType === 'numeric'
      ? (!product.unlimitedStock && typeof product.stock === 'number' && product.stock <= 0)
      : (product.stockLinks && Array.isArray(product.stockLinks) ? product.stockLinks.length === 0 : typeof product.stock === 'number' && product.stock <= 0))
  );

  const isOutOfStock = productOutOfStock || variantOutOfStock;

  const activeLimitedStockCount: number | null = (() => {
    if (selectedVariant && selectedVariant.unlimitedStock === false) {
      const s = Number(selectedVariant.stock ?? 0);
      return s > 0 && s < 20 ? s : null;
    }
    const isProdUnlimited = Boolean(product.unlimitedStock || (product.stockType === 'numeric' && product.unlimitedStock));
    if (isProdUnlimited) return null;
    const s = product.stockType === 'numeric'
      ? Number(product.stock || 0)
      : (product.stockLinks ? product.stockLinks.length : Number(product.stock || 0));
    return s > 0 && s < 20 ? s : null;
  })();

  const localizedProductName = getLocalizedProductField(product, 'name', lang);
  const localizedProductDesc = getLocalizedProductField(product, 'description', lang);
  const localizedVariantDesc = selectedVariant ? getLocalizedVariantField(selectedVariant, 'description', lang) : '';
  const activeDescription = localizedVariantDesc.trim() || localizedProductDesc;
  const localizedFeatures = getLocalizedProductFeatures(product, lang);
  const parsedDescription = parseProductDescription(activeDescription, localizedFeatures);
  const deliveryTimeText =
    getLocalizedProductField(product, 'deliveryTime', lang).trim() ||
    (lang === 'ar' ? 'وقت التسليم: فوري / خلال دقائق' : lang === 'fr' ? 'Livraison : instantanée / en quelques minutes' : 'Delivery: Instant / within minutes');
  const hasActiveWarranty = selectedVariant
    ? (selectedVariant.hasWarranty !== undefined ? Boolean(selectedVariant.hasWarranty) : Boolean(product.hasWarranty))
    : Boolean(product.hasWarranty);
  const activeWarrantyText =
    (selectedVariant ? getLocalizedVariantField(selectedVariant, 'warrantyText', lang) : '').trim() ||
    getLocalizedProductField(product, 'warrantyText', lang).trim() ||
    (lang === 'ar' ? 'ضمان رسمي كامل طوال مدة الاشتراك' : lang === 'fr' ? 'Garantie officielle complète' : 'Full official warranty for the entire duration');
  const customFaqs = getLocalizedProductFaqs(product, lang);
  const faqItems = customFaqs.length > 0 ? customFaqs : (PRODUCT_FAQ_ITEMS[lang] || PRODUCT_FAQ_ITEMS.ar);

  const checkoutHref = isOutOfStock
    ? '#'
    : `/checkout/${product.id}${selectedVariant ? `?variant=${selectedVariant.id}` : ''}${discountCode ? `${selectedVariant ? '&' : '?'}coupon=${discountCode.code}` : ''}`;

  const handleCheckoutClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (isOutOfStock) {
      e.preventDefault();
      return;
    }
    if (activeRequiredFields.length > 0) {
      const errors: Record<string, string> = {};
      activeRequiredFields.forEach(f => {
        if (f.required && !customFieldsData[f.id]?.trim()) {
          errors[f.id] = t('product.fieldRequired');
        }
      });
      if (Object.keys(errors).length > 0) {
        e.preventDefault();
        setFieldErrors(errors);
        return;
      }
    }
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('lokstor_game_info', JSON.stringify(customFieldsData));
      if (discountCode) {
        sessionStorage.setItem('lokstor_discount', JSON.stringify({
          code: discountCode.code,
          id: discountCode.id,
          type: discountCode.type,
          value: discountCode.value,
          discountedPrice,
          originalPrice: displayPrice,
          savings: savingsAmount,
        }));
      } else {
        sessionStorage.removeItem('lokstor_discount');
      }
    }
  };

  const finalDisplayPrice = discountCode
    ? discountedPrice
    : selectedVariant
    ? selectedVariant.price
    : product.price;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 pb-28 md:pb-10" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-semibold text-[var(--store-text-muted)]">
        <Link href="/" className="hover:text-[var(--store-text)] transition-colors">
          {t('common.home')}
        </Link>
        <span>›</span>
        {product.category && (
          <>
            <Link href={`/?tab=${product.category}`} className="hover:text-[var(--store-text)] transition-colors">{getCategoryName(product.category)}</Link>
            <span>›</span>
          </>
        )}
        <span className="text-[var(--store-text)] font-bold truncate max-w-xs sm:max-w-md">
          {localizedProductName}
        </span>
      </nav>

      {/* Main 2-Column Section: Balanced Right (Image + Trust + Highlights) & Left (Purchase Card) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        
        {/* RIGHT COLUMN (Image Gallery + Trust Box + Highlights below it) */}
        <div
          ref={rightColRef}
          className={`order-1 lg:col-span-5 lg:col-start-1 space-y-4 ${isLeftTaller ? 'lg:sticky lg:top-24' : ''}`}
        >
          {/* Main Selected Image */}
          <div 
            onClick={() => {
              setIsImagePreviewOpen(true);
              setZoomLevel(1);
            }}
            className="group relative bg-[var(--store-card)] border border-[var(--store-border)] rounded-3xl overflow-hidden shadow-sm cursor-zoom-in transition-all hover:shadow-md bg-slate-50 dark:bg-[#1D1F24] flex items-center justify-center min-h-[300px] sm:min-h-[400px]"
            title={t('product.zoomHint')}
          >
            <img
              src={productImages[activeImageIndex] || (product.imageUrl || product.image || '').replace(/^"+|"+$/g, '')}
              alt={`${product.name} - صورة ${activeImageIndex + 1}`}
              className={`w-full h-auto max-h-[460px] object-contain object-center transition-all duration-300 ${isOutOfStock ? 'grayscale opacity-80' : 'group-hover:scale-[1.01]'}`}
            />
            {isOutOfStock && (
              <div className="absolute inset-0 bg-black/25 flex items-center justify-center z-10 pointer-events-none">
                <span className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-black shadow-xl border border-white/20">
                  {t('product.outOfStock')}
                </span>
              </div>
            )}

            {/* Multiple images navigation arrows */}
            {productImages.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={prevImage}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/50 hover:bg-black/80 text-white flex items-center justify-center transition-all backdrop-blur-sm opacity-80 hover:opacity-100 hover:scale-110 cursor-pointer shadow-lg z-10"
                  title={lang === 'ar' ? 'الصورة السابقة' : lang === 'fr' ? 'Image précédente' : 'Previous Image'}
                  aria-label={lang === 'ar' ? 'الصورة السابقة' : lang === 'fr' ? 'Image précédente' : 'Previous Image'}
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={nextImage}
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/50 hover:bg-black/80 text-white flex items-center justify-center transition-all backdrop-blur-sm opacity-80 hover:opacity-100 hover:scale-110 cursor-pointer shadow-lg z-10"
                  title={lang === 'ar' ? 'الصورة التالية' : lang === 'fr' ? 'Image suivante' : 'Next Image'}
                  aria-label={lang === 'ar' ? 'الصورة التالية' : lang === 'fr' ? 'Image suivante' : 'Next Image'}
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>

                {/* Counter Badge */}
                <div className="absolute top-4 right-4 bg-black/60 backdrop-blur-md text-white text-[11px] font-bold px-3 py-1 rounded-full border border-white/10 shadow-sm pointer-events-none">
                  {activeImageIndex + 1} / {productImages.length}
                </div>
              </>
            )}

            {/* Hover overlay hint badge */}
            <div className="absolute bottom-4 left-4 flex items-center gap-2 bg-slate-900/85 hover:bg-slate-900 text-white text-xs px-3.5 py-2 rounded-xl backdrop-blur-md shadow-lg transition-all opacity-90 group-hover:opacity-100 group-hover:scale-105 pointer-events-none">
              <Maximize2 className="w-4 h-4 text-emerald-400" />
              <span className="font-bold">{t('product.zoomHint')}</span>
            </div>
          </div>

          {/* Full-width Favorite & Share Action Bar directly below Image */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleToggleFavorite}
              className={`py-2.5 px-3 rounded-2xl border text-xs font-bold flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer ${
                liked
                  ? 'border-rose-500/60 text-rose-500 bg-rose-500/10'
                  : 'border-[var(--store-border)] bg-[var(--store-card)] text-[var(--store-text)] hover:border-rose-400/60 hover:text-rose-500'
              }`}
            >
              <Heart className={`w-4 h-4 ${liked ? 'fill-rose-500 text-rose-500' : ''}`} />
              <span>{lang === 'ar' ? 'المفضلة' : lang === 'fr' ? 'Favoris' : 'Favorite'}</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="py-2.5 px-3 rounded-2xl border border-[var(--store-border)] bg-[var(--store-card)] hover:border-emerald-500/60 text-xs font-bold flex items-center justify-center gap-2 text-[var(--store-text)] hover:text-emerald-500 transition-all active:scale-95 cursor-pointer"
            >
              {copiedLink ? <Check className="w-4 h-4 text-emerald-500" /> : <Share2 className="w-4 h-4" />}
              <span>{copiedLink ? t('common.copied') : (lang === 'ar' ? 'مشاركة' : lang === 'fr' ? 'Partager' : 'Share')}</span>
            </button>
          </div>

          {/* Thumbnails Row */}
          {productImages.length > 1 && (
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1.5 pt-0.5 no-scrollbar">
              {productImages.map((imgUrl, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImageIndex(idx)}
                  className={`relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border-2 transition-all flex-shrink-0 bg-[var(--store-card)] cursor-pointer ${
                    activeImageIndex === idx
                      ? 'border-emerald-500 scale-105 ring-2 ring-emerald-500/30 shadow-md'
                      : 'border-[var(--store-border)] hover:border-slate-400 opacity-70 hover:opacity-100'
                  }`}
                  title={`${lang === 'ar' ? 'عرض صورة' : lang === 'fr' ? 'Voir image' : 'View image'} ${idx + 1}`}
                >
                  <img
                    src={imgUrl}
                    alt={`${lang === 'ar' ? 'مصغرة' : 'Thumbnail'} ${idx + 1}`}
                    className="w-full h-full object-contain p-1"
                  />
                  {activeImageIndex === idx && (
                    <span className="absolute bottom-1 right-1 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                  )}
                </button>
              ))}
            </div>
          )}

          {/* Desktop: Trust Box + What You Get Features Card directly below Image */}
          <div className="hidden lg:block space-y-4">
            {/* "ما ستحصل عليه" Features Card (styled rows with glowing circular checkmarks) */}
            {parsedDescription.highlights.length > 0 && (
              <div className="bg-[var(--store-card)] border border-[var(--store-border)] rounded-3xl p-5 space-y-3 shadow-sm">
                <h3 className="text-xs sm:text-sm font-black text-[var(--store-text)] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>{lang === 'ar' ? 'المميزات وما ستحصل عليه' : lang === 'fr' ? 'Ce que vous obtenez' : 'What you get'}</span>
                </h3>
                <div className="space-y-2">
                  {parsedDescription.highlights.map((feat, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2.5 text-xs text-[var(--store-text)] leading-relaxed bg-[var(--store-bg)] border border-[var(--store-border)] rounded-xl px-3.5 py-2.5"
                    >
                      <span className="w-5 h-5 rounded-full bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                      <span className="font-medium">{feat}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Trust Box */}
            <div className="bg-[var(--store-card)] border border-[var(--store-border)] rounded-3xl p-5 space-y-3 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-black text-[var(--store-text)]">
                <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>{lang === 'ar' ? 'لماذا تشتري من Lokstor؟' : lang === 'fr' ? 'Pourquoi acheter chez Lokstor ?' : 'Why buy from Lokstor?'}</span>
              </div>
              <div className="grid grid-cols-1 gap-2 text-xs text-[var(--store-text-muted)]">
                <div className="flex items-center gap-2.5 bg-[var(--store-bg)] border border-[var(--store-border)] rounded-xl px-3 py-2">
                  <span className="w-6 h-6 rounded-lg bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
                    <Zap className="w-3.5 h-3.5" />
                  </span>
                  <span>{lang === 'ar' ? 'تفعيل وتسليم رقمي سريع فور تأكيد الدفع' : 'Fast digital delivery right after payment'}</span>
                </div>
                {hasActiveWarranty && (
                  <div className="flex items-center gap-2.5 bg-[var(--store-bg)] border border-emerald-500/25 rounded-xl px-3 py-2">
                    <span className="w-6 h-6 rounded-lg bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-[var(--store-text)] font-semibold">
                      {activeWarrantyText}
                    </span>
                  </div>
                )}
                <div className="flex items-center gap-2.5 bg-[var(--store-bg)] border border-[var(--store-border)] rounded-xl px-3 py-2">
                  <span className="w-6 h-6 rounded-lg bg-sky-500/15 text-sky-500 flex items-center justify-center shrink-0">
                    <Lock className="w-3.5 h-3.5" />
                  </span>
                  <span>{lang === 'ar' ? 'دفع مشفر وآمن بالبطاقة الذهبية / CIB / Binance / RedotPay' : 'Secure payments via Edahabia, CIB, Binance & RedotPay'}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* LEFT COLUMN: Details Card (Title, Price, Trust Strip, Options, Description Accordion, Coupon, CTA) */}
        <div
          ref={leftColRef}
          className="order-2 lg:col-span-7 lg:col-start-6 bg-[var(--store-card)] bg-gradient-to-br from-emerald-500/[0.04] via-transparent to-transparent border border-[var(--store-border)] rounded-3xl p-5 sm:p-8 space-y-5 shadow-sm"
        >
          {/* Top Category & Rating Row */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            {product.category ? (
              <span className="inline-flex items-center px-3 py-1 rounded-full text-[11px] font-black bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                {getCategoryName(product.category)}
              </span>
            ) : <span />}

            {reviews.length > 0 && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/25 text-xs font-bold text-amber-500">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                <span>{(reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length).toFixed(1)}</span>
                <span className="text-[var(--store-text-muted)] font-normal">({reviews.length})</span>
              </div>
            )}
          </div>

          {/* 1. Title */}
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-[var(--store-text)] leading-snug tracking-tight">
            {localizedProductName}
          </h1>

          {/* 2. Highlighted Price Box */}
          <div className="bg-[var(--store-bg)] border border-emerald-500/25 rounded-2xl p-4 space-y-2">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="text-2xl sm:text-4xl font-black text-emerald-600 dark:text-white tracking-tight tabular-nums">
                  {displayPrice.toLocaleString('en-US')}
                </span>
                <span className="text-base sm:text-xl font-black text-emerald-600 dark:text-white">
                  {t('common.currency')}
                </span>
                {(!selectedVariant || !selectedVariant.originalPrice) && product.originalPrice && product.originalPrice > product.price && (
                  <span className="text-sm sm:text-lg font-bold text-[var(--store-text-muted)] line-through decoration-red-500/60 decoration-2 tabular-nums">
                    {product.originalPrice.toLocaleString('en-US')} {t('common.currency')}
                  </span>
                )}
                {selectedVariant && selectedVariant.originalPrice && selectedVariant.originalPrice > selectedVariant.price && (
                  <span className="text-sm sm:text-lg font-bold text-[var(--store-text-muted)] line-through decoration-red-500/60 decoration-2 tabular-nums">
                    {selectedVariant.originalPrice.toLocaleString('en-US')} {t('common.currency')}
                  </span>
                )}
                {(Boolean(storeSettings.showUsdGlobally) || Boolean(product.enableUsdPricing)) && (
                  <span className="text-xs font-bold text-[var(--store-text-muted)] tabular-nums">
                    (~{selectedVariant && (selectedVariant as any).priceUsd ? (selectedVariant as any).priceUsd : (product as any)?.priceUsd && !selectedVariant ? (product as any).priceUsd : Math.round((displayPrice / ((product as any)?.dollarRate || storeSettings.dollarRate || 250)) * 100) / 100} {lang === 'ar' ? 'دولار' : '$'})
                  </span>
                )}
              </div>

              {(() => {
                const orig = selectedVariant?.originalPrice || (!selectedVariant ? product.originalPrice : undefined);
                if (!orig || orig <= displayPrice) return null;
                const pct = Math.round(((orig - displayPrice) / orig) * 100);
                return (
                  <span className="bg-amber-400 text-slate-950 text-xs font-black px-3 py-1 rounded-full shadow-xs">
                    {t('store.save')} {pct}%
                  </span>
                );
              })()}
            </div>

            {/* Trust Badges Strip inside Price Box */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/25">
                <Zap className="w-3 h-3" />
                <span>{lang === 'ar' ? 'تسليم فوري' : lang === 'fr' ? 'Livraison instantanée' : 'Instant Delivery'}</span>
              </span>
              {hasActiveWarranty && (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                  <ShieldCheck className="w-3 h-3" />
                  <span>{lang === 'ar' ? 'ضمان طوال المدة' : lang === 'fr' ? 'Garantie complète' : 'Full Warranty'}</span>
                </span>
              )}
              {(cardsOn || binanceOn || redotpayOn) && (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/25">
                  <Lock className="w-3 h-3" />
                  <span>
                    {cardsOn
                      ? (lang === 'ar' ? 'دفع آمن CIB / الذهبية' : lang === 'fr' ? 'Paiement CIB / Edahabia' : 'Secure CIB / Edahabia')
                      : (lang === 'ar' ? 'دفع إلكتروني آمن' : lang === 'fr' ? 'Paiement sécurisé' : 'Secure Payment')}
                  </span>
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full bg-[var(--store-card)] text-[var(--store-text-muted)] border border-[var(--store-border)]">
                <Clock className="w-3 h-3 text-emerald-500" />
                <span>{deliveryTimeText}</span>
              </span>
            </div>
          </div>

          {/* Out of stock or low stock alert banner */}
          {isOutOfStock ? (
            <div className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-sm font-black flex items-center gap-2.5">
              <Ban className="w-5 h-5 shrink-0 text-red-600 dark:text-red-400" />
              <span>{t('product.outOfStockAlert')}</span>
            </div>
          ) : activeLimitedStockCount !== null && (
            <div className="p-3 rounded-2xl bg-red-500/10 border border-red-500/25 text-red-600 dark:text-red-400 text-xs font-bold flex items-center gap-2 animate-in fade-in">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse shrink-0"></span>
              <span>
                {t('product.limitedStockPrefix')}{' '}
                <strong className="text-sm font-black text-red-600 dark:text-red-400 underline mx-1">
                  {activeLimitedStockCount}
                </strong>{' '}
                {t('product.limitedStockSuffix')}
              </span>
            </div>
          )}

          {/* ── 3. Box: اختر ما يناسبك (2-Column Competitor-Style Account Type + Duration Selector) ── */}
          {activeVariants.length > 0 && (
            <div className="bg-[var(--store-bg)] border border-[var(--store-border)] rounded-2xl p-4 space-y-3">
              {groupedVariants.useTwoColumnSelector ? (
                (() => {
                  const selectedGroup =
                    groupedVariants.groups.find((g) =>
                      g.items.some((it) => it.variant.id === selectedVariant?.id)
                    ) || groupedVariants.groups[0];
                  const selectedDurationItem =
                    selectedGroup?.items.find((it) => it.variant.id === selectedVariant?.id) ||
                    selectedGroup?.items[0];
                  const durSavePct =
                    selectedDurationItem?.variant.originalPrice &&
                    selectedDurationItem.variant.originalPrice > selectedDurationItem.variant.price
                      ? Math.round(
                          ((selectedDurationItem.variant.originalPrice - selectedDurationItem.variant.price) /
                            selectedDurationItem.variant.originalPrice) *
                            100
                        )
                      : 0;

                  return (
                    <>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                        {/* Right Column: Account Type Radio List */}
                        <div className="space-y-2">
                          <span className="text-xs font-black text-[var(--store-text)] block">
                            {lang === 'ar' ? 'نوع الحساب:' : lang === 'fr' ? 'Type de compte :' : 'Account Type:'}
                          </span>
                          <div className="space-y-2">
                            {groupedVariants.groups.map((grp) => {
                              const isGroupSelected = selectedGroup?.accountType === grp.accountType;
                              return (
                                <button
                                  key={grp.accountType}
                                  type="button"
                                  onClick={() => {
                                    setSelectedVariant(grp.items[0].variant);
                                    setDurationMenuOpen(false);
                                  }}
                                  className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl border transition-all text-right cursor-pointer ${
                                    isGroupSelected
                                      ? 'border-emerald-500 bg-emerald-500/10 ring-1 ring-emerald-500/40 shadow-xs'
                                      : 'border-[var(--store-border)] bg-[var(--store-card)] hover:border-emerald-500/40'
                                  }`}
                                >
                                  <span
                                    className={`text-xs sm:text-sm truncate ${
                                      isGroupSelected ? 'font-black text-[var(--store-text)]' : 'font-bold text-[var(--store-text)]'
                                    }`}
                                  >
                                    {localizeOptionText(grp.accountType, lang)}
                                  </span>
                                  <span
                                    className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                                      isGroupSelected
                                        ? 'bg-emerald-500 border-emerald-500 text-slate-950'
                                        : 'border-[var(--store-border)] bg-[var(--store-bg)]'
                                    }`}
                                  >
                                    {isGroupSelected && <Check className="w-3 h-3 stroke-[3]" />}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Left Column: Subscription Duration Dropdown */}
                        <div className="space-y-2 relative">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-black text-[var(--store-text)]">
                              {lang === 'ar' ? 'مدة الاشتراك:' : lang === 'fr' ? 'Durée :' : 'Duration:'}
                            </span>
                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[var(--store-card)] text-[var(--store-text-muted)] border border-[var(--store-border)]">
                              {selectedGroup?.items.length || 0} {lang === 'ar' ? 'خيارات' : 'options'}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => setDurationMenuOpen((prev) => !prev)}
                            className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-emerald-500 bg-[var(--store-card)] text-xs sm:text-sm font-black text-[var(--store-text)] shadow-xs cursor-pointer"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="w-5 h-5 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center shrink-0">
                                <Check className="w-3 h-3 stroke-[3]" />
                              </span>
                              <span className="truncate">{localizeOptionText(selectedDurationItem?.durationLabel || '', lang)}</span>
                              {durSavePct > 0 && (
                                <span className="text-[10px] font-black px-2 py-0.5 rounded bg-amber-400 text-slate-950 shrink-0">
                                  {t('store.save')} {durSavePct}%
                                </span>
                              )}
                            </div>
                            <ChevronDown className={`w-4 h-4 text-emerald-500 shrink-0 transition-transform ${durationMenuOpen ? 'rotate-180' : ''}`} />
                          </button>

                          {durationMenuOpen && selectedGroup && (
                            <div className="rounded-xl border border-[var(--store-border)] bg-[var(--store-card)] p-2 space-y-1.5 shadow-lg">
                              <span className="text-[10px] font-bold text-[var(--store-text-muted)] px-1.5 block">
                                {lang === 'ar' ? 'جميع المدد المتوفرة:' : lang === 'fr' ? 'Durées disponibles :' : 'Available durations:'}
                              </span>
                              {selectedGroup.items.map((item) => {
                                const isDurSelected = selectedVariant?.id === item.variant.id;
                                const itemSave =
                                  item.variant.originalPrice && item.variant.originalPrice > item.variant.price
                                    ? Math.round(
                                        ((item.variant.originalPrice - item.variant.price) /
                                          item.variant.originalPrice) *
                                          100
                                      )
                                    : 0;
                                return (
                                  <button
                                    key={item.variant.id}
                                    type="button"
                                    onClick={() => {
                                      setSelectedVariant(item.variant);
                                      setDurationMenuOpen(false);
                                    }}
                                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs transition-all cursor-pointer ${
                                      isDurSelected
                                        ? 'border-emerald-500 bg-emerald-500/10 font-black text-[var(--store-text)]'
                                        : 'border-[var(--store-border)] bg-[var(--store-bg)] hover:border-emerald-500/40 font-bold text-[var(--store-text)]'
                                    }`}
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span
                                        className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 border ${
                                          isDurSelected
                                            ? 'bg-emerald-500 border-emerald-500 text-slate-950'
                                            : 'border-[var(--store-border)]'
                                        }`}
                                      >
                                        {isDurSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                                      </span>
                                      <span className="truncate">{localizeOptionText(item.durationLabel, lang)}</span>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <span className="font-black text-emerald-500 tabular-nums">
                                        {item.variant.price.toLocaleString('en-US')} {t('common.currency')}
                                      </span>
                                      {itemSave > 0 && (
                                        <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-amber-400 text-slate-950">
                                          {t('store.save')} {itemSave}%
                                        </span>
                                      )}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Dynamic Selected Option Helper Banner */}
                      {selectedVariant && (
                        <div className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400 bg-emerald-500/[0.08] border border-emerald-500/20 rounded-xl px-3 py-2.5 font-semibold">
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {localizedVariantDesc.trim()
                              ? localizedVariantDesc.trim().split('\n')[0]
                              : `${t('product.selectedPackage')} ${localizeOptionText(formatOptionLabel(selectedVariant.name, product.name), lang)}`}
                          </span>
                        </div>
                      )}
                    </>
                  );
                })()
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs sm:text-sm font-black text-[var(--store-text)] flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-emerald-500" />
                      <span>{t('product.choosePackage')}</span>
                    </h3>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[var(--store-card)] text-[var(--store-text-muted)] border border-[var(--store-border)]">
                      {activeVariants.length} {lang === 'ar' ? 'خيارات' : lang === 'fr' ? 'options' : 'options'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {activeVariants.map((v) => {
                      const isSelected = selectedVariant?.id === v.id;
                      const vSavePct = v.originalPrice && v.originalPrice > v.price
                        ? Math.round(((v.originalPrice - v.price) / v.originalPrice) * 100)
                        : 0;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setSelectedVariant(v)}
                          className={`flex items-center justify-between gap-2.5 p-3 rounded-xl border transition-all text-right cursor-pointer group ${
                            isSelected
                              ? 'border-emerald-500 bg-emerald-500/10 ring-1 ring-emerald-500/40 shadow-sm'
                              : 'border-[var(--store-border)] bg-[var(--store-card)] hover:border-emerald-500/40'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                                isSelected
                                  ? 'bg-emerald-500 border-emerald-500 text-slate-950'
                                  : 'border-[var(--store-border)] bg-[var(--store-bg)]'
                              }`}
                            >
                              {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                            </span>
                            <span className={`text-xs sm:text-sm truncate ${isSelected ? 'font-black text-[var(--store-text)]' : 'font-bold text-[var(--store-text)]'}`}>
                              {localizeOptionText(getLocalizedVariantField(v, 'name', lang) || formatOptionLabel(v.name, product.name), lang)}
                            </span>
                            {v.unlimitedStock === false && Number(v.stock ?? 0) <= 0 && (
                              <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-500 shrink-0">
                                {lang === 'ar' ? 'نفد' : 'Out'}
                              </span>
                            )}
                            {v.unlimitedStock === false && Number(v.stock ?? 0) > 0 && Number(v.stock ?? 0) < 20 && (
                              <span className="text-[10px] font-bold text-amber-500 shrink-0">
                                ({lang === 'ar' ? `بقي ${v.stock}` : `${v.stock} left`})
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {vSavePct > 0 && (
                              <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-amber-400 text-slate-950">
                                -{vSavePct}%
                              </span>
                            )}
                            <span className={`text-xs sm:text-sm font-black tabular-nums ${isSelected ? 'text-emerald-500' : 'text-[var(--store-text)]'}`}>
                              {v.price.toLocaleString('en-US')} <span className="text-[10px] font-bold">{t('common.currency')}</span>
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {/* ── 4. Required Game Account Info Inputs ── */}
          {activeRequiredFields.length > 0 && (
            <div className="p-4 rounded-2xl bg-indigo-500/5 border border-indigo-500/20 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black text-[var(--store-text)] flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-indigo-500" />
                  <span>{t('product.requiredGameInfo')}</span>
                </h3>
                <span className="text-[10px] text-[var(--store-text-muted)]">{t('product.confidential')}</span>
              </div>
              <div className="space-y-2.5">
                {activeRequiredFields.map((field) => (
                  <div key={field.id} className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-[var(--store-text)]">
                        {getFieldLabel(field)} {field.required && <span className="text-rose-500">*</span>}
                      </label>
                      {fieldErrors[field.id] && (
                        <span className="text-[11px] text-rose-500 font-bold">{fieldErrors[field.id] || t('product.fieldRequired')}</span>
                      )}
                    </div>
                    <input
                      type={field.type || 'text'}
                      value={customFieldsData[field.id] || ''}
                      onChange={(e) => {
                        setCustomFieldsData(prev => ({ ...prev, [field.id]: e.target.value }));
                        if (fieldErrors[field.id]) {
                          setFieldErrors(prev => ({ ...prev, [field.id]: '' }));
                        }
                      }}
                      placeholder={getFieldPlaceholder(field)}
                      className="w-full px-3.5 py-2 rounded-xl border border-[var(--store-border)] bg-[var(--store-bg)] text-xs text-[var(--store-text)] font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── 5. Description: 2-line Summary + Details Accordion (supports independent variant description or unified product description) ── */}
          {activeDescription && (
            <div className="pt-3 border-t border-[var(--store-border)] space-y-3">
              {parsedDescription.summary && (
                <p className="text-[var(--store-text-muted)] text-xs sm:text-sm leading-relaxed line-clamp-2 font-medium">
                  {parsedDescription.summary}
                </p>
              )}

              {/* Mobile: "ما ستحصل عليه" card directly below summary */}
              {parsedDescription.highlights.length > 0 && (
                <div className="lg:hidden bg-[var(--store-bg)] border border-[var(--store-border)] rounded-2xl p-3.5 space-y-2.5">
                  <h3 className="text-xs font-black text-[var(--store-text)] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span>{lang === 'ar' ? 'ما ستحصل عليه' : lang === 'fr' ? 'Ce que vous obtenez' : 'What you get'}</span>
                  </h3>
                  <div className="space-y-1.5">
                    {parsedDescription.highlights.map((feat, idx) => (
                      <div key={idx} className="flex items-start gap-2 text-xs text-[var(--store-text)] leading-relaxed">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Expandable Full Details Accordion */}
              {parsedDescription.sections.length > 0 && (
                <div className="border border-[var(--store-border)] rounded-2xl overflow-hidden bg-[var(--store-bg)]">
                  <button
                    type="button"
                    onClick={() => setShowAllDetails((prev) => !prev)}
                    className="w-full flex items-center justify-between px-4 py-3 text-xs sm:text-sm font-black text-[var(--store-text)] hover:bg-[var(--store-card)] transition-colors cursor-pointer"
                  >
                    <span>{lang === 'ar' ? 'عرض كل التفاصيل' : lang === 'fr' ? 'Voir tous les détails' : 'Show all details'}</span>
                    <ChevronDown className={`w-4 h-4 text-emerald-500 transition-transform duration-200 ${showAllDetails ? 'rotate-180' : ''}`} />
                  </button>

                  {showAllDetails && (
                    <div className="px-4 pb-4 pt-1 space-y-3 border-t border-[var(--store-border)]">
                      {parsedDescription.sections.map((section, sIdx) => (
                        <div key={sIdx} className="space-y-1.5 pt-2">
                          <h4 className="text-xs font-black text-[var(--store-text)]">{section.title}</h4>
                          <div className="space-y-1">
                            {section.items.map((item, iIdx) => (
                              <p key={iIdx} className="text-xs text-[var(--store-text-muted)] leading-relaxed">
                                {item}
                              </p>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ── 7. Discount Code Input ── */}
          <div className="pt-3 border-t border-[var(--store-border)] space-y-2">
            <h3 className="text-xs font-black text-[var(--store-text)] flex items-center gap-2">
              <Tag className="w-4 h-4 text-indigo-500" />
              <span>{t('product.hasCoupon')}</span>
            </h3>

            {discountApplied && discountCode ? (
              <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                  <div>
                    <span className="text-xs font-black text-emerald-600 dark:text-emerald-400">
                      {discountCode.code}
                    </span>
                    <span className={`text-xs text-[var(--store-text-muted)] ${lang === 'ar' ? 'mr-2' : 'ml-2'}`}>
                      {t('product.savedAmount')} {savingsAmount.toLocaleString('en-US')} {t('common.currency')}
                      {discountCode.type === 'percentage'
                        ? ` (${discountCode.value}% ${lang === 'ar' ? 'خصم' : lang === 'fr' ? 'de réduction' : 'off'})`
                        : ''}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={removeDiscount}
                  className="p-1 rounded-md text-[var(--store-text-muted)] hover:text-rose-500 transition-colors cursor-pointer"
                  title={t('product.removeCoupon')}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={discountInput}
                  onChange={e => {
                    setDiscountInput(e.target.value.toUpperCase());
                    if (discountError) setDiscountError('');
                  }}
                  onKeyDown={e => e.key === 'Enter' && handleCheckDiscount()}
                  placeholder={t('product.enterCoupon')}
                  className="flex-1 px-3.5 py-2 rounded-xl border border-[var(--store-border)] bg-[var(--store-bg)] text-xs font-mono font-bold text-[var(--store-text)] focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm tracking-widest uppercase"
                />
                <button
                  type="button"
                  onClick={handleCheckDiscount}
                  disabled={isCheckingDiscount || !discountInput.trim()}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-sm cursor-pointer disabled:opacity-50 shrink-0 active:scale-95"
                >
                  {isCheckingDiscount
                    ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    : <Tag className="w-3.5 h-3.5" />}
                  {t('product.applyCoupon')}
                </button>
              </div>
            )}

            {discountError && (
              <p className="text-xs text-rose-500 font-bold flex items-center gap-1.5">
                <X className="w-3 h-3" />
                {discountError}
              </p>
            )}
          </div>

          {/* ── 8. Warranty Banner (only if product.hasWarranty) + Purchase CTA Buttons ── */}
          <div className="pt-3 border-t border-[var(--store-border)] space-y-3">
            {hasActiveWarranty && (
              <div className="flex items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30">
                <div className="flex items-center gap-2.5 text-xs sm:text-sm font-black text-[var(--store-text)]">
                  <span className="w-7 h-7 rounded-xl bg-emerald-500/20 text-emerald-500 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </span>
                  <span>{activeWarrantyText}</span>
                </div>
                <span className="text-[11px] font-black px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-500 border border-emerald-500/30 shrink-0">
                  {lang === 'ar' ? 'مشمول مجاناً ✨' : 'Included ✨'}
                </span>
              </div>
            )}

            <div className="flex items-center gap-3">
              <Link
                ref={mainCtaRef}
                href={checkoutHref}
                onClick={handleCheckoutClick}
                className={`flex-1 py-3 px-3 sm:py-4 sm:px-6 rounded-2xl font-black text-xs sm:text-base text-white flex items-center justify-center gap-1.5 sm:gap-2 shadow-lg transition-all text-center leading-tight ${
                  isOutOfStock
                    ? 'bg-red-600 hover:bg-red-700 cursor-not-allowed opacity-95 shadow-red-500/20 pointer-events-none'
                    : 'chargily-btn hover:scale-[1.01] active:scale-[0.99] cursor-pointer'
                }`}
                aria-disabled={isOutOfStock}
              >
                {isOutOfStock ? <Ban className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" /> : <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />}
                <span>
                  {isOutOfStock
                    ? t('product.outOfStock')
                    : `${t('product.buyAndPay')} (${finalDisplayPrice.toLocaleString('en-US')} ${t('common.currency')})`}
                </span>
              </Link>

              <button
                onClick={handleAddToCart}
                disabled={isOutOfStock}
                className={`w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center rounded-2xl border-2 transition-all shrink-0 shadow-sm ${
                  isOutOfStock
                    ? 'border-red-200 dark:border-red-900/40 bg-red-50 dark:bg-red-950/20 text-red-400 cursor-not-allowed opacity-60'
                    : 'border-[var(--store-border)] hover:border-emerald-500 bg-[var(--store-bg)] text-[var(--store-text)] hover:text-emerald-500 cursor-pointer'
                }`}
                title={isOutOfStock ? t('product.outOfStockTooltip') : t('product.addToCart')}
              >
                {addedToCart ? (
                  <Check className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-500" />
                ) : (
                  <ShoppingCart className="w-5 h-5 sm:w-6 sm:h-6" />
                )}
              </button>
            </div>

            {/* Unified Contact Button (Blue for Telegram, Green for WhatsApp) */}
            {Boolean(product.telegramLink || isGameProduct || (product?.name && (product.name.toLowerCase().includes('telegram') || product.name.includes('تلغرام') || product.name.includes('تيليجرام')))) && (() => {
              const rawContact = (product.telegramLink || 'https://t.me/Loktech').trim();
              const contactHref = rawContact.startsWith('http') ? rawContact : `https://${rawContact}`;
              const isWhatsApp = /wa\.me|whatsapp\.com/i.test(contactHref);
              return (
                <a
                  href={contactHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full mt-2 sm:mt-3 py-2.5 sm:py-3 px-4 rounded-xl flex items-center justify-between gap-3 text-white font-bold text-xs sm:text-sm transition-all shadow-md hover:shadow-lg hover:opacity-95"
                  style={{ backgroundColor: isWhatsApp ? '#25D366' : '#24A1DE' }}
                >
                  <div className="flex items-center gap-2.5">
                    {isWhatsApp ? (
                      <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 shrink-0">
                        <path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5l-1.406 5.156 5.281-1.375c1.469.797 3.109 1.219 4.75 1.219 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.813 14.125c-.25.703-1.438 1.344-2 1.422-.516.078-1.172.109-1.891-.125-.438-.141-1-.328-1.719-.641-3.016-1.297-4.984-4.328-5.141-4.531-.141-.203-1.219-1.625-1.219-3.109s.766-2.203 1.047-2.5c.266-.297.594-.375.797-.375.203 0 .391.016.563.016.188 0 .438-.078.688.516.25.609.859 2.094.938 2.25.078.156.125.344.016.547-.094.203-.156.328-.313.5-.156.188-.328.406-.469.547-.156.156-.328.328-.141.656.188.313.844 1.391 1.813 2.25 1.25 1.109 2.297 1.453 2.609 1.609.313.156.5.141.688-.078.188-.219.797-.922 1.016-1.234.203-.313.422-.266.703-.156.281.094 1.797.844 2.109 1 .313.156.516.234.594.359.078.125.078.734-.172 1.438z" />
                      </svg>
                    ) : (
                      <Send className="w-4 h-4 sm:w-5 sm:h-5 -rotate-45 shrink-0" />
                    )}
                    <span className="text-start">
                      {lang === 'ar'
                        ? `اسأل قبل الشراء · تواصل معنا عبر ${isWhatsApp ? 'واتساب' : 'تلغرام'}`
                        : lang === 'fr'
                        ? `Question avant achat · Contacter sur ${isWhatsApp ? 'WhatsApp' : 'Telegram'}`
                        : `Ask before buying · Message us on ${isWhatsApp ? 'WhatsApp' : 'Telegram'}`}
                    </span>
                  </div>
                  <ChevronLeft className={`w-4 h-4 shrink-0 ${lang !== 'ar' ? 'rotate-180' : ''}`} />
                </a>
              );
            })()}

            {/* Accepted Payment Methods Strip (dynamically reflects enabled gateways from Store Settings) */}
            {(() => {
              const enabledPaymentPills = [
                ...(cardsOn
                  ? [
                      { label: lang === 'ar' ? 'البطاقة الذهبية' : 'Edahabia', cls: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25' },
                      { label: 'CIB', cls: 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/25' },
                    ]
                  : []),
                ...(oneclickOn
                  ? [{ label: 'OneClick', cls: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/25' }]
                  : []),
                ...(binanceOn
                  ? [{ label: 'Binance Pay', cls: 'bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 border-yellow-500/25' }]
                  : []),
                ...(redotpayOn
                  ? [{ label: 'RedotPay', cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25' }]
                  : []),
              ];
              if (enabledPaymentPills.length === 0) return null;
              return (
                <div className="flex flex-wrap items-center justify-center gap-1.5 pt-2">
                  {enabledPaymentPills.map((pm) => (
                    <span
                      key={pm.label}
                      className={`text-[10px] sm:text-[11px] font-black px-2.5 py-1 rounded-lg border ${pm.cls}`}
                    >
                      {pm.label}
                    </span>
                  ))}
                </div>
              );
            })()}

            {/* 3-Step Order Delivery Roadmap ("كيف يوصلك طلبك؟") */}
            <div className="bg-[var(--store-bg)] border border-[var(--store-border)] rounded-2xl p-3.5 sm:p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-[var(--store-text)]">
                  {lang === 'ar' ? 'كيف يصلك طلبك؟' : lang === 'fr' ? 'Comment recevoir votre commande ?' : 'How your order arrives'}
                </span>
                <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                  {lang === 'ar' ? 'عادةً في دقائق' : lang === 'fr' ? 'En quelques minutes' : 'Usually in minutes'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                {[
                  {
                    step: '1',
                    title: lang === 'ar' ? 'ادفع بأمان' : lang === 'fr' ? 'Payez en sécurité' : 'Pay securely',
                  },
                  {
                    step: '2',
                    title: lang === 'ar' ? 'تأكيد ومعالجة' : lang === 'fr' ? 'Traitement rapide' : 'Fast processing',
                  },
                  {
                    step: '3',
                    title: lang === 'ar' ? 'استلم في الإيميل وحسابك' : lang === 'fr' ? 'Reçu par e-mail' : 'Email & Account',
                  },
                ].map((item) => (
                  <div
                    key={item.step}
                    className="bg-[var(--store-card)] border border-[var(--store-border)] rounded-xl p-2.5 flex flex-col items-center gap-1.5"
                  >
                    <span className="w-5 h-5 rounded-full bg-emerald-500 text-slate-950 text-[11px] font-black flex items-center justify-center">
                      {item.step}
                    </span>
                    <span className="text-[10px] sm:text-[11px] font-bold text-[var(--store-text)] leading-tight">
                      {item.title}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* FULLSCREEN LIGHTBOX MODAL */}
      {isImagePreviewOpen && (
        <div 
          className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex flex-col items-center justify-center p-4 select-none animate-in fade-in duration-200"
          onClick={() => {
            setIsImagePreviewOpen(false);
            setZoomLevel(1);
          }}
        >
          {/* Controls Bar */}
          <div 
            className="absolute top-4 left-4 right-4 flex items-center justify-between z-10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-white text-xs font-semibold bg-white/10 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10">
              {product.name}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setZoomLevel(prev => Math.min(prev + 0.25, 3))}
                className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center backdrop-blur-md border border-white/10 transition-all cursor-pointer"
                title={lang === 'ar' ? 'تكبير' : lang === 'fr' ? 'Zoomer' : 'Zoom In'}
              >
                <ZoomIn className="w-5 h-5" />
              </button>
              <button
                onClick={() => setZoomLevel(prev => Math.max(prev - 0.25, 0.5))}
                className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center backdrop-blur-md border border-white/10 transition-all cursor-pointer"
                title={lang === 'ar' ? 'تصغير' : lang === 'fr' ? 'Dézoomer' : 'Zoom Out'}
              >
                <ZoomOut className="w-5 h-5" />
              </button>
              <button
                onClick={() => {
                  setIsImagePreviewOpen(false);
                  setZoomLevel(1);
                }}
                className="w-10 h-10 rounded-full bg-rose-500/80 hover:bg-rose-600 text-white flex items-center justify-center backdrop-blur-md border border-white/10 transition-all cursor-pointer"
                title={t('nav.close')}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Image Container with Zoom */}
          <div 
            className="w-full h-full flex items-center justify-center overflow-auto p-4 cursor-default"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={productImages[activeImageIndex] || (product.imageUrl || product.image || '').replace(/^"+|"+$/g, '')}
              alt={`${product.name} - ${activeImageIndex + 1}`}
              style={{ transform: `scale(${zoomLevel})` }}
              className="max-w-full max-h-[80vh] object-contain transition-transform duration-200 shadow-2xl rounded-2xl"
            />
            {productImages.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); prevImage(e); setZoomLevel(1); }}
                  className="fixed right-6 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center backdrop-blur-md border border-white/20 transition-all z-20 cursor-pointer shadow-2xl hover:scale-110"
                  title={lang === 'ar' ? 'السابقة' : lang === 'fr' ? 'Précédente' : 'Previous'}
                >
                  <ChevronRight className="w-7 h-7" />
                </button>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); nextImage(e); setZoomLevel(1); }}
                  className="fixed left-6 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center backdrop-blur-md border border-white/20 transition-all z-20 cursor-pointer shadow-2xl hover:scale-110"
                  title={lang === 'ar' ? 'التالية' : lang === 'fr' ? 'Suivante' : 'Next'}
                >
                  <ChevronLeft className="w-7 h-7" />
                </button>
                {/* Bottom Thumbnails Strip in Zoom Modal */}
                <div 
                  className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 bg-black/60 backdrop-blur-md p-2 rounded-2xl border border-white/10 max-w-[90vw] overflow-x-auto no-scrollbar"
                  onClick={(e) => e.stopPropagation()}
                >
                  {productImages.map((imgUrl, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => { setActiveImageIndex(idx); setZoomLevel(1); }}
                      className={`w-12 h-12 rounded-xl overflow-hidden border-2 transition-all flex-shrink-0 cursor-pointer ${
                        activeImageIndex === idx ? 'border-emerald-500 scale-105 ring-2 ring-emerald-500/50' : 'border-white/20 opacity-60 hover:opacity-100'
                      }`}
                    >
                      <img src={imgUrl} alt="" className="w-full h-full object-contain p-0.5" />
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* LOGIN REQUIRED FLOATING NOTIFICATION TOAST */}
      {showLoginToast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-neutral-900 border border-neutral-700 text-white px-5 py-3 rounded-2xl shadow-2xl animate-in slide-in-from-bottom duration-300">
          <LogIn className="w-5 h-5 text-emerald-400 shrink-0" />
          <span className="text-xs font-bold">{t('product.loginToast')}</span>
          <Link
            href="/register"
            onClick={() => {
              if (typeof window !== 'undefined') {
                sessionStorage.setItem('post_login_redirect', window.location.pathname + window.location.search);
              }
            }}
            className="px-3 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black transition-colors"
          >
            {t('product.loginBtn')}
          </Link>
        </div>
      )}

      {/* ── REVIEWS SECTION ── */}
      {reviews.length === 0 ? (
        user ? (
          <div className="mt-8">
            {!showReviewForm && !reviewSubmitted ? (
              <div className="flex justify-start">
                <button
                  type="button"
                  onClick={() => setShowReviewForm(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  <Star className="w-3.5 h-3.5" />
                  <span>{t('product.addReview')}</span>
                </button>
              </div>
            ) : (
              <div className="bg-[var(--store-card)] border border-[var(--store-border)] rounded-3xl p-5 sm:p-6 shadow-sm">
                {reviewSubmitted ? (
                  <div className="bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 p-4 rounded-xl flex items-center gap-3 font-bold text-sm">
                    <Check className="w-5 h-5" />
                    {t('product.reviewSubmitted')}
                  </div>
                ) : (
                  <form onSubmit={submitReview} className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-sm text-[var(--store-text)]">{t('product.addReview')}</h3>
                      <button
                        type="button"
                        onClick={() => setShowReviewForm(false)}
                        className="text-xs text-[var(--store-text-muted)] hover:text-[var(--store-text)] cursor-pointer"
                      >
                        {t('nav.close')}
                      </button>
                    </div>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          type="button"
                          key={star}
                          onClick={() => setNewReview({ ...newReview, rating: star })}
                          className="focus:outline-none transition-transform hover:scale-110"
                        >
                          <Star className={`w-6 h-6 ${star <= newReview.rating ? 'fill-amber-400 text-amber-400' : 'text-[var(--store-border)]'}`} />
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <input
                        type="text"
                        placeholder={t('product.yourName')}
                        required
                        value={newReview.name}
                        onChange={e => setNewReview({ ...newReview, name: e.target.value })}
                        className="w-full bg-[var(--store-bg)] border border-[var(--store-border)] text-sm text-[var(--store-text)] rounded-xl px-4 py-2.5 focus:outline-none focus:border-[var(--store-primary)]"
                      />
                      <input
                        type="text"
                        placeholder={t('product.reviewPlaceholder')}
                        required
                        value={newReview.comment}
                        onChange={e => setNewReview({ ...newReview, comment: e.target.value })}
                        className="w-full bg-[var(--store-bg)] border border-[var(--store-border)] text-sm text-[var(--store-text)] rounded-xl px-4 py-2.5 focus:outline-none focus:border-[var(--store-primary)]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isSubmittingReview}
                      className="px-6 py-2.5 bg-[var(--store-primary)] text-[var(--store-bg)] font-bold rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50 text-sm cursor-pointer"
                    >
                      {isSubmittingReview ? t('product.submittingReview') : t('product.submitReview')}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        ) : null
      ) : (
        <div className="mt-10 bg-[var(--store-card)] border border-[var(--store-border)] rounded-3xl p-6 sm:p-8 space-y-6 shadow-sm">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-lg sm:text-xl font-black text-[var(--store-text)] flex items-center gap-2">
              <Star className="w-5 h-5 sm:w-6 sm:h-6 text-amber-400 fill-amber-400" />
              {t('product.reviewsTitle')} ({reviews.length})
            </h2>
            {user && !showReviewForm && !reviewSubmitted && (
              <button
                type="button"
                onClick={() => setShowReviewForm(true)}
                className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                + {t('product.addReview')}
              </button>
            )}
          </div>

          {reviewSubmitted && (
            <div className="bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 p-4 rounded-xl flex items-center gap-3 font-bold text-sm">
              <Check className="w-5 h-5" />
              {t('product.reviewSubmitted')}
            </div>
          )}

          {user && showReviewForm && !reviewSubmitted && (
            <form onSubmit={submitReview} className="bg-[var(--store-bg)] border border-[var(--store-border)] p-5 rounded-2xl space-y-4">
              <h3 className="font-bold text-[var(--store-text)]">{t('product.addReview')}</h3>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    type="button"
                    key={star}
                    onClick={() => setNewReview({ ...newReview, rating: star })}
                    className="focus:outline-none transition-transform hover:scale-110"
                  >
                    <Star className={`w-6 h-6 ${star <= newReview.rating ? 'fill-amber-400 text-amber-400' : 'text-[var(--store-border)]'}`} />
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  placeholder={t('product.yourName')}
                  required
                  value={newReview.name}
                  onChange={e => setNewReview({ ...newReview, name: e.target.value })}
                  className="w-full bg-[var(--store-card)] border border-[var(--store-border)] text-sm text-[var(--store-text)] rounded-xl px-4 py-2.5 focus:outline-none focus:border-[var(--store-primary)]"
                />
                <input
                  type="text"
                  placeholder={t('product.reviewPlaceholder')}
                  required
                  value={newReview.comment}
                  onChange={e => setNewReview({ ...newReview, comment: e.target.value })}
                  className="w-full bg-[var(--store-card)] border border-[var(--store-border)] text-sm text-[var(--store-text)] rounded-xl px-4 py-2.5 focus:outline-none focus:border-[var(--store-primary)]"
                />
              </div>
              <button
                type="submit"
                disabled={isSubmittingReview}
                className="px-6 py-2.5 bg-[var(--store-primary)] text-[var(--store-bg)] font-bold rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50 text-sm cursor-pointer"
              >
                {isSubmittingReview ? t('product.submittingReview') : t('product.submitReview')}
              </button>
            </form>
          )}

          {/* Reviews List */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {reviews.map((r, i) => {
              const customerFallback = lang === 'ar' ? 'مستخدم' : lang === 'fr' ? 'Client' : 'Customer';
              const reviewerName = r.userName || r.customerName || customerFallback;
              const isVerifiedOrder = Boolean(r.orderId || r.verifiedPurchase || r.isVerified);
              return (
                <div key={r.id || i} className="bg-[var(--store-bg)] border border-[var(--store-border)] p-5 rounded-2xl space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-slate-800 border-2 border-emerald-500 overflow-hidden shrink-0">
                        <img src={`https://ui-avatars.com/api/?name=${encodeURIComponent(reviewerName)}&background=10b981&color=fff&size=128`} alt="avatar" className="w-full h-full object-cover" />
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-[var(--store-text)]">{reviewerName}</h4>
                        {isVerifiedOrder && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-500">
                            ✓ {lang === 'ar' ? 'مشتري موثّق' : lang === 'fr' ? 'Acheteur vérifié' : 'Verified Buyer'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 text-amber-400">
                    {[1,2,3,4,5].map(star => (
                      <Star key={star} className={`w-3.5 h-3.5 ${star <= r.rating ? 'fill-current' : 'text-[var(--store-border)]'}`} />
                    ))}
                  </div>
                  <p className="text-sm text-[var(--store-text-muted)] font-medium leading-relaxed">
                    &quot;{r.comment}&quot;
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── FAQ ACCORDION SECTION ── */}
      <div className="mt-12 space-y-4">
        <h2 className="text-lg sm:text-2xl font-black text-[var(--store-text)]">
          {lang === 'ar' ? 'الأسئلة الشائعة' : lang === 'fr' ? 'Questions fréquentes' : 'Frequently Asked Questions'}
        </h2>
        <div className="rounded-2xl border border-[var(--store-border)] bg-[var(--store-card)] divide-y divide-[var(--store-border)] overflow-hidden shadow-sm">
          {faqItems.map((item, idx) => {
            const isOpen = openFaqIndex === idx;
            return (
              <div key={idx} className="transition-colors">
                <button
                  type="button"
                  onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between gap-4 px-5 py-4 text-start hover:bg-[var(--store-hover)]/50 transition-colors cursor-pointer"
                >
                  <span className="text-sm sm:text-base font-bold text-[var(--store-text)] leading-snug">
                    {item.q}
                  </span>
                  <ChevronDown className={`w-4 h-4 text-[var(--store-text-muted)] shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 -mt-1 text-xs sm:text-sm text-[var(--store-text-muted)] leading-relaxed whitespace-pre-line">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ── RELATED PRODUCTS SECTION ── */}
      {relatedProducts.length > 0 && (
        <div className="mt-10 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-black text-[var(--store-text)]">
              {lang === 'ar' ? 'منتجات ذات صلة' : lang === 'fr' ? 'Produits similaires' : 'Related Products'}
            </h2>
            {product.category && (
              <Link
                href={`/?tab=${product.category}`}
                className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
              >
                {lang === 'ar' ? 'عرض الكل' : lang === 'fr' ? 'Voir tout' : 'View all'}
              </Link>
            )}
          </div>

          <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5 overflow-x-auto sm:overflow-visible pb-2 sm:pb-0 snap-x snap-mandatory no-scrollbar">
            {relatedProducts.map((rp) => {
              const rpImg = (rp.imageUrl || rp.image || (rp.images && rp.images[0]) || '').replace(/^"+|"+$/g, '');
              const rpPrice = rp.variants && rp.variants.length > 0
                ? Math.min(...rp.variants.map((v) => v.price))
                : rp.price;
              const rpDiscount = rp.originalPrice && rp.originalPrice > rpPrice
                ? Math.round(((rp.originalPrice - rpPrice) / rp.originalPrice) * 100)
                : 0;
              const rpOutOfStock = Boolean(
                rp.status === 'out_of_stock' ||
                (rp.stockType === 'numeric'
                  ? (!rp.unlimitedStock && typeof rp.stock === 'number' && rp.stock <= 0)
                  : (rp.stockLinks && Array.isArray(rp.stockLinks) ? rp.stockLinks.length === 0 : typeof rp.stock === 'number' && rp.stock <= 0))
              );
              return (
                <Link
                  key={rp.id}
                  href={`/product/${rp.id}`}
                  className={`min-w-[68%] sm:min-w-0 snap-start bg-[var(--store-card)] border border-[var(--store-border)] rounded-2xl p-3 flex flex-col justify-between gap-2.5 transition-all shadow-2xs group ${rpOutOfStock ? 'hover:border-rose-500/40' : 'hover:border-emerald-500/50'}`}
                >
                  <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-[var(--store-bg)] flex items-center justify-center">
                    {rpImg && (
                      <img
                        src={rpImg}
                        alt={getLocalizedProductField(rp, 'name', lang)}
                        className={`w-full h-full object-contain p-1.5 transition-transform duration-300 ${rpOutOfStock ? 'grayscale opacity-80' : 'group-hover:scale-105'}`}
                      />
                    )}
                    {rpOutOfStock && (
                      <div className="absolute inset-0 bg-black/25 flex items-center justify-center z-10 pointer-events-none">
                        <span className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-black shadow-md border border-white/20">
                          {t('product.outOfStock')}
                        </span>
                      </div>
                    )}
                    {rpDiscount > 0 && (
                      <span className="absolute top-2 right-2 bg-red-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full">
                        -{rpDiscount}%
                      </span>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-xs sm:text-sm font-bold text-[var(--store-text)] line-clamp-2 leading-snug">
                      {getLocalizedProductField(rp, 'name', lang)}
                    </h3>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-black text-emerald-600 dark:text-white tabular-nums">
                        {Number(rpPrice || 0).toLocaleString('en-US')} {t('common.currency')}
                      </span>
                      {rp.originalPrice && rp.originalPrice > rpPrice && (
                        <span className="text-[11px] text-[var(--store-text-muted)] line-through tabular-nums">
                          {rp.originalPrice.toLocaleString('en-US')}
                        </span>
                      )}
                    </div>
                    <div className="pt-1">
                      <span className="block w-full py-1.5 rounded-xl bg-emerald-500/10 group-hover:bg-emerald-500 text-emerald-600 dark:text-emerald-400 group-hover:text-slate-950 font-black text-[11px] text-center transition-colors border border-emerald-500/25">
                        {rp.status === 'out_of_stock'
                          ? t('product.outOfStock')
                          : (lang === 'ar' ? 'عرض الباقة' : lang === 'fr' ? 'Voir l’offre' : 'View Offer')}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* ── MOBILE STICKY BUY BAR (above bottom nav, hidden while main CTA is visible) ── */}
      {!isMainCtaVisible && !isImagePreviewOpen && (
        <div className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] inset-x-3 z-40 md:hidden bg-[var(--store-card)]/95 backdrop-blur-xl border border-[var(--store-border)] rounded-2xl p-2.5 shadow-2xl flex items-center justify-between gap-3">
          <div className="flex flex-col min-w-0">
            <span className="text-[10px] text-[var(--store-text-muted)] font-bold truncate">
              {selectedVariant ? localizeOptionText(getLocalizedVariantField(selectedVariant, 'name', lang) || formatOptionLabel(selectedVariant.name, product.name), lang) : localizedProductName}
            </span>
            <span className="text-base font-black text-emerald-600 dark:text-white tabular-nums leading-tight">
              {finalDisplayPrice.toLocaleString('en-US')} {t('common.currency')}
            </span>
          </div>
          <Link
            href={checkoutHref}
            onClick={handleCheckoutClick}
            className={`px-4 py-2.5 rounded-xl font-black text-xs text-white flex items-center gap-1.5 shrink-0 shadow-md ${
              isOutOfStock
                ? 'bg-red-600 pointer-events-none opacity-90'
                : 'chargily-btn'
            }`}
            aria-disabled={isOutOfStock}
          >
            {isOutOfStock ? <Ban className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
            <span>{isOutOfStock ? t('product.outOfStock') : t('product.buyAndPay')}</span>
          </Link>
        </div>
      )}
    </div>
  );
}
