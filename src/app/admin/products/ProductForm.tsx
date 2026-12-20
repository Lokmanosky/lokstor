'use client';

import { useState, useEffect, ChangeEvent } from 'react';
import { useRouter } from 'next/navigation';
import { db } from '@/lib/firebase';
import { doc, getDoc, setDoc, addDoc, collection, onSnapshot } from 'firebase/firestore';
import { Product, ProductVariant, GameFieldRequirement } from '@/types';
import { Save, ArrowRight, Upload, Loader2, X, Plus, Trash2, Sparkles, Gamepad2, Layers, ImageIcon, KeyRound, DollarSign, RefreshCw, Coins, ChevronUp, ChevronDown } from 'lucide-react';
import { logAdminActivity } from '@/lib/admin-logger';
import { useStoreSettings } from '@/lib/store-settings';
import { compressImageToWebP } from '@/lib/image-compress';

interface ProductFormProps {
  productId?: string;
}

export default function ProductForm({ productId }: ProductFormProps) {
  const router = useRouter();
  const isEdit = !!productId;
  const settings = useStoreSettings();

  const [loading, setLoading] = useState(isEdit);
  const [initialProduct, setInitialProduct] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveToast, setSaveToast] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);
  const [compressNotice, setCompressNotice] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [error, setError] = useState('');

  const [form, setForm] = useState<Partial<Product>>({
    name: '',
    description: '',
    price: '' as any,
    priceUsd: '' as any,
    dollarRate: 250,
    originalPrice: undefined,
    originalPriceUsd: undefined,
    currency: 'dzd',
    imageUrl: '',
    image: '',
    category: '',
    priceUnspecified: false,
    status: 'published',
    stock: 0,
    stockLinks: [],
    fileUrl: '',
    fileType: '',
    telegramLink: '',
    hasWarranty: false,
    warrantyText: '',
    features: [],
  });

  // Each stockLink item is its own string — completely isolated
  const [stockMode, setStockMode] = useState<'numeric' | 'units'>('numeric');
  const [numericStock, setNumericStock] = useState<number>(50);
  const [isUnlimitedStock, setIsUnlimitedStock] = useState<boolean>(true);
  const [stockItems, setStockItems] = useState<string[]>(['']);
  const [featuresText, setFeaturesText] = useState('');

  // ── Product Variants / Bundles (باقات الشحن والأنواع) ───────────────────
  const [hasVariants, setHasVariants] = useState(false);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [requiresCustomerInfo, setRequiresCustomerInfo] = useState<boolean>(false);
  const [requiredFields, setRequiredFields] = useState<GameFieldRequirement[]>([]);
  // Dollar pricing toggle: locked/hidden by default for new products until explicitly enabled
  const [enableUsdPricing, setEnableUsdPricing] = useState<boolean>(false);
  // Per-product custom FAQs (الأسئلة الشائعة للمنتج)
  const [faqs, setFaqs] = useState<{ question: string; answer: string }[]>([]);
  // Store categories synced live from Firestore storeCategories
  const [storeCats, setStoreCats] = useState<{ id: string; name: string; slug: string; sortOrder?: number }[]>([]);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'storeCategories'), snap => {
      const list: { id: string; name: string; slug: string; sortOrder?: number }[] = [];
      snap.forEach(d => list.push({ id: d.id, ...(d.data() as any) }));
      list.sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
      setStoreCats(list);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!isEdit || !productId) { setLoading(false); return; }
    getDoc(doc(db, 'products', productId)).then(async snap => {
      if (snap.exists()) {
        const data = snap.data() as Product;
        const cleanImage = ((data.imageUrl || data.image || '') as string).replace(/^"+|"+$/g, '').trim();
        
        let links: string[] = [];
        try {
          const unitsSnap = await getDoc(doc(db, 'productUnits', productId));
          if (unitsSnap.exists()) {
            const uData = unitsSnap.data();
            links = uData.stockLinks || [];
            data.fileUrl = uData.fileUrl || data.fileUrl; // Fallback to data.fileUrl just in case
          }
        } catch (e) {
          console.error("Failed to fetch productUnits", e);
        }

        const loadedDollarRate = Number(data.dollarRate || settings.dollarRate || 250);
        const loadedPrice = (data.price !== undefined && data.price !== null && data.price !== 0) ? data.price : ('' as any);
        const rawUsd = data.priceUsd !== undefined 
          ? Number(data.priceUsd) 
          : (data.price ? Math.round((data.price / loadedDollarRate) * 100) / 100 : 0);
        const loadedPriceUsd = (rawUsd && rawUsd > 0) ? rawUsd : ('' as any);
        const loadedOrigUsd = data.originalPriceUsd !== undefined 
          ? Number(data.originalPriceUsd) 
          : (data.originalPrice ? Math.round((data.originalPrice / loadedDollarRate) * 100) / 100 : undefined);

        setInitialProduct({
          ...data,
          price: loadedPrice,
          dollarRate: loadedDollarRate,
          priceUsd: loadedPriceUsd,
          originalPriceUsd: loadedOrigUsd,
        });

        setForm({
          ...data,
          id: snap.id,
          price: loadedPrice,
          imageUrl: cleanImage,
          image: cleanImage,
          dollarRate: loadedDollarRate,
          priceUsd: loadedPriceUsd,
          originalPriceUsd: loadedOrigUsd,
        });

        const loadedImages: string[] = (data.images && Array.isArray(data.images) && data.images.length > 0)
          ? data.images.map((img: string) => (img || '').replace(/^"+|"+$/g, '').trim()).filter(Boolean)
          : (cleanImage ? [cleanImage] : []);
        setImages(loadedImages);
        
        setStockItems(links.length > 0 ? links : ['']);
        setFeaturesText((data.features || []).join('\n'));
        if (data.hasVariants || (data.variants && data.variants.length > 0)) {
          setHasVariants(true);
          const mappedVariants = (data.variants || []).map(v => ({
            ...v,
            priceUsd: v.priceUsd !== undefined 
              ? Number(v.priceUsd) 
              : (v.price ? Math.round((v.price / loadedDollarRate) * 100) / 100 : 0),
            originalPriceUsd: v.originalPriceUsd !== undefined 
              ? Number(v.originalPriceUsd) 
              : (v.originalPrice ? Math.round((v.originalPrice / loadedDollarRate) * 100) / 100 : undefined),
          }));
          setVariants(mappedVariants);
        }
        if (data.requiresCustomerInfo !== undefined) {
          setRequiresCustomerInfo(Boolean(data.requiresCustomerInfo));
        } else if (data.requiredFields && data.requiredFields.length > 0) {
          setRequiresCustomerInfo(true);
        } else {
          setRequiresCustomerInfo(false);
        }

        if (data.enableUsdPricing !== undefined) {
          setEnableUsdPricing(Boolean(data.enableUsdPricing));
        } else if ((data.priceUsd && Number(data.priceUsd) > 0) || (data.variants && data.variants.some(v => v.priceUsd && Number(v.priceUsd) > 0))) {
          setEnableUsdPricing(true);
        } else {
          setEnableUsdPricing(false);
        }

        if (data.requiredFields && data.requiredFields.length > 0) {
          setRequiredFields(data.requiredFields || []);
        } else {
          setRequiredFields([]);
        }
        setFaqs(Array.isArray(data.faqs) ? data.faqs : []);

        // Initialize stock mode & unlimitedStock correctly
        if (data.stockType === 'units') {
          setStockMode('units');
          setIsUnlimitedStock(false);
          setStockItems(links && links.length > 0 ? links : ['']);
        } else if (data.stockType === 'numeric' || Boolean(data.unlimitedStock)) {
          setStockMode('numeric');
          setIsUnlimitedStock(Boolean(data.unlimitedStock || (typeof data.stock === 'number' && data.stock >= 99999)));
          setNumericStock(typeof data.stock === 'number' && data.stock < 99999 ? data.stock : 50);
        } else {
          // Legacy products fallback
          if (links && links.length > 0) {
            setStockMode('units');
            setIsUnlimitedStock(false);
            setStockItems(links);
          } else {
            setStockMode('numeric');
            setIsUnlimitedStock(false);
            setNumericStock(typeof data.stock === 'number' ? data.stock : 0);
          }
        }
      }
      setLoading(false);
    }).catch(err => {
      console.error(err);
      setError('فشل جلب بيانات المنتج');
      setLoading(false);
    });
  }, [productId, isEdit]);

  // Synchronize default dollar rate from store settings when creating a new product
  useEffect(() => {
    if (!isEdit && settings.dollarRate && (!form.dollarRate || form.dollarRate === 250)) {
      setForm(prev => ({ ...prev, dollarRate: settings.dollarRate }));
    }
  }, [settings.dollarRate, isEdit]);

  const currentDollarRate = Number(form.dollarRate || settings.dollarRate || 250);

  // When admin edits the Dollar Exchange Rate (سعر صرف الدولار: مثلا 250 د.ج)
  const handleDollarRateChange = (newRate: number) => {
    const safeRate = newRate > 0 ? newRate : 1;
    setForm(prev => {
      const prevPriceNum = prev.price ? Number(prev.price) : 0;
      const currentUsd = (prev.priceUsd && Number(prev.priceUsd) > 0)
        ? Number(prev.priceUsd) 
        : (prevPriceNum > 0 ? Math.round((prevPriceNum / safeRate) * 100) / 100 : ('' as any));
      const newDzd = (currentUsd && Number(currentUsd) > 0) 
        ? Math.round(Number(currentUsd) * safeRate) 
        : (prevPriceNum > 0 ? prevPriceNum : ('' as any));
      const newOrigDzd = prev.originalPriceUsd ? Math.round(prev.originalPriceUsd * safeRate) : prev.originalPrice;
      return {
        ...prev,
        dollarRate: safeRate,
        price: newDzd,
        priceUsd: currentUsd,
        originalPrice: newOrigDzd,
      };
    });
  };

  // When admin edits price in DZD (د.ج)
  const handleDzdPriceChange = (val: string | number) => {
    if (val === '' || val === undefined || val === null) {
      setForm(prev => ({
        ...prev,
        price: '' as any,
        priceUsd: '' as any,
      }));
      return;
    }
    const dzd = Number(val);
    if (isNaN(dzd)) return;
    const rate = currentDollarRate > 0 ? currentDollarRate : 250;
    const usd = dzd > 0 ? Math.round((dzd / rate) * 100) / 100 : ('' as any);
    setForm(prev => ({
      ...prev,
      price: dzd > 0 ? dzd : ('' as any),
      priceUsd: usd,
    }));
  };

  // When admin edits price in USD ($)
  const handleUsdPriceChange = (val: string | number) => {
    if (val === '' || val === undefined || val === null) {
      setForm(prev => ({
        ...prev,
        price: '' as any,
        priceUsd: '' as any,
      }));
      return;
    }
    const usd = Number(val);
    if (isNaN(usd)) return;
    const rate = currentDollarRate > 0 ? currentDollarRate : 250;
    const dzd = usd > 0 ? Math.round(usd * rate) : ('' as any);
    setForm(prev => ({
      ...prev,
      price: dzd,
      priceUsd: usd > 0 ? usd : ('' as any),
    }));
  };

  // When admin edits original price in DZD
  const handleOriginalDzdChange = (origDzd?: number) => {
    const rate = currentDollarRate > 0 ? currentDollarRate : 250;
    const origUsd = origDzd && origDzd > 0 ? Math.round((origDzd / rate) * 100) / 100 : undefined;
    setForm(prev => ({
      ...prev,
      originalPrice: origDzd,
      originalPriceUsd: origUsd,
    }));
  };

  // When admin edits original price in USD
  const handleOriginalUsdChange = (origUsd?: number) => {
    const rate = currentDollarRate > 0 ? currentDollarRate : 250;
    const origDzd = origUsd && origUsd > 0 ? Math.round(origUsd * rate) : undefined;
    setForm(prev => ({
      ...prev,
      originalPrice: origDzd,
      originalPriceUsd: origUsd,
    }));
  };

  // Variant price conversions
  const handleVariantPriceDzdChange = (index: number, val: string | number) => {
    if (val === '' || val === undefined || val === null) {
      setVariants(prev => {
        const copy = [...prev];
        copy[index] = { ...copy[index], price: '' as any, priceUsd: '' as any };
        return copy;
      });
      return;
    }
    const dzd = Number(val);
    if (isNaN(dzd)) return;
    const rate = currentDollarRate > 0 ? currentDollarRate : 250;
    const usd = dzd > 0 ? Math.round((dzd / rate) * 100) / 100 : ('' as any);
    setVariants(prev => {
      const copy = [...prev];
      copy[index] = { ...copy[index], price: dzd > 0 ? dzd : ('' as any), priceUsd: usd };
      return copy;
    });
  };

  const handleVariantPriceUsdChange = (index: number, val: string | number) => {
    if (val === '' || val === undefined || val === null) {
      setVariants(prev => {
        const copy = [...prev];
        copy[index] = { ...copy[index], price: '' as any, priceUsd: '' as any };
        return copy;
      });
      return;
    }
    const usd = Number(val);
    if (isNaN(usd)) return;
    const rate = currentDollarRate > 0 ? currentDollarRate : 250;
    const dzd = usd > 0 ? Math.round(usd * rate) : ('' as any);
    setVariants(prev => {
      const copy = [...prev];
      copy[index] = { ...copy[index], price: dzd, priceUsd: usd > 0 ? usd : ('' as any) };
      return copy;
    });
  };

  const handleVariantOriginalPriceDzdChange = (index: number, origDzd?: number) => {
    const rate = currentDollarRate > 0 ? currentDollarRate : 250;
    const origUsd = origDzd && origDzd > 0 ? Math.round((origDzd / rate) * 100) / 100 : undefined;
    setVariants(prev => {
      const copy = [...prev];
      copy[index] = { ...copy[index], originalPrice: origDzd, originalPriceUsd: origUsd };
      return copy;
    });
  };

  // Bulk recalculate all variants to match current dollar rate
  const recalculateVariantsByDollarRate = () => {
    const rate = currentDollarRate > 0 ? currentDollarRate : 250;
    setVariants(prev => prev.map(v => {
      const usd = v.priceUsd && v.priceUsd > 0 ? v.priceUsd : (v.price ? Math.round((v.price / rate) * 100) / 100 : 0);
      const newDzd = Math.round(usd * rate);
      const origUsd = v.originalPriceUsd || (v.originalPrice ? Math.round((v.originalPrice / rate) * 100) / 100 : undefined);
      const newOrigDzd = origUsd ? Math.round(origUsd * rate) : undefined;
      return {
        ...v,
        price: newDzd,
        priceUsd: usd,
        originalPrice: newOrigDzd,
        originalPriceUsd: origUsd,
      };
    }));
  };

  const set = (field: keyof Product, value: any) =>
    setForm(prev => ({ ...prev, [field]: value }));

  // ── stockItems helpers ──────────────────────────────────────────────────────
  const addStockItem = () => setStockItems(prev => [...prev, '']);

  const removeStockItem = (idx: number) =>
    setStockItems(prev => prev.filter((_, i) => i !== idx));

  const updateStockItem = (idx: number, value: string) =>
    setStockItems(prev => prev.map((item, i) => i === idx ? value : item));

  // ── Image upload: compress with canvas, store multiple images in Firestore ──
  const compressImageFile = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          try {
            const canvas = document.createElement('canvas');
            let { width, height } = img;
            const maxDim = 1000;

            if (width > maxDim || height > maxDim) {
              if (width > height) {
                height = Math.round((height * maxDim) / width);
                width = maxDim;
              } else {
                width = Math.round((width * maxDim) / height);
                height = maxDim;
              }
            }

            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(img, 0, 0, width, height);
              const base64 = canvas.toDataURL('image/jpeg', 0.82);
              resolve(base64);
            } else {
              resolve(event.target?.result as string);
            }
          } catch {
            resolve(event.target?.result as string);
          }
        };
        img.onerror = () => reject(new Error('فشل معالجة ملف الصورة'));
        img.src = event.target?.result as string;
      };
      reader.onerror = () => reject(new Error('فشل قراءة ملف الصورة'));
      reader.readAsDataURL(file);
    });
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setImageUploading(true);
    setError('');

    try {
      const processed: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        let uploadedUrl = '';

        // 1. Upload original image directly without compression to preserve full quality
        try {
          const fd = new FormData();
          fd.append('image', file);
          const res = await fetch('/api/admin/upload-image', {
            method: 'POST',
            body: fd,
          });
          const data = await res.json();
          if (data.success && data.url) {
            uploadedUrl = data.url;
            setCompressNotice('تم رفع الصورة بجودتها الأصلية الكاملة');
          }
        } catch (uploadErr) {
          console.warn('Upload API failed, falling back:', uploadErr);
        }

        // 2. If upload succeeded, use the URL; otherwise fallback to local compressed base64
        if (uploadedUrl) {
          processed.push(uploadedUrl);
        } else {
          const b64 = await compressImageFile(file);
          if (b64) processed.push(b64);
        }
      }
      setImages(prev => {
        const next = [...prev, ...processed];
        if (next.length > 0) {
          set('imageUrl', next[0]);
          set('image', next[0]);
        }
        return next;
      });
    } catch (err: any) {
      setError(err?.message || 'حدث خطأ أثناء رفع الصور');
    } finally {
      setImageUploading(false);
      e.target.value = '';
    }
  };

  const handleAddImageUrl = () => {
    const trimmed = newImageUrl.trim().replace(/^"+|"+$/g, '');
    if (!trimmed) return;
    setImages(prev => {
      const next = [...prev, trimmed];
      if (next.length === 1) {
        set('imageUrl', next[0]);
        set('image', next[0]);
      }
      return next;
    });
    setNewImageUrl('');
  };

  const handleRemoveImage = (index: number) => {
    setImages(prev => {
      const next = prev.filter((_, i) => i !== index);
      set('imageUrl', next[0] || '');
      set('image', next[0] || '');
      return next;
    });
  };

  const handleSetPrimaryImage = (index: number) => {
    if (index === 0) return;
    setImages(prev => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.unshift(item);
      set('imageUrl', next[0]);
      set('image', next[0]);
      return next;
    });
  };

  const handleMoveImage = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= images.length) return;
    setImages(prev => {
      const next = [...prev];
      const [item] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, item);
      set('imageUrl', next[0] || '');
      set('image', next[0] || '');
      return next;
    });
  };
// ── Variant & Game Requirement Helpers ─────────────────────────────────────
  const addVariant = () => {
    setVariants(prev => [
      ...prev,
      {
        id: 'var_' + Date.now() + Math.random().toString(36).substr(2, 4),
        name: '',
        price: '' as any,
        priceUsd: '' as any,
        image: '/images/game-coin.jpg',
      }
    ]);
  };

  const updateVariant = (index: number, field: keyof ProductVariant, value: any) => {
    setVariants(prev => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  const removeVariant = (index: number) => {
    setVariants(prev => prev.filter((_, i) => i !== index));
  };

  const moveVariant = (index: number, direction: 'up' | 'down') => {
    setVariants(prev => {
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(targetIndex, 0, item);
      return copy;
    });
  };

  // Upload and compress variant icon from local PC
  const handleVariantIconUpload = async (index: number, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // 1. Compress to WebP automatically then upload to ImgBB
    try {
      const optimizedFile = await compressImageToWebP(file, 512, 0.85);
      const fd = new FormData();
      fd.append('image', optimizedFile);
      const res = await fetch('/api/admin/upload-image', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (data.success && data.url) {
        updateVariant(index, 'image', data.url);
        e.target.value = '';
        return;
      }
    } catch (uploadErr) {
      console.warn('Variant icon upload API failed, falling back:', uploadErr);
    }

    // 2. Fallback to local canvas compression
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const maxDim = 140; // Crisp icon size
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            const base64 = canvas.toDataURL('image/png');
            updateVariant(index, 'image', base64);
          } else {
            updateVariant(index, 'image', event.target?.result as string);
          }
        } catch {
          updateVariant(index, 'image', event.target?.result as string);
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Quick Preset Templates
  const applyPresetTemplate = (type: 'cod' | 'pubg' | 'freefire' | 'chatgpt') => {
    const rate = currentDollarRate > 0 ? currentDollarRate : 250;
    if (type === 'chatgpt') {
      setRequiresCustomerInfo(true);
      setHasVariants(true);
      set('name', form.name || 'تفعيل اشتراك رسمي على حسابك (Email & Password)');
      set('category', 'اشتراكات وخدمات رقمية');
      setStockMode('numeric');
      setIsUnlimitedStock(true);
      setVariants([
        { id: 'sub_1m', name: 'اشتراك شهر واحد (1 Month)', price: 3500, priceUsd: Math.round((3500 / rate) * 100) / 100 },
        { id: 'sub_3m', name: 'اشتراك 3 أشهر (3 Months)', price: 9900, priceUsd: Math.round((9900 / rate) * 100) / 100 },
        { id: 'sub_1y', name: 'اشتراك سنة كاملة (1 Year)', price: 29000, priceUsd: Math.round((29000 / rate) * 100) / 100 },
      ]);
      setRequiredFields([
        { id: 'game_email', label: 'البريد الإلكتروني للحساب (Email)', placeholder: 'أدخل بريد حسابك المراد تفعيله', required: true, type: 'text' },
        { id: 'game_password', label: 'كلمة مرور الحساب (Password)', placeholder: 'أدخل كلمة مرور الحساب للتفعيل', required: true, type: 'password' },
      ]);
      return;
    }
    setHasVariants(true);
    if (type === 'cod') {
      setRequiresCustomerInfo(true);
      set('name', form.name || 'شحن نقاط Call of Duty عبر الحساب - COD Mobile CP');
      set('category', 'شحن ألعاب');
      setVariants([
        { id: 'cod_80', name: '80 CP', price: 290, priceUsd: Math.round((290 / rate) * 100) / 100, image: '/images/game-coin.jpg' },
        { id: 'cod_420', name: '420 CP', price: 1390, priceUsd: Math.round((1390 / rate) * 100) / 100, image: '/images/game-coin.jpg' },
        { id: 'cod_880', name: '880 CP', price: 2690, priceUsd: Math.round((2690 / rate) * 100) / 100, image: '/images/game-coin.jpg' },
        { id: 'cod_2400', name: '2400 CP', price: 6790, priceUsd: Math.round((6790 / rate) * 100) / 100, image: '/images/game-coin.jpg' },
        { id: 'cod_5000', name: '5000 CP', price: 13990, priceUsd: Math.round((13990 / rate) * 100) / 100, image: '/images/game-coin.jpg' },
        { id: 'cod_10800', name: '10800 CP', price: 29500, priceUsd: Math.round((29500 / rate) * 100) / 100, image: '/images/game-coin.jpg' },
        { id: 'cod_pass_w', name: 'تذكرة الإمداد الأسبوعية', price: 290, priceUsd: Math.round((290 / rate) * 100) / 100, image: '/images/game-coin.jpg' },
        { id: 'cod_pass_m', name: 'تذكرة الإمداد الشهرية', price: 990, priceUsd: Math.round((990 / rate) * 100) / 100, image: '/images/game-coin.jpg' },
      ]);
      setRequiredFields([
        { id: 'game_email', label: 'البريد الإلكتروني للعبة (Call Of Duty / Activision)', placeholder: 'أدخل بريد الحساب', required: true, type: 'text' },
        { id: 'game_password', label: 'كلمة المرور (Password)', placeholder: 'أدخل كلمة مرور الحساب', required: true, type: 'password' },
      ]);
    } else if (type === 'pubg') {
      setRequiresCustomerInfo(true);
      set('name', form.name || 'شحن شدات ببجي موبايل - PUBG Mobile UC');
      set('category', 'شحن ألعاب');
      setVariants([
        { id: 'pubg_60', name: '60 UC', price: 250, priceUsd: Math.round((250 / rate) * 100) / 100, image: '/images/game-coin.jpg' },
        { id: 'pubg_325', name: '325 UC', price: 1190, priceUsd: Math.round((1190 / rate) * 100) / 100, image: '/images/game-coin.jpg' },
        { id: 'pubg_660', name: '660 UC', price: 2350, priceUsd: Math.round((2350 / rate) * 100) / 100, image: '/images/game-coin.jpg' },
        { id: 'pubg_1800', name: '1800 UC', price: 6100, priceUsd: Math.round((6100 / rate) * 100) / 100, image: '/images/game-coin.jpg' },
        { id: 'pubg_3850', name: '3850 UC', price: 12500, priceUsd: Math.round((12500 / rate) * 100) / 100, image: '/images/game-coin.jpg' },
        { id: 'pubg_8100', name: '8100 UC', price: 25900, priceUsd: Math.round((25900 / rate) * 100) / 100, image: '/images/game-coin.jpg' },
      ]);
      setRequiredFields([
        { id: 'player_id', label: 'معرف اللاعب (Player ID)', placeholder: 'مثال: 5123456789', required: true, type: 'text' },
      ]);
    } else if (type === 'freefire') {
      setRequiresCustomerInfo(true);
      set('name', form.name || 'شحن جواهر فري فاير - Free Fire Diamonds');
      set('category', 'شحن ألعاب');
      setVariants([
        { id: 'ff_100', name: '100 جوهرة 💎', price: 220, priceUsd: Math.round((220 / rate) * 100) / 100, image: '/images/game-gem.jpg' },
        { id: 'ff_310', name: '310 جوهرة 💎', price: 650, priceUsd: Math.round((650 / rate) * 100) / 100, image: '/images/game-gem.jpg' },
        { id: 'ff_520', name: '520 جوهرة 💎', price: 1080, priceUsd: Math.round((1080 / rate) * 100) / 100, image: '/images/game-gem.jpg' },
        { id: 'ff_1060', name: '1060 جوهرة 💎', price: 2150, priceUsd: Math.round((2150 / rate) * 100) / 100, image: '/images/game-gem.jpg' },
        { id: 'ff_2180', name: '2180 جوهرة 💎', price: 4290, priceUsd: Math.round((4290 / rate) * 100) / 100, image: '/images/game-gem.jpg' },
      ]);
      setRequiredFields([
        { id: 'player_id', label: 'معرف اللاعب (Player ID)', placeholder: 'مثال: 1234567890', required: true, type: 'text' },
      ]);
    }
  };

  const toggleReqField = (fieldId: string, label: string, placeholder: string, type: 'text' | 'password' = 'text') => {
    setRequiredFields(prev => {
      const exists = prev.some(f => f.id === fieldId);
      if (exists) {
        return prev.filter(f => f.id !== fieldId);
      } else {
        return [...prev, { id: fieldId, label, placeholder, required: true, type }];
      }
    });
  };

  const updateReqField = (index: number, updates: Partial<GameFieldRequirement>) => {
    setRequiredFields(prev => {
      const next = [...prev];
      next[index] = { ...next[index], ...updates };
      return next;
    });
  };

  const removeReqField = (index: number) => {
    setRequiredFields(prev => prev.filter((_, i) => i !== index));
  };

  const addCustomReqField = () => {
    const newId = 'custom_' + Date.now();
    setRequiredFields(prev => [
      ...prev,
      { id: newId, label: 'بيانات إضافية مطلوبة', placeholder: 'أدخل القيمة المطلوبة...', required: true, type: 'text' }
    ]);
  };

  // ── Save directly to Cloud Firestore Database ───────────────────────────────
  const handleSave = async () => {
    if (!form.name?.trim()) { setError('اسم المنتج مطلوب'); return; }
    if (!form.priceUnspecified && !hasVariants) {
      const priceNum = Number(form.price);
      if (!priceNum || priceNum < 0) {
        setError('يرجى تحديد سعر المنتج (د.ج)');
        return;
      }
    }

    setSaving(true);
    setError('');

    const features = featuresText.split('\n').map(s => s.trim()).filter(Boolean);
    const cleanImages = images.map(img => (img || '').replace(/^"+|"+$/g, '').trim()).filter(Boolean);
    const cleanImg = cleanImages[0] || ((form.imageUrl || form.image || '') as string).replace(/^"+|"+$/g, '').trim();

    const isNum = stockMode === 'numeric';
    const computedStock = isNum 
      ? (isUnlimitedStock ? 999999 : Number(numericStock !== undefined ? numericStock : 0))
      : stockItems.map(s => s.trim()).filter(Boolean).length;
    const finalStockLinks = isNum 
      ? [] 
      : stockItems.map(s => s.trim()).filter(Boolean);

    const activeRate = Number(form.dollarRate || settings.dollarRate || 250);
    const computedPrice = hasVariants && variants.length > 0 ? Number(variants[0].price || 0) : Number(form.price || 0);
    const computedPriceUsd = enableUsdPricing
      ? (hasVariants && variants.length > 0
          ? Number(variants[0].priceUsd !== undefined ? variants[0].priceUsd : (variants[0].price ? Math.round((variants[0].price / activeRate) * 100) / 100 : 0))
          : Number(form.priceUsd !== undefined ? form.priceUsd : (form.price ? Math.round((form.price / activeRate) * 100) / 100 : 0)))
      : undefined;

    const payload: Record<string, any> = {
      ...form,
      name: form.name.trim(),
      description: form.description || '',
      price: computedPrice,
      priceUsd: computedPriceUsd,
      dollarRate: activeRate,
      enableUsdPricing: Boolean(enableUsdPricing),
      priceUnspecified: Boolean(form.priceUnspecified),
      hasVariants: Boolean(hasVariants && variants.length > 0),
      variants: hasVariants ? variants.filter(v => v.name.trim()).map(v => ({
        ...v,
        price: Number(v.price || 0),
        priceUsd: enableUsdPricing 
          ? Number(v.priceUsd !== undefined ? v.priceUsd : (v.price ? Math.round((v.price / activeRate) * 100) / 100 : 0))
          : undefined,
        originalPrice: v.originalPrice ? Number(v.originalPrice) : undefined,
        originalPriceUsd: enableUsdPricing
          ? (v.originalPriceUsd !== undefined ? Number(v.originalPriceUsd) : (v.originalPrice ? Math.round((Number(v.originalPrice) / activeRate) * 100) / 100 : undefined))
          : undefined,
        ...(v.description?.trim() ? { description: v.description.trim() } : { description: '' }),
        hasWarranty: Boolean(v.hasWarranty),
        ...(v.warrantyText?.trim() ? { warrantyText: v.warrantyText.trim() } : { warrantyText: '' }),
        unlimitedStock: v.unlimitedStock !== undefined ? Boolean(v.unlimitedStock) : true,
        ...(v.unlimitedStock === false ? { stock: Math.max(0, Number(v.stock ?? 0)) } : {}),
      })) : [],
      requiresCustomerInfo: Boolean(requiresCustomerInfo),
      requiredFields: requiresCustomerInfo ? requiredFields.filter(f => f.label.trim()) : [],
      hasWarranty: Boolean(form.hasWarranty),
      showTypeBadge: Boolean(form.showTypeBadge),
      warrantyText: (form.warrantyText || '').trim(),
      faqs: faqs
        .filter(f => f.question.trim() && f.answer.trim())
        .map(f => ({ question: f.question.trim(), answer: f.answer.trim() })),
      currency: 'dzd',
      image: cleanImg,
      imageUrl: cleanImg,
      images: cleanImages.length > 0 ? cleanImages : (cleanImg ? [cleanImg] : []),
      stockType: stockMode,
      unlimitedStock: isNum ? Boolean(isUnlimitedStock) : false,
      stock: computedStock,
      features,
      updatedAt: Date.now(),
    };
    
    delete payload.imageUrl;

    if (form.originalPrice) {
      payload.originalPrice = Number(form.originalPrice);
      payload.originalPriceUsd = form.originalPriceUsd 
        ? Number(form.originalPriceUsd) 
        : Math.round((Number(form.originalPrice) / activeRate) * 100) / 100;
    } else {
      delete payload.originalPrice;
      delete payload.originalPriceUsd;
    }

    // Recursively remove any undefined values so Firestore never throws 'Unsupported field value: undefined'
    const sanitizeForFirestore = (obj: any): any => {
      if (Array.isArray(obj)) {
        return obj.map(sanitizeForFirestore).filter(v => v !== undefined);
      }
      if (obj !== null && typeof obj === 'object') {
        const cleaned: Record<string, any> = {};
        for (const [k, v] of Object.entries(obj)) {
          if (v !== undefined) {
            cleaned[k] = sanitizeForFirestore(v);
          }
        }
        return cleaned;
      }
      return obj;
    };

    const cleanPayload = sanitizeForFirestore(payload);

    const unitsPayload = {
      stockLinks: finalStockLinks,
      fileUrl: cleanPayload.fileUrl || null,
      updatedAt: Date.now(),
    };
    
    delete cleanPayload.fileUrl;
    delete cleanPayload.stockLinks;

    try {
      if (isEdit && productId) {
        await setDoc(doc(db, 'products', productId), { ...cleanPayload, createdAt: form.createdAt || Date.now() });
        await setDoc(doc(db, 'productUnits', productId), unitsPayload, { merge: true });

        // Calculate differences for activity logging
        const oldPrice = Number(initialProduct?.price ?? 0);
        const newPrice = Number(cleanPayload.price ?? 0);
        const priceChanged = oldPrice !== newPrice;

        const oldDollarRate = Number((initialProduct as any)?.dollarRate ?? 250);
        const newDollarRate = Number(cleanPayload.dollarRate ?? 250);
        const dollarRateChanged = oldDollarRate !== newDollarRate;

        const oldImages = initialProduct?.images || (initialProduct?.imageUrl ? [initialProduct.imageUrl] : []);
        const imagesChanged = JSON.stringify(oldImages) !== JSON.stringify(cleanImages);

        const changeDetails: string[] = [];
        if (priceChanged) changeDetails.push(`تغيير السعر: ${oldPrice} د.ج ➔ ${newPrice} د.ج`);
        if (dollarRateChanged) changeDetails.push(`تعديل سعر صرف الدولار: 1$ = ${oldDollarRate} د.ج ➔ 1$ = ${newDollarRate} د.ج`);
        if (cleanPayload.priceUsd) changeDetails.push(`السعر بالدولار: ${cleanPayload.priceUsd}$`);
        if (imagesChanged) changeDetails.push(`تحديث الصور (${cleanImages.length} صور)`);
        if (initialProduct?.name && initialProduct.name !== cleanPayload.name) {
          changeDetails.push(`تغيير الاسم إلى "${cleanPayload.name}"`);
        }
        if (initialProduct?.category !== cleanPayload.category) {
          changeDetails.push(`القسم: "${cleanPayload.category || 'عام'}"`);
        }
        if (initialProduct?.status !== cleanPayload.status) {
          changeDetails.push(`الحالة: "${cleanPayload.status}"`);
        }

        let actionType: 'price_change' | 'image_change' | 'update' = 'update';
        let logTitle = `تعديل منتج: ${cleanPayload.name}`;
        if (priceChanged || dollarRateChanged) {
          actionType = 'price_change';
          logTitle = `تغيير سعر: ${cleanPayload.name}`;
        } else if (imagesChanged) {
          actionType = 'image_change';
          logTitle = `تعديل صور: ${cleanPayload.name}`;
        }

        await logAdminActivity({
          category: 'products',
          actionType,
          title: logTitle,
          description: changeDetails.length > 0 ? changeDetails.join(' | ') : `تم حفظ تعديلات المنتج "${cleanPayload.name}"`,
          targetId: productId,
          targetName: cleanPayload.name,
          diff: {
            before: { price: oldPrice, dollarRate: oldDollarRate, name: initialProduct?.name, status: initialProduct?.status, category: initialProduct?.category },
            after: { price: newPrice, dollarRate: newDollarRate, name: cleanPayload.name, status: cleanPayload.status, category: cleanPayload.category },
          },
          metadata: { priceChanged, dollarRateChanged, imagesChanged, oldPrice, newPrice, oldDollarRate, newDollarRate, stockType: cleanPayload.stockType }
        });

        setInitialProduct({
          ...(cleanPayload as unknown as Product),
          id: productId,
          images: cleanImages,
        });
        setSaveToast(true);
        setTimeout(() => setSaveToast(false), 3500);
      } else {
        const newDocRef = await addDoc(collection(db, 'products'), { ...cleanPayload, createdAt: Date.now() });
        await setDoc(doc(db, 'productUnits', newDocRef.id), unitsPayload);

        await logAdminActivity({
          category: 'products',
          actionType: 'create',
          title: `إضافة منتج جديد: ${cleanPayload.name}`,
          description: `تمت إضافة منتج جديد باسم "${cleanPayload.name}" بسعر ${cleanPayload.price} د.ج (~${cleanPayload.priceUsd || 0}$) بسعر صرف (1$ = ${cleanPayload.dollarRate} د.ج) في قسم "${cleanPayload.category || 'عام'}" مع ${cleanImages.length} صورة`,
          targetId: newDocRef.id,
          targetName: cleanPayload.name,
          metadata: { price: cleanPayload.price, priceUsd: cleanPayload.priceUsd, dollarRate: cleanPayload.dollarRate, category: cleanPayload.category, imagesCount: cleanImages.length, stock: computedStock }
        });
        router.replace(`/admin/products/${newDocRef.id}/edit`);
      }
    } catch (err: any) {
      setError('فشل الحفظ في قاعدة البيانات: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-[var(--admin-primary)]" />
      </div>
    );
  }

  const labelCls = "block text-sm font-medium text-[var(--admin-text)] mb-1.5";
  const inputCls = "w-full px-3 py-2 rounded-md border border-[var(--admin-border)] bg-[var(--admin-bg)] text-[var(--admin-text)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--admin-primary)] placeholder:text-[var(--admin-text-muted)]";

  const filledCount = stockItems.filter(s => s.trim()).length;

  return (
    <div className="space-y-6">
      {saveToast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 bg-emerald-600 text-white px-5 py-3 rounded-xl shadow-2xl border border-emerald-400/40 text-sm font-bold animate-in fade-in slide-in-from-bottom duration-200">
          <span>✅ تم حفظ تعديلات المنتج بنجاح!</span>
          <button
            type="button"
            onClick={() => setSaveToast(false)}
            className="text-white/80 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {/* Header */}
      <div className="flex items-center gap-3">
        <button onClick={() => router.push('/admin/products')} className="text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]">
          <ArrowRight className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-xl font-semibold text-[var(--admin-text)]">{isEdit ? 'تعديل منتج' : 'إضافة منتج جديد'}</h1>
          <p className="text-sm text-[var(--admin-text-muted)] mt-0.5">{isEdit ? `رقم المنتج: ${productId}` : 'أدخل تفاصيل المنتج الجديد'}</p>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-md bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
          <X className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LEFT — Main Info */}
        <div className="lg:col-span-2 space-y-4">

          {/* Basic Info */}
          <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-md p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[var(--admin-text)] border-b border-[var(--admin-border)] pb-2">المعلومات الأساسية</h2>

            <div>
              <label className={labelCls}>اسم المنتج *</label>
              <input className={inputCls} value={form.name || ''} onChange={e => set('name', e.target.value)} placeholder="مثال: قالب سيرة ذاتية احترافي" />
            </div>

            <div>
              <label className={labelCls}>الوصف</label>
              <textarea className={inputCls + ' h-28 resize-none'} value={form.description || ''} onChange={e => set('description', e.target.value)} placeholder="وصف تفصيلي للمنتج..." />
            </div>

            {/* Multilingual Product Fields (English / Français) */}
            <details className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-bg)] p-3.5">
              <summary className="text-xs font-bold text-[var(--admin-text)] cursor-pointer select-none flex items-center gap-2">
                <span>🌐 ترجمة المنتج (English / Français) — اختياري</span>
              </summary>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3 pt-3 border-t border-[var(--admin-border)]">
                <div>
                  <label className={labelCls}>الاسم بالإنجليزية (English Name)</label>
                  <input className={inputCls} dir="ltr" value={form.nameEn || ''} onChange={e => set('nameEn', e.target.value)} placeholder="Product name in English..." />
                </div>
                <div>
                  <label className={labelCls}>الاسم بالفرنسية (Nom en français)</label>
                  <input className={inputCls} dir="ltr" value={form.nameFr || ''} onChange={e => set('nameFr', e.target.value)} placeholder="Nom du produit en français..." />
                </div>
                <div>
                  <label className={labelCls}>الوصف بالإنجليزية (English Description)</label>
                  <textarea className={inputCls + ' h-24 resize-y'} dir="ltr" value={form.descriptionEn || ''} onChange={e => set('descriptionEn', e.target.value)} placeholder="Detailed description in English..." />
                </div>
                <div>
                  <label className={labelCls}>الوصف بالفرنسية (Description en français)</label>
                  <textarea className={inputCls + ' h-24 resize-y'} dir="ltr" value={form.descriptionFr || ''} onChange={e => set('descriptionFr', e.target.value)} placeholder="Description détaillée en français..." />
                </div>
              </div>
            </details>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className={labelCls}>التصنيف</label>
                <select
                  className={inputCls}
                  value={form.category || ''}
                  onChange={e => {
                    const val = e.target.value;
                    const matched = storeCats.find(c => c.name === val || c.slug === val);
                    set('category', val);
                    if (matched) {
                      set('type', matched.slug);
                    }
                  }}
                >
                  <option value="">— بدون تصنيف —</option>
                  {storeCats.length > 0 ? (
                    <>
                      {storeCats.map(c => (
                        <option key={c.id} value={c.name}>{c.name}</option>
                      ))}
                      {form.category && !storeCats.some(c => c.name === form.category) && (
                        <option value={form.category}>{form.category}</option>
                      )}
                    </>
                  ) : (
                    <>
                      <option value="منتجات رقمية">منتجات رقمية</option>
                      <option value="اشتراكات">اشتراكات</option>
                      <option value="شحن ألعاب">شحن ألعاب</option>
                    </>
                  )}
                </select>
              </div>
              <div>
                <label className={labelCls}>الحالة</label>
                <select className={inputCls} value={form.status || 'published'} onChange={e => set('status', e.target.value)}>
                  <option value="published">منشور</option>
                  <option value="draft">مسودة</option>
                  <option value="archived">مؤرشف</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>نوع الملف</label>
                <input className={inputCls} value={form.fileType || ''} onChange={e => set('fileType', e.target.value)} placeholder="PDF, ZIP, MP4..." />
                <label className="inline-flex items-center gap-2 mt-2 cursor-pointer text-[11px] font-semibold text-[var(--admin-text-muted)]">
                  <input
                    type="checkbox"
                    checked={Boolean(form.showTypeBadge)}
                    onChange={e => set('showTypeBadge', e.target.checked)}
                    className="w-3.5 h-3.5 accent-emerald-500 rounded cursor-pointer"
                  />
                  <span>إظهار شارة النوع فوق صورة المنتج</span>
                </label>
              </div>
            </div>

            {/* ── قسم التسعير وسعر صرف الدولار (Pricing & Dollar Exchange) ── */}
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-emerald-500/10 via-emerald-500/5 to-transparent border border-emerald-500/30 space-y-4 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-emerald-500/20 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500 text-white flex items-center justify-center font-bold text-base shadow-sm">
                    $
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[var(--admin-text)] flex items-center gap-2">
                      <span>تسعير المنتج وسعر الدولار</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-mono">
                        DZD ⇄ USD
                      </span>
                    </h3>
                    <p className="text-xs text-[var(--admin-text-muted)] mt-0.5">
                      يمكنك تحديد وتعديل سعر الدولار، والتحويل تلقائي بين الدينار والدولار
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Enable USD Pricing Toggle */}
                  <label className={`inline-flex items-center gap-1.5 text-xs cursor-pointer select-none px-3 py-1.5 rounded-xl border transition-all shrink-0 ${
                    enableUsdPricing 
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-400 shadow-xs' 
                      : 'bg-[var(--admin-card)] border-[var(--admin-border)] text-[var(--admin-text-muted)] hover:border-emerald-500/30'
                  }`}>
                    <input
                      type="checkbox"
                      checked={enableUsdPricing}
                      onChange={e => setEnableUsdPricing(e.target.checked)}
                      className="rounded border-[var(--admin-border)] text-emerald-500 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                    />
                    <DollarSign className="w-3.5 h-3.5" />
                    <span className="font-bold">تفعيل السعر بالدولار ($ USD)</span>
                  </label>

                  {/* Price unspecified toggle */}
                  <label className="inline-flex items-center gap-2 text-xs cursor-pointer select-none bg-[var(--admin-card)] px-3 py-1.5 rounded-xl border border-[var(--admin-border)] hover:border-amber-500/50 transition-colors shrink-0">
                    <input
                      type="checkbox"
                      checked={Boolean(form.priceUnspecified)}
                      onChange={e => set('priceUnspecified', e.target.checked)}
                      className="rounded border-[var(--admin-border)] text-amber-500 focus:ring-amber-500 w-4 h-4 cursor-pointer"
                    />
                    <span className="font-bold text-amber-600 dark:text-amber-400">سعر غير محدد (حسب الطلب)</span>
                  </label>
                </div>
              </div>

              {/* سعر صرف الدولار المعتمد للمنتج (يظهر فقط عند تفعيل السعر بالدولار) */}
              {enableUsdPricing && (
                <div className="p-3.5 rounded-xl bg-[var(--admin-card)] border border-emerald-500/20 flex flex-col md:flex-row md:items-center justify-between gap-3 animate-in fade-in duration-200">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--admin-text)]">
                      <DollarSign className="w-4 h-4 text-emerald-500" />
                      <span>سعر صرف الدولار للمنتج (1$ = د.ج):</span>
                    </div>
                    <p className="text-[11px] text-[var(--admin-text-muted)]">
                      التحويل الفوري بين الدفع بالدينار (الذهبية/CIB) وبالدولار (Binance USDT / RedotPay)
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative w-36">
                      <input
                        type="number"
                        min={1}
                        step="any"
                        value={form.dollarRate || 250}
                        onChange={e => handleDollarRateChange(Number(e.target.value))}
                        className={inputCls + ' text-center font-bold font-mono text-emerald-600 dark:text-emerald-400 pl-8 text-sm'}
                        title="سعر صرف الدولار بالدينار"
                      />
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[var(--admin-text-muted)] pointer-events-none">
                        د.ج
                      </span>
                    </div>

                    {/* Quick Preset Buttons */}
                    <div className="flex items-center gap-1">
                      {[240, 245, 250, 255, 260].map(r => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => handleDollarRateChange(r)}
                          className={`px-2 py-1 rounded-lg text-xs font-mono font-bold transition-all ${
                            Number(form.dollarRate || 250) === r
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'bg-[var(--admin-bg)] border border-[var(--admin-border)] text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] hover:border-emerald-500/40'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Price inputs: DZD and optionally USD */}
              <div className={`grid grid-cols-1 ${enableUsdPricing ? 'sm:grid-cols-2' : ''} gap-4`}>
                {/* DZD Price */}
                <div>
                  <label className={labelCls}>
                    السعر بالدينار الجزائري (د.ج) *
                  </label>
                  <div className="relative">
                    <input
                      className={inputCls + (form.priceUnspecified ? ' opacity-60 bg-amber-500/5 border-amber-500/30' : '') + ' pl-10 font-mono font-bold text-base'}
                      type="number"
                      min={0}
                      disabled={Boolean(form.priceUnspecified)}
                      value={form.priceUnspecified || !form.price ? '' : form.price}
                      onChange={e => handleDzdPriceChange(e.target.value)}
                      placeholder={form.priceUnspecified ? 'السعر غير محدد' : 'أدخل السعر'}
                    />
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[var(--admin-text-muted)] pointer-events-none">
                      د.ج
                    </span>
                  </div>
                </div>

                {/* USD Price (Only if enabled) */}
                {enableUsdPricing && (
                  <div className="animate-in fade-in duration-200">
                    <div className="flex items-center justify-between mb-1.5">
                      <label className={labelCls + ' mb-0'}>
                        السعر بالدولار ($ USD)
                      </label>
                      <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold font-mono">
                        (1$ = {currentDollarRate} د.ج)
                      </span>
                    </div>
                    <div className="relative">
                      <input
                        className={inputCls + (form.priceUnspecified ? ' opacity-60 bg-amber-500/5 border-amber-500/30' : '') + ' pr-8 font-mono font-bold text-base text-emerald-600 dark:text-emerald-400'}
                        type="number"
                        min={0}
                        step="0.01"
                        disabled={Boolean(form.priceUnspecified)}
                        value={form.priceUnspecified || !form.priceUsd ? '' : form.priceUsd}
                        onChange={e => handleUsdPriceChange(e.target.value)}
                        placeholder={form.priceUnspecified ? 'غير محدد' : '0.00'}
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-bold text-emerald-500 pointer-events-none">
                        $
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Original Price (Before discount) in DZD and USD */}
              <div className={`grid grid-cols-1 ${enableUsdPricing ? 'sm:grid-cols-2' : ''} gap-4 pt-2 border-t border-emerald-500/10`}>
                <div>
                  <label className={labelCls}>السعر الأصلي بالدينار (اختياري - يظهر مشطوباً)</label>
                  <div className="relative">
                    <input
                      className={inputCls + ' pl-10 font-mono'}
                      type="number"
                      min={0}
                      disabled={Boolean(form.priceUnspecified)}
                      value={form.priceUnspecified ? '' : (form.originalPrice || '')}
                      onChange={e => handleOriginalDzdChange(e.target.value ? Number(e.target.value) : undefined)}
                      placeholder="مثال: 3000"
                    />
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[var(--admin-text-muted)] pointer-events-none">
                      د.ج
                    </span>
                  </div>
                </div>

                {enableUsdPricing && (
                  <div className="animate-in fade-in duration-200">
                    <label className={labelCls}>السعر الأصلي بالدولار ($ USD)</label>
                    <div className="relative">
                      <input
                        className={inputCls + ' pr-8 font-mono text-emerald-600 dark:text-emerald-400'}
                        type="number"
                        min={0}
                        step="0.01"
                        disabled={Boolean(form.priceUnspecified)}
                        value={form.priceUnspecified ? '' : (form.originalPriceUsd !== undefined ? form.originalPriceUsd : '')}
                        onChange={e => handleOriginalUsdChange(e.target.value ? Number(e.target.value) : undefined)}
                        placeholder="مثال: 12.00"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-bold text-emerald-500 pointer-events-none">
                        $
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          
          {/* ── Product Variants / Bundles (باقات وأنواع المنتج - شحن ألعاب) ── */}
          <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-md p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--admin-border)] pb-2.5">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-500" />
                <h2 className="text-sm font-bold text-[var(--admin-text)]">أنواع وباقات المنتج (باقات الشحن)</h2>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={hasVariants}
                  onChange={e => {
                    const checked = e.target.checked;
                    setHasVariants(checked);
                    if (checked && variants.length === 0) {
                      addVariant();
                    }
                  }}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-200 dark:bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
              </label>
            </div>

            {hasVariants ? (
              <div className="space-y-4 pt-1">
                {/* Quick Preset Buttons */}
                <div className="p-3 bg-indigo-500/5 border border-indigo-500/20 rounded-xl space-y-2">
                  <div className="text-xs font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>قوالب جاهزة سريعة التجهيز بضغطة زر:</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => applyPresetTemplate('chatgpt')}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-600 hover:text-white transition-all shadow-sm"
                    >
                      🤖 تفعيل حسابات واشتراكات (إيميل وباسورد)
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPresetTemplate('cod')}
                      className="px-2.5 py-1.5 rounded-lg bg-[var(--admin-bg)] border border-indigo-300 dark:border-indigo-800 text-xs font-bold text-[var(--admin-text)] hover:bg-indigo-500 hover:text-white transition-all shadow-sm"
                    >
                      🎮 باقات Call of Duty Mobile (8 باقات CP)
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPresetTemplate('pubg')}
                      className="px-2.5 py-1.5 rounded-lg bg-[var(--admin-bg)] border border-amber-300 dark:border-amber-800 text-xs font-bold text-[var(--admin-text)] hover:bg-amber-500 hover:text-black transition-all shadow-sm"
                    >
                      🪖 باقات ببجي موبايل (6 باقات UC)
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPresetTemplate('freefire')}
                      className="px-2.5 py-1.5 rounded-lg bg-[var(--admin-bg)] border border-sky-300 dark:border-sky-800 text-xs font-bold text-[var(--admin-text)] hover:bg-sky-500 hover:text-white transition-all shadow-sm"
                    >
                      💎 باقات فري فاير (5 باقات جواهر)
                    </button>
                  </div>
                </div>

                {/* Variants List */}
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[var(--admin-text-muted)] font-medium px-1">
                    <span className="font-bold">قائمة الباقات المتاحة ({variants.length} باقة):</span>
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* Toggle USD Pricing Shortcut */}
                      <button
                        type="button"
                        onClick={() => setEnableUsdPricing(prev => !prev)}
                        className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border flex items-center gap-1 transition-all cursor-pointer ${
                          enableUsdPricing
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/40 shadow-xs'
                            : 'bg-[var(--admin-card)] text-[var(--admin-text-muted)] border-[var(--admin-border)] hover:border-emerald-500/30'
                        }`}
                        title="إظهار أو قفل/إخفاء السعر بالدولار ($ USD) في الباقات"
                      >
                        <DollarSign className="w-3 h-3" />
                        <span>{enableUsdPricing ? 'السعر بالدولار ($) مفعل' : 'تفعيل السعر بالدولار ($)'}</span>
                      </button>

                      {/* Convert to Dollar Rate Button (Only if USD pricing is enabled) */}
                      {enableUsdPricing && (
                        <button
                          type="button"
                          onClick={recalculateVariantsByDollarRate}
                          className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 px-2.5 py-1 rounded-lg border border-emerald-500/30 flex items-center gap-1 transition-all animate-in fade-in duration-200"
                          title="إعادة حساب أسعار الباقات بالدينار حسب سعر صرف الدولار الحالي"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>تحويل الأسعار بسعر الدولار ({currentDollarRate} د.ج)</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={addVariant}
                        className="text-xs font-bold text-indigo-500 hover:text-indigo-600 flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>إضافة باقة جديدة</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                    {variants.map((v, idx) => (
                      <div key={v.id || idx} className="p-3 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-bg)] space-y-2">
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                        {/* Number Index + Reorder Up/Down */}
                        <div className="flex sm:flex-col items-center justify-center gap-1 shrink-0 self-center sm:self-auto">
                          <button
                            type="button"
                            onClick={() => moveVariant(idx, 'up')}
                            disabled={idx === 0}
                            className="w-6 h-5 rounded bg-[var(--admin-card)] border border-[var(--admin-border)] text-[var(--admin-text-muted)] hover:text-[var(--admin-primary)] hover:border-[var(--admin-primary)] flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
                            title="تحريك للأعلى"
                          >
                            <ChevronUp className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-6 h-6 rounded-md bg-[var(--admin-card)] border border-[var(--admin-border)] text-xs font-bold text-[var(--admin-text-muted)] flex items-center justify-center">
                            {idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => moveVariant(idx, 'down')}
                            disabled={idx === variants.length - 1}
                            className="w-6 h-5 rounded bg-[var(--admin-card)] border border-[var(--admin-border)] text-[var(--admin-text-muted)] hover:text-[var(--admin-primary)] hover:border-[var(--admin-primary)] flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
                            title="تحريك للأسفل"
                          >
                            <ChevronDown className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Click to Upload Icon from Computer */}
                        <div className="relative shrink-0 self-center sm:self-auto">
                          <label
                            className="w-12 h-12 rounded-xl border-2 border-dashed border-[var(--admin-border)] hover:border-indigo-500 bg-[var(--admin-card)] flex flex-col items-center justify-center cursor-pointer transition-all overflow-hidden group shadow-xs"
                            title="اضغط هنا لرفع صورة أو أيقونة من حاسوبك (سيتم ضغطها تلقائياً)"
                          >
                            {v.image ? (
                              <img
                                src={v.image}
                                alt=""
                                className="w-full h-full object-contain p-1"
                                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                              />
                            ) : (
                              <div className="flex flex-col items-center justify-center p-1 text-[var(--admin-text-muted)] group-hover:text-indigo-500 transition-colors">
                                <Upload className="w-3.5 h-3.5" />
                                <span className="text-[9px] font-bold mt-0.5">أيقونة</span>
                              </div>
                            )}
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => handleVariantIconUpload(idx, e)}
                            />
                          </label>
                          {v.image && (
                            <button
                              type="button"
                              onClick={() => updateVariant(idx, 'image', '')}
                              className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center text-[10px] font-bold shadow cursor-pointer transition-all"
                              title="حذف الأيقونة"
                            >
                              ×
                            </button>
                          )}
                        </div>

                        {/* Variant Name */}
                        <div className="flex-1">
                          <input
                            type="text"
                            value={v.name}
                            onChange={e => updateVariant(idx, 'name', e.target.value)}
                            placeholder="اسم الباقة أو مدة الاشتراك (مثال: اشتراك شهر، أو 80 CP)"
                            className={inputCls + ' text-xs font-bold'}
                          />
                        </div>

                        {/* Variant Price (DZD + USD + Original) */}
                        <div className={`w-full ${enableUsdPricing ? 'sm:w-80 grid-cols-2 sm:grid-cols-3' : 'sm:w-56 grid-cols-2'} grid gap-1.5 shrink-0 items-center`}>
                          {/* DZD Price */}
                          <div className="relative">
                            <input
                              type="number"
                              min={0}
                              value={!v.price ? '' : v.price}
                              onChange={e => handleVariantPriceDzdChange(idx, e.target.value)}
                              placeholder="السعر (د.ج)"
                              className={inputCls + ' text-xs font-mono font-bold w-full pl-7'}
                              title="السعر بالدينار الجزائري"
                            />
                            <span className="absolute left-1.5 top-1/2 -translate-y-1/2 text-[10px] text-[var(--admin-text-muted)] font-bold pointer-events-none">د.ج</span>
                          </div>

                          {/* USD Price (Only if USD pricing is enabled) */}
                          {enableUsdPricing && (
                            <div className="relative animate-in fade-in duration-200">
                              <input
                                type="number"
                                min={0}
                                step="0.01"
                                value={!v.priceUsd ? '' : v.priceUsd}
                                onChange={e => handleVariantPriceUsdChange(idx, e.target.value)}
                                placeholder="السعر ($)"
                                className={inputCls + ' text-xs font-mono font-bold w-full pr-5 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'}
                                title="السعر بالدولار ($ USD) - يتغير تلقائياً مع الدينار"
                              />
                              <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[11px] text-emerald-500 font-bold pointer-events-none">$</span>
                            </div>
                          )}

                          {/* Original DZD (Optional) */}
                          <div className={`relative ${enableUsdPricing ? 'col-span-2 sm:col-span-1' : ''}`}>
                            <input
                              type="number"
                              min={0}
                              value={v.originalPrice || ''}
                              onChange={e => handleVariantOriginalPriceDzdChange(idx, e.target.value ? Number(e.target.value) : undefined)}
                              placeholder="مشطوب"
                              className={inputCls + ' text-xs font-mono font-bold w-full pl-7 border-amber-500/30 text-[var(--admin-text-muted)]'}
                              title="السعر الأصلي قبل الخصم (اختياري)"
                            />
                            <span className="absolute left-1.5 top-1/2 -translate-y-1/2 text-[10px] text-[var(--admin-text-muted)] pointer-events-none">د.ج</span>
                          </div>
                        </div>

                        {/* Remove button */}
                        <button
                          type="button"
                          onClick={() => removeVariant(idx)}
                          className="p-2 text-rose-500 hover:bg-rose-500/10 rounded-lg transition-colors shrink-0 self-end sm:self-auto cursor-pointer"
                          title="حذف هذه الباقة"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        </div>
                        {/* Optional independent description & warranty toggle for this variant */}
                        <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                          <textarea
                            rows={2}
                            value={v.description || ''}
                            onChange={e => updateVariant(idx, 'description' as keyof ProductVariant, e.target.value)}
                            placeholder="وصف مستقل لهذه الباقة فقط (اختياري — اتركه فارغاً لاستخدام الوصف الموحد للمنتج)"
                            className={inputCls + ' text-[11px] resize-y flex-1'}
                          />
                          <div className="flex flex-col gap-1.5 shrink-0 sm:w-52">
                            <label className="inline-flex items-center gap-2 px-2.5 py-2 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-card)] cursor-pointer text-[11px] font-bold">
                              <input
                                type="checkbox"
                                checked={Boolean(v.hasWarranty)}
                                onChange={e => updateVariant(idx, 'hasWarranty' as keyof ProductVariant, e.target.checked)}
                                className="w-3.5 h-3.5 accent-emerald-500 rounded cursor-pointer"
                              />
                              <span className={v.hasWarranty ? 'text-emerald-500' : 'text-[var(--admin-text-muted)]'}>
                                {v.hasWarranty ? '🛡️ مشمول بالضمان' : 'بدون ضمان'}
                              </span>
                            </label>
                            {v.hasWarranty && (
                              <input
                                type="text"
                                value={v.warrantyText || ''}
                                onChange={e => updateVariant(idx, 'warrantyText' as keyof ProductVariant, e.target.value)}
                                placeholder="نص الضمان (اختياري)"
                                className={inputCls + ' text-[11px]'}
                              />
                            )}
                            {/* Per-variant Stock / Quantity */}
                            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-card)]">
                              <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] font-bold flex-1">
                                <input
                                  type="checkbox"
                                  checked={v.unlimitedStock !== false}
                                  onChange={e => updateVariant(idx, 'unlimitedStock' as keyof ProductVariant, e.target.checked)}
                                  className="w-3.5 h-3.5 accent-emerald-500 rounded cursor-pointer"
                                />
                                <span className={v.unlimitedStock !== false ? 'text-emerald-500' : 'text-[var(--admin-text-muted)]'}>
                                  {v.unlimitedStock !== false ? 'كمية غير محدودة' : 'كمية محددة:'}
                                </span>
                              </label>
                              {v.unlimitedStock === false && (
                                <input
                                  type="number"
                                  min={0}
                                  value={v.stock ?? 0}
                                  onChange={e => updateVariant(idx, 'stock' as keyof ProductVariant, Math.max(0, Number(e.target.value || 0)))}
                                  className="w-16 px-2 py-0.5 rounded border border-[var(--admin-border)] bg-[var(--admin-bg)] text-[11px] font-bold text-center text-[var(--admin-text)] focus:outline-none focus:border-[var(--admin-primary)]"
                                  title="الكمية المتوفرة لهذه الباقة"
                                />
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={addVariant}
                    className="w-full py-2.5 rounded-xl border-2 border-dashed border-[var(--admin-border)] hover:border-indigo-500 text-xs font-bold text-[var(--admin-text-muted)] hover:text-indigo-500 transition-all flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>إضافة باقة أخرى للمنتج</span>
                  </button>
                </div>


              </div>
            ) : (
              <p className="text-xs text-[var(--admin-text-muted)]">
                خيار الباقات غير مفعّل. قم بتفعيله لإضافة خيارات وباقات أسعار متعددة لنفس المنتج (مثل 80 CP، 420 CP، إلخ).
              </p>
            )}
          </div>

          {/* ── طلب بيانات الحساب / التفعيل من المشتري (Customer Account Credentials Request) ── */}
          <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-md p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[var(--admin-border)] pb-3 gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-indigo-500" />
                  <h2 className="text-sm font-bold text-[var(--admin-text)]">
                    طلب بيانات الحساب من المشتري (للتفعيل والشحن)
                  </h2>
                  {requiresCustomerInfo ? (
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                      مفعّل ✓
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-500/10 text-slate-500 border border-slate-500/20">
                      مقفل / معطّل ✕
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--admin-text-muted)]">
                  زر تفعيل أو قفل طلب بيانات العميل (مثل البريد وكلمة المرور لتفعيل الاشتراكات كـ ChatGPT/Claude أو Player ID لشحن الألعاب).
                </p>
              </div>

              {/* Master Toggle Switch */}
              <div className="flex items-center gap-3 self-start sm:self-center">
                <span className="text-xs font-bold text-[var(--admin-text)]">
                  {requiresCustomerInfo ? 'مفعّل' : 'معطّل'}
                </span>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={requiresCustomerInfo}
                    onChange={(e) => {
                      const enabled = e.target.checked;
                      setRequiresCustomerInfo(enabled);
                      if (enabled && requiredFields.length === 0) {
                        setRequiredFields([
                          { id: 'game_email', label: 'البريد الإلكتروني للحساب (Email)', placeholder: 'أدخل بريد حسابك المراد تفعيله', required: true, type: 'text' },
                          { id: 'game_password', label: 'كلمة مرور الحساب (Password)', placeholder: 'أدخل كلمة مرور الحساب للتفعيل', required: true, type: 'password' },
                        ]);
                      }
                    }}
                    className="sr-only peer"
                  />
                  <div className="w-12 h-6 bg-slate-200 dark:bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                </label>
              </div>
            </div>

            {requiresCustomerInfo ? (
              <div className="space-y-4 pt-1">
                {/* Quick Presets / Selection */}
                <div className="p-3 bg-indigo-500/5 border border-indigo-500/20 rounded-xl space-y-2">
                  <div className="text-xs font-bold text-indigo-600 dark:text-indigo-400 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>اختيار سريع للحقول الشائعة:</span>
                    </span>
                    <span className="text-[11px] font-normal text-[var(--admin-text-muted)]">
                      يمكنك تحديد الحقول أو تعديل نصوصها أدناه
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => toggleReqField('game_email', 'البريد الإلكتروني للحساب (Email)', 'أدخل بريد حسابك المراد تفعيله')}
                      className={`p-2.5 rounded-lg border text-right transition-all flex items-center gap-2 ${
                        requiredFields.some(f => f.id === 'game_email')
                          ? 'border-indigo-500 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-bold'
                          : 'border-[var(--admin-border)] bg-[var(--admin-bg)] text-[var(--admin-text)] hover:border-indigo-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        readOnly
                        checked={requiredFields.some(f => f.id === 'game_email')}
                        className="rounded text-indigo-600 pointer-events-none"
                      />
                      <span>البريد الإلكتروني (Email)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleReqField('game_password', 'كلمة مرور الحساب (Password)', 'أدخل كلمة مرور الحساب للتفعيل', 'password')}
                      className={`p-2.5 rounded-lg border text-right transition-all flex items-center gap-2 ${
                        requiredFields.some(f => f.id === 'game_password')
                          ? 'border-indigo-500 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-bold'
                          : 'border-[var(--admin-border)] bg-[var(--admin-bg)] text-[var(--admin-text)] hover:border-indigo-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        readOnly
                        checked={requiredFields.some(f => f.id === 'game_password')}
                        className="rounded text-indigo-600 pointer-events-none"
                      />
                      <span>كلمة مرور الحساب (Password)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleReqField('player_id', 'معرف اللاعب (Player ID)', 'مثال: 5123456789')}
                      className={`p-2.5 rounded-lg border text-right transition-all flex items-center gap-2 ${
                        requiredFields.some(f => f.id === 'player_id')
                          ? 'border-indigo-500 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-bold'
                          : 'border-[var(--admin-border)] bg-[var(--admin-bg)] text-[var(--admin-text)] hover:border-indigo-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        readOnly
                        checked={requiredFields.some(f => f.id === 'player_id')}
                        className="rounded text-indigo-600 pointer-events-none"
                      />
                      <span>معرف اللاعب (Player ID)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleReqField('game_server', 'السيرفر / المنطقة (Server / Region)', 'مثال: الشرق الأوسط / Europe')}
                      className={`p-2.5 rounded-lg border text-right transition-all flex items-center gap-2 ${
                        requiredFields.some(f => f.id === 'game_server')
                          ? 'border-indigo-500 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-bold'
                          : 'border-[var(--admin-border)] bg-[var(--admin-bg)] text-[var(--admin-text)] hover:border-indigo-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        readOnly
                        checked={requiredFields.some(f => f.id === 'game_server')}
                        className="rounded text-indigo-600 pointer-events-none"
                      />
                      <span>السيرفر أو المنطقة (Server)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleReqField('customer_phone', 'رقم الهاتف (للتواصل أو الشحن)', 'مثال: 0555123456')}
                      className={`p-2.5 rounded-lg border text-right transition-all flex items-center gap-2 ${
                        requiredFields.some(f => f.id === 'customer_phone')
                          ? 'border-indigo-500 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-bold'
                          : 'border-[var(--admin-border)] bg-[var(--admin-bg)] text-[var(--admin-text)] hover:border-indigo-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        readOnly
                        checked={requiredFields.some(f => f.id === 'customer_phone')}
                        className="rounded text-indigo-600 pointer-events-none"
                      />
                      <span>رقم الهاتف (Phone)</span>
                    </button>

                  </div>
                </div>

                {/* Detailed Fields List & Customization */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-[var(--admin-text-muted)] font-medium px-1">
                    <span>قائمة الحقول المطلوبة من العميل: ({requiredFields.length} حقل)</span>
                    <button
                      type="button"
                      onClick={addCustomReqField}
                      className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>إضافة حقل مخصص آخر</span>
                    </button>
                  </div>

                  {requiredFields.length === 0 ? (
                    <div className="p-4 rounded-xl border border-dashed border-[var(--admin-border)] text-center text-xs text-[var(--admin-text-muted)]">
                      لم يتم تفعيل أي حقل بعد. انقر على أحد الخيارات السريعة أعلاه أو اضغط "إضافة حقل مخصص آخر".
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {requiredFields.map((field, idx) => (
                        <div
                          key={field.id || idx}
                          className="p-3.5 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-bg)] space-y-2.5 shadow-sm"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[var(--admin-text)] flex items-center gap-1.5">
                              <span className="w-5 h-5 rounded-md bg-indigo-500/10 text-indigo-600 flex items-center justify-center text-[11px] font-mono">
                                {idx + 1}
                              </span>
                              <span>الحقل المطلوب #{idx + 1}</span>
                            </span>
                            <div className="flex items-center gap-3">
                              <label className="flex items-center gap-1.5 text-xs font-bold text-[var(--admin-text)] cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={field.required !== false}
                                  onChange={(e) => updateReqField(idx, { required: e.target.checked })}
                                  className="rounded text-indigo-600"
                                />
                                <span>حقل إجباري</span>
                              </label>
                              <button
                                type="button"
                                onClick={() => removeReqField(idx)}
                                className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 transition-colors"
                                title="حذف هذا الحقل"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                              <label className="block text-[11px] font-bold text-[var(--admin-text-muted)] mb-1">اسم الحقل (Label المعروض للمشتري)</label>
                              <input
                                type="text"
                                value={field.label}
                                onChange={(e) => updateReqField(idx, { label: e.target.value })}
                                placeholder="مثال: البريد الإلكتروني للحساب"
                                className="w-full px-3 py-2 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-card)] text-xs text-[var(--admin-text)] focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-[var(--admin-text-muted)] mb-1">النص التوضيحي داخل الخانة (Placeholder)</label>
                              <input
                                type="text"
                                value={field.placeholder || ''}
                                onChange={(e) => updateReqField(idx, { placeholder: e.target.value })}
                                placeholder="مثال: أدخل بريد حسابك المراد تفعيله..."
                                className="w-full px-3 py-2 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-card)] text-xs text-[var(--admin-text)] focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-slate-500/5 border border-[var(--admin-border)] text-xs text-[var(--admin-text-muted)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="leading-relaxed">
                  🔒 <strong className="text-[var(--admin-text)]">طلب البيانات مقفل وموقوف لهذا المنتج.</strong> لن يظهر للمشتري أي خانات لطلب البريد أو كلمة المرور أو الآيدي في صفحة المنتج أو الدفع.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setRequiresCustomerInfo(true);
                    if (requiredFields.length === 0) {
                      setRequiredFields([
                        { id: 'game_email', label: 'البريد الإلكتروني للحساب (Email)', placeholder: 'أدخل بريد حسابك المراد تفعيله', required: true, type: 'text' },
                        { id: 'game_password', label: 'كلمة مرور الحساب (Password)', placeholder: 'أدخل كلمة مرور الحساب للتفعيل', required: true, type: 'password' },
                      ]);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-bold hover:bg-indigo-700 transition-all shrink-0 self-start sm:self-center shadow-sm"
                >
                  ⚡ تفعيل طلب البيانات
                </button>
              </div>
            )}
          </div>

          {/* ── نظام إدارة المخزون (Stock Management) ──────────────────────────── */}
          <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-md p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[var(--admin-border)] pb-3 gap-2">
              <div>
                <h2 className="text-sm font-bold text-[var(--admin-text)] flex items-center gap-2">
                  <Layers className="w-4 h-4 text-emerald-500" />
                  <span>طريقة تحديد المخزون والتوفر</span>
                </h2>
                <p className="text-xs text-[var(--admin-text-muted)] mt-0.5">
                  اختر بين التحديد بالعدد (للشحن وتفعيل الحسابات كـ ChatGPT) أو بالوحدات المعزولة المجهزة مسبقاً
                </p>
              </div>

              {/* Status Badge */}
              <span className={`text-xs font-bold px-3 py-1 rounded-full self-start sm:self-center transition-colors ${
                stockMode === 'numeric'
                  ? (isUnlimitedStock
                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                      : numericStock === 0
                        ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30'
                        : numericStock < 20
                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                          : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20')
                  : (filledCount === 0
                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30'
                      : filledCount < 20
                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                        : 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20')
              }`}>
                {stockMode === 'numeric' 
                  ? (isUnlimitedStock ? (
                      'مخزون غير محدود ♾️'
                    ) : numericStock === 0 ? (
                      <span className="flex items-center gap-1 text-rose-600 dark:text-rose-400 font-bold">
                        <span>نفذ المخزون (0)</span>
                        <span>🔴</span>
                      </span>
                    ) : (
                      <span className="flex items-center gap-1">
                        <span className={numericStock < 20 ? 'text-amber-600 dark:text-amber-400 font-black' : ''}>
                          {numericStock}
                        </span>
                        <span>متوفر بالعدد</span>
                        {numericStock < 20 && <span>⚠️</span>}
                      </span>
                    ))
                  : (
                    filledCount === 0 ? (
                      <span className="flex items-center gap-1 text-rose-600 dark:text-rose-400 font-bold">
                        <span>نفذ المخزون (0)</span>
                        <span>🔴</span>
                      </span>
                    ) : (
                      <span className="flex items-center gap-1">
                        <span className={filledCount < 20 ? 'text-amber-600 dark:text-amber-400 font-black' : ''}>
                          {filledCount}
                        </span>
                        <span>حساب معزول</span>
                        {filledCount < 20 && <span>⚠️</span>}
                      </span>
                    )
                  )}
              </span>
            </div>

            {/* Mode Selector Tabs (2 Big Cards) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Option 1: Numeric Stock (Priority) */}
              <button
                type="button"
                onClick={() => setStockMode('numeric')}
                className={`p-4 rounded-xl border-2 text-right transition-all cursor-pointer ${
                  stockMode === 'numeric'
                    ? 'border-emerald-500 bg-emerald-500/10 shadow-sm ring-1 ring-emerald-500/30'
                    : 'border-[var(--admin-border)] bg-[var(--admin-bg)] hover:border-emerald-500/40 opacity-70 hover:opacity-100'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-black text-xs sm:text-sm text-[var(--admin-text)] flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-md bg-emerald-500 text-white flex items-center justify-center text-xs font-bold">#</span>
                    <span>1. تحديد المخزون بالعدد (الأولوية)</span>
                  </span>
                  {stockMode === 'numeric' && (
                    <span className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center text-xs font-bold">
                      ✓
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--admin-text-muted)] leading-relaxed">
                  يُقفل خيار الحسابات المعزولة. مناسب لتفعيل حسابات <strong>ChatGPT</strong>، وشحن <strong>الألعاب</strong> (تطلب إيميل العميل وكوده وتفعّل له).
                </p>
              </button>

              {/* Option 2: Isolated Units */}
              <button
                type="button"
                onClick={() => setStockMode('units')}
                className={`p-4 rounded-xl border-2 text-right transition-all cursor-pointer ${
                  stockMode === 'units'
                    ? 'border-indigo-500 bg-indigo-500/10 shadow-sm ring-1 ring-indigo-500/30'
                    : 'border-[var(--admin-border)] bg-[var(--admin-bg)] hover:border-indigo-500/40 opacity-70 hover:opacity-100'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-black text-xs sm:text-sm text-[var(--admin-text)] flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-md bg-indigo-500 text-white flex items-center justify-center text-xs font-bold">📋</span>
                    <span>2. وحدات تسليم آلي معزولة</span>
                  </span>
                  {stockMode === 'units' && (
                    <span className="w-5 h-5 rounded-full bg-indigo-500 text-white flex items-center justify-center text-xs font-bold">
                      ✓
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--admin-text-muted)] leading-relaxed">
                  تسليم تلقائي فوري بعد الدفع. تضع قائمة حسابات جاهزة أو أكواد، والكود يسلم العميل واحدة ويحذفها تلقائياً.
                </p>
              </button>
            </div>

            {/* Mode 1 UI: Numeric Stock */}
            {stockMode === 'numeric' ? (
              <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-4 animate-in fade-in duration-150">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label className="text-xs font-bold text-[var(--admin-text)]">
                    الكمية المتوفرة للبيع بالعدد:
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-3 py-1.5 rounded-lg border border-emerald-500/20">
                    <input
                      type="checkbox"
                      checked={isUnlimitedStock}
                      onChange={(e) => setIsUnlimitedStock(e.target.checked)}
                      className="rounded text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>مخزون غير محدود (متوفر دائماً ♾️)</span>
                  </label>
                </div>

                {!isUnlimitedStock && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-3">
                      <div className="relative flex-1">
                        <input
                          type="number"
                          min={0}
                          value={numericStock}
                          onChange={(e) => setNumericStock(Math.max(0, parseInt(e.target.value) || 0))}
                          placeholder="أدخل عدد الوحدات المتاحة (مثال: 50)"
                          className={`${inputCls} font-mono text-base font-bold transition-all ${
                            numericStock < 20
                              ? '!text-red-600 dark:!text-red-400 border-red-500/70 bg-red-500/5 focus:!ring-red-500 focus:!border-red-500'
                              : 'text-emerald-600 dark:text-emerald-400 border-emerald-500/40 focus:ring-emerald-500'
                          }`}
                        />
                        {numericStock < 20 && (
                          <div className="absolute left-3 top-1/2 -translate-y-1/2 flex items-center gap-1 text-[11px] font-bold text-red-600 dark:text-red-400 bg-red-500/10 px-2 py-0.5 rounded border border-red-500/20 pointer-events-none">
                            <span>مخزون قليل (&lt; 20) ⚠️</span>
                          </div>
                        )}
                      </div>
                      <span className={`text-xs font-bold shrink-0 ${numericStock < 20 ? 'text-red-600 dark:text-red-400' : 'text-[var(--admin-text-muted)]'}`}>
                        وحدة متاحة
                      </span>
                    </div>

                    {numericStock < 20 && (
                      <p className="text-[11px] text-red-600 dark:text-red-400 font-bold flex items-center gap-1.5 animate-in fade-in">
                        <span>⚠️ تنبيه: الكمية المتبقية أقل من 20 وحدة (متبقي </span>
                        <strong className="font-black underline">{numericStock}</strong>
                        <span> فقط). سيظهر الرقم باللون الأحمر للفت الانتباه.</span>
                      </p>
                    )}
                  </div>
                )}

                <div className="p-3 rounded-lg bg-[var(--admin-card)] border border-emerald-500/20 text-xs space-y-1.5">
                  <div className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                    <span>🔒 تم إغلاق وحجب خيار الحسابات المعزولة (stockLinks) تلقائياً.</span>
                  </div>
                  <p className="text-[11px] text-[var(--admin-text-muted)] leading-relaxed">
                    لا يتطلب هذا الوضع أي حسابات مجهزة مسبقاً. عند قيام العميل بالشراء، سيصلك إيميل العميل وبياناته المطلوبة في لوحة التحكم وتفعل له حسابه يدوياً.
                  </p>
                </div>
              </div>
            ) : (
              /* Mode 2 UI: Isolated units */
              <div className="space-y-3 animate-in fade-in duration-150">
                <div className="space-y-2">
                  {stockItems.map((item, idx) => (
                    <div key={idx} className="flex items-start gap-2">
                      <span className="flex-shrink-0 w-6 h-9 flex items-center justify-center text-xs text-[var(--admin-text-muted)] font-mono mt-0.5">
                        {idx + 1}
                      </span>
                      <textarea
                        rows={2}
                        className={inputCls + ' resize-none font-mono text-xs flex-1'}
                        value={item}
                        onChange={e => updateStockItem(idx, e.target.value)}
                        placeholder={
                          idx === 0
                            ? 'مثال: Email: user@gmail.com\nPassword: abc123!'
                            : `الوحدة ${idx + 1}...`
                        }
                      />
                      <button
                        type="button"
                        onClick={() => removeStockItem(idx)}
                        disabled={stockItems.length === 1}
                        className="flex-shrink-0 mt-1 p-1.5 rounded text-[var(--admin-text-muted)] hover:text-red-400 hover:bg-red-500/10 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                        title="حذف هذه الوحدة"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Add new item */}
                <button
                  type="button"
                  onClick={addStockItem}
                  className="flex items-center gap-2 px-4 py-2 rounded-md border border-dashed border-[var(--admin-border)] text-sm text-[var(--admin-text-muted)] hover:border-[var(--admin-primary)] hover:text-[var(--admin-primary)] transition-colors w-full justify-center"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة وحدة جديدة</span>
                </button>

                <p className="text-[11px] text-[var(--admin-text-muted)] bg-amber-500/5 border border-amber-500/20 rounded-md p-2.5">
                  ⚠️ كل وحدة معزولة — الكود يأخذ الوحدة <strong>الأولى</strong> فقط عند كل عملية شراء ثم يحذفها من القائمة.
                </p>
              </div>
            )}
          </div>

          {/* Features */}
          <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-md p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[var(--admin-text)] border-b border-[var(--admin-border)] pb-2">مميزات المنتج</h2>
            <p className="text-xs text-[var(--admin-text-muted)]">كل سطر = ميزة تظهر في صفحة المنتج</p>
            <textarea
              className={inputCls + ' h-24 resize-none text-xs'}
              value={featuresText}
              onChange={e => setFeaturesText(e.target.value)}
              placeholder={"تصميم احترافي قابل للتخصيص\nصيغة PDF و Word\nضمان استرداد المال"}
            />
          </div>
        </div>

        {/* RIGHT — Image & File */}
        <div className="space-y-4">
          <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-md p-5 space-y-4">
            <div className="border-b border-[var(--admin-border)] pb-2 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-[var(--admin-text)] flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-emerald-500" />
                  <span>صور المنتج ({images.length})</span>
                </h2>
                <p className="text-[11px] text-[var(--admin-text-muted)] mt-0.5">
                  يمكنك إضافة أكثر من صورة، الصورة الأولى هي الغلاف الرئيسي للمنتج
                </p>
              </div>
              {images.length > 0 && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  {images.length} {images.length === 1 ? 'صورة' : 'صور'}
                </span>
              )}
            </div>

            {/* Primary Cover Image Preview */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-[var(--admin-text-muted)] block">
                الصورة الرئيسية (الغلاف المعروض في المتجر):
              </span>
              <div className="aspect-square w-full rounded-xl border-2 border-[var(--admin-border)] overflow-hidden flex items-center justify-center bg-[var(--admin-bg)] relative group shadow-sm">
                {images.length > 0 && images[0] ? (
                  <>
                    <img src={images[0]} alt="صورة المنتج الرئيسية" className="w-full h-full object-contain p-2" />
                    <span className="absolute top-2 right-2 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold shadow-md flex items-center gap-1">
                      <span>🌟</span>
                      <span>الصورة الرئيسية</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(0)}
                      className="absolute top-2 left-2 px-2 py-1 rounded-lg bg-rose-600/90 hover:bg-rose-600 text-white text-xs flex items-center gap-1 shadow transition cursor-pointer"
                      title="حذف هذه الصورة"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>إزالة</span>
                    </button>
                  </>
                ) : (
                  <div className="text-center text-[var(--admin-text-muted)] text-xs p-4">
                    <Upload className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    <p>لا توجد صور مضافة بعد</p>
                  </div>
                )}
              </div>
            </div>

            {/* Thumbnails Gallery Grid */}
            {images.length > 1 && (
              <div className="space-y-2">
                <span className="text-xs font-bold text-[var(--admin-text-muted)] block">
                  جميع صور المعرض ({images.length}):
                </span>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {images.map((img, idx) => (
                    <div
                      key={idx}
                      className={`relative aspect-square rounded-lg border-2 overflow-hidden bg-[var(--admin-bg)] group transition-all ${
                        idx === 0
                          ? 'border-emerald-500 shadow-xs ring-1 ring-emerald-500'
                          : 'border-[var(--admin-border)] hover:border-slate-400'
                      }`}
                    >
                      <img src={img} alt={`صورة ${idx + 1}`} className="w-full h-full object-cover" />
                      
                      {/* Index badge */}
                      <span className={`absolute top-1 right-1 text-[9px] font-bold px-1.5 py-0.5 rounded ${
                        idx === 0 ? 'bg-emerald-600 text-white' : 'bg-black/60 text-white'
                      }`}>
                        {idx === 0 ? 'رئيسية' : `#${idx + 1}`}
                      </span>

                      {/* Hover action overlay */}
                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1 p-1">
                        {idx !== 0 && (
                          <button
                            type="button"
                            onClick={() => handleSetPrimaryImage(idx)}
                            className="px-1.5 py-0.5 bg-emerald-600 hover:bg-emerald-500 text-white text-[9px] font-bold rounded shadow transition cursor-pointer"
                            title="تعيين كغلاف رئيسي"
                          >
                            اجعلها الغلاف
                          </button>
                        )}
                        <div className="flex items-center gap-1">
                          {idx > 0 && (
                            <button
                              type="button"
                              onClick={() => handleMoveImage(idx, idx - 1)}
                              className="p-1 bg-white/20 hover:bg-white/40 text-white rounded text-[10px] cursor-pointer"
                              title="تحريك للأمام"
                            >
                              ▶
                            </button>
                          )}
                          {idx < images.length - 1 && (
                            <button
                              type="button"
                              onClick={() => handleMoveImage(idx, idx + 1)}
                              className="p-1 bg-white/20 hover:bg-white/40 text-white rounded text-[10px] cursor-pointer"
                              title="تحريك للخلف"
                            >
                              ◀
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemoveImage(idx)}
                            className="p-1 bg-rose-600 hover:bg-rose-500 text-white rounded text-[10px] cursor-pointer"
                            title="حذف"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Upload Buttons */}
            <div className="space-y-2 pt-1">
              <label className="block w-full cursor-pointer">
                <span className="flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-xl border border-dashed border-[var(--admin-border)] hover:border-emerald-500 bg-[var(--admin-bg)] hover:bg-[var(--admin-hover)] text-xs font-bold text-[var(--admin-text)] transition-all shadow-xs">
                  {imageUploading ? <Loader2 className="w-4 h-4 animate-spin text-emerald-500" /> : <Upload className="w-4 h-4 text-emerald-500" />}
                  <span>{imageUploading ? 'جاري ضغط ومعالجة الصور...' : '+ رفع صور من الحاسوب (اختيار متعدد)'}</span>
                </span>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  className="hidden"
                  onChange={handleImageUpload}
                  disabled={imageUploading}
                />
              </label>
              {compressNotice && (
                <p className="text-[11px] font-bold text-emerald-500 bg-emerald-500/10 border border-emerald-500/25 rounded-lg px-3 py-1.5">
                  ⚡ {compressNotice}
                </p>
              )}

              {/* Add by URL */}
              <div className="pt-2 border-t border-[var(--admin-border)]">
                <label className="block text-[11px] font-bold text-[var(--admin-text-muted)] mb-1">
                  أو إضافة صورة عبر رابط مباشر (URL):
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    className={inputCls + ' text-xs flex-1'}
                    value={newImageUrl}
                    onChange={e => setNewImageUrl(e.target.value)}
                    placeholder="https://example.com/image.jpg"
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddImageUrl();
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleAddImageUrl}
                    className="px-3 py-1.5 rounded-md bg-[var(--admin-hover)] border border-[var(--admin-border)] text-xs font-bold text-[var(--admin-text)] hover:border-emerald-500 transition-colors cursor-pointer"
                  >
                    إضافة
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-md p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[var(--admin-text)] border-b border-[var(--admin-border)] pb-2">رابط الملف (fileUrl)</h2>
            <p className="text-xs text-[var(--admin-text-muted)]">رابط التحميل المباشر للمنتج الرقمي</p>
            <input className={inputCls} value={form.fileUrl || ''} onChange={e => set('fileUrl', e.target.value)} placeholder="https://..." />
          </div>

          <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-md p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[var(--admin-border)] pb-2">
              <div className="flex items-center gap-2">
                <span className="text-emerald-500">🛡️</span>
                <h2 className="text-sm font-semibold text-[var(--admin-text)]">شارة الضمان للمنتج (Warranty)</h2>
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-bold">
                <input
                  type="checkbox"
                  checked={Boolean(form.hasWarranty)}
                  onChange={e => set('hasWarranty', e.target.checked)}
                  className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                />
                <span className={form.hasWarranty ? 'text-emerald-500' : 'text-[var(--admin-text-muted)]'}>
                  {form.hasWarranty ? 'مفعّل' : 'غير مضمون'}
                </span>
              </label>
            </div>
            <p className="text-xs text-[var(--admin-text-muted)]">فعّل هذا الخيار فقط للمنتجات التي تشمل ضماناً؛ لن تظهر شارة الضمان على المنتجات غير المفعّل فيها.</p>
            {form.hasWarranty && (
              <input
                className={inputCls}
                value={form.warrantyText || ''}
                onChange={e => set('warrantyText', e.target.value)}
                placeholder="مثال: ضمان رسمي كامل طوال مدة الاشتراك (اختياري)"
              />
            )}
          </div>

          <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-md p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[var(--admin-border)] pb-2">
              <div className="flex items-center gap-2">
                <span className="text-emerald-500">❓</span>
                <h2 className="text-sm font-semibold text-[var(--admin-text)]">الأسئلة الشائعة للمنتج (FAQ)</h2>
                {faqs.length > 0 && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">
                    {faqs.length}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setFaqs(prev => [...prev, { question: '', answer: '' }])}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة سؤال</span>
              </button>
            </div>
            <p className="text-xs text-[var(--admin-text-muted)]">
              أضف أسئلة وأجوبة مخصصة لهذا المنتج؛ تظهر أسفل صفحة المنتج بتصميم قائمة قابلة للفتح والطي. (إذا تُركت فارغة تظهر الأسئلة الافتراضية للمتجر)
            </p>
            {faqs.length > 0 && (
              <div className="space-y-3">
                {faqs.map((item, idx) => (
                  <div key={idx} className="p-3 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-bg)] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[var(--admin-text-muted)]">سؤال #{idx + 1}</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => setFaqs(prev => {
                            const next = [...prev];
                            [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                            return next;
                          })}
                          className="p-1 rounded text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] disabled:opacity-30 cursor-pointer"
                          title="تحريك للأعلى"
                        >
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === faqs.length - 1}
                          onClick={() => setFaqs(prev => {
                            const next = [...prev];
                            [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                            return next;
                          })}
                          className="p-1 rounded text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] disabled:opacity-30 cursor-pointer"
                          title="تحريك للأسفل"
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setFaqs(prev => prev.filter((_, i) => i !== idx))}
                          className="p-1 rounded text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                          title="حذف السؤال"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <input
                      className={inputCls}
                      value={item.question}
                      onChange={e => setFaqs(prev => prev.map((f, i) => i === idx ? { ...f, question: e.target.value } : f))}
                      placeholder="السؤال (مثال: هل يتم التفعيل على حسابي الشخصي؟)"
                    />
                    <textarea
                      className={inputCls + ' h-20 resize-y'}
                      value={item.answer}
                      onChange={e => setFaqs(prev => prev.map((f, i) => i === idx ? { ...f, answer: e.target.value } : f))}
                      placeholder="الإجابة التفصيلية..."
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-md p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[var(--admin-text)] border-b border-[var(--admin-border)] pb-2 flex items-center gap-2">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 text-[#0088cc]">
                <path d="M22 2L11 13" />
                <path d="M22 2L15 22L11 13L2 9L22 2Z" />
              </svg>
              <span>زر التواصل (تلغرام أو واتساب)</span>
            </h2>
            <p className="text-xs text-[var(--admin-text-muted)]">أدخل رابط تلغرام (https://t.me/...) ليظهر باللون الأزرق أو رابط واتساب (https://wa.me/...) ليظهر باللون الأخضر</p>
            <input className={inputCls} value={form.telegramLink || ''} onChange={e => set('telegramLink', e.target.value)} placeholder="https://t.me/... أو https://wa.me/..." />
          </div>

          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-md bg-[var(--admin-primary)] text-[var(--admin-bg)] font-semibold text-sm hover:opacity-90 disabled:opacity-60 transition"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{saving ? 'جاري الحفظ في Firestore...' : isEdit ? 'حفظ التعديلات' : 'إضافة المنتج'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
