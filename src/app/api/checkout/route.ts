import { NextRequest, NextResponse } from 'next/server';
import { getChargilyClient, isChargilyConfigured } from '@/lib/chargily';
import { createOneClickPaymentLink } from '@/lib/oneclick';
import { adminDb, adminMessaging } from '@/lib/firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from '@/lib/firebase';
import { doc, setDoc, getDoc, updateDoc } from 'firebase/firestore';
import { INITIAL_PRODUCTS } from '@/lib/seed-data';
import { Product } from '@/types';
import crypto from 'crypto';
import { checkoutSchema } from '@/lib/validations';
import { sendManualPaymentAdminEmail } from '@/lib/email';
import { adminAuth } from '@/lib/firebaseAdmin';

async function notifyAdminsOfNewOrder(orderData: any, baseUrl: string) {
  try {
    if (!adminMessaging || !adminDb) return;
    
    // Fetch users with admin role or the specific admin email
    const adminsSnap = await adminDb.collection('users').where('role', '==', 'admin').get();
    const ownerSnap = await adminDb.collection('users').where('email', 'in', ['loktech.dz@gmail.com', 'admin@lokstor.dz', 'admin@lokstor.com']).get();
    
    const adminTokens = new Set<string>();
    
    adminsSnap.docs.forEach((d: any) => {
      if (d.data().fcmToken) adminTokens.add(d.data().fcmToken);
    });
    ownerSnap.docs.forEach((d: any) => {
      if (d.data().fcmToken) adminTokens.add(d.data().fcmToken);
    });
    
    const tokensArray = Array.from(adminTokens);

    if (tokensArray.length > 0) {
      const notifTitle = 'طلب جديد قيد الانتظار! 🛍️';
      const notifBody = `طلب جديد من ${orderData.customerName} بقيمة ${orderData.productPrice} د.ج`;
      
      // Admin push notifications are received on mobile phones / remote devices.
      // If baseUrl is localhost (e.g. testing locally), point to production so the admin can open it on mobile!
      const adminBaseUrl = (!baseUrl || baseUrl.includes('localhost') || baseUrl.includes('127.0.0.1'))
        ? (process.env.NEXT_PUBLIC_BASE_URL || 'https://lokstor.vercel.app').replace(/\/$/, '')
        : baseUrl.replace(/\/$/, '');
      const notifUrl = `${adminBaseUrl}/admin/orders?search=${orderData.id}`;

      await adminMessaging.sendEachForMulticast({
        tokens: tokensArray,
        data: {
          title: notifTitle,
          body: notifBody,
          url: notifUrl,
          tag: 'lokstor-order',
          orderId: String(orderData.id || ''),
          sound: 'default'
        },
        webpush: {
          headers: {
            Urgency: 'high',
            TTL: '86400'
          },
          fcmOptions: {
            link: notifUrl
          }
        },
        android: {
          priority: 'high'
        }
      });
    }
  } catch (err) {
    console.warn('Failed to dispatch new order push notification:', err);
  }
}

// Safe lightweight string sanitizer (No heavy/broken serverless libraries like JSDOM)
function sanitizeText(str: string): string {
  if (!str) return '';
  return str.replace(/[<>]/g, '').trim();
}

// Firestore-based Rate Limiter helper
async function checkRateLimit(ip: string): Promise<boolean> {
  if (!adminDb) return false; // fail closed — no DB, no orders
  try {
    const rlRef = adminDb.collection('rateLimits').doc(ip);
    const docSnap = await rlRef.get();
    
    const now = Date.now();
    const limit = 20; // max 20 requests per minute
    const windowMs = 60000;
    
    if (docSnap.exists) {
      const data = docSnap.data()!;
      if (now - data.lastRequest < windowMs) {
        if (data.count >= limit) return false;
        await rlRef.update({ count: data.count + 1 });
      } else {
        await rlRef.update({ count: 1, lastRequest: now });
      }
    } else {
      await rlRef.set({ count: 1, lastRequest: now });
    }
    return true;
  } catch (error) {
    console.error('Rate limit error:', error);
    return true; // fail open
  }
}

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || '127.0.0.1';
    
    // 1. Rate Limiting Check
    const allowed = await checkRateLimit(ip);
    if (!allowed) {
      return NextResponse.json({ success: false, error: 'لقد تجاوزت الحد المسموح من الطلبات. يرجى المحاولة بعد دقيقة.' }, { status: 429 });
    }

    let body: any;
    try {
      body = await req.json();
    } catch (parseErr) {
      return NextResponse.json({ success: false, error: 'تنسيق البيانات غير صحيح.' }, { status: 400 });
    }

    const authHeader = req.headers.get('Authorization');
    let userId = 'guest';
    let tokenEmail = '';

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const idToken = authHeader.split('Bearer ')[1];
      try {
        const decodedToken = await adminAuth.verifyIdToken(idToken);
        userId = decodedToken.uid;
        tokenEmail = decodedToken.email || '';
      } catch (e) {
        console.warn('IdToken verification failed or expired, proceeding as guest if email provided');
      }
    }

    // 2. Server-side Validation with Zod
    const validationResult = checkoutSchema.safeParse(body);
    if (!validationResult.success) {
      const issues = validationResult.error.issues.map(i => i.message).join('، ');
      return NextResponse.json(
        { success: false, error: issues || 'بيانات غير صالحة', details: validationResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { productId, customerName, customerPhone, paymentMethod = 'chargily', customAmount, variantId, customFieldsData, fcmToken, quantity = 1, discountCode, customerEmail, cartItems } = validationResult.data as any;

    // 3. Clean inputs
    const cleanEmail = sanitizeText(tokenEmail || customerEmail || '').toLowerCase().trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return NextResponse.json({ success: false, error: 'يرجى إدخال بريد إلكتروني صالح لتسليم الطلب.' }, { status: 400 });
    }
    const cleanName = sanitizeText(customerName) || (tokenEmail ? tokenEmail.split('@')[0] : 'عميل');
    const cleanPhone = customerPhone ? sanitizeText(customerPhone) : undefined;

    const DEFAULT_COD_VARIANTS = [
      { id: 'cod_80', name: '80 CP', price: 290, image: '/images/game-coin.jpg' },
      { id: 'cod_420', name: '420 CP', price: 1390, image: '/images/game-coin.jpg' },
      { id: 'cod_880', name: '880 CP', price: 2690, image: '/images/game-coin.jpg' },
      { id: 'cod_2400', name: '2400 CP', price: 6790, image: '/images/game-coin.jpg' },
      { id: 'cod_5000', name: '5000 CP', price: 13990, image: '/images/game-coin.jpg' },
      { id: 'cod_10800', name: '10800 CP', price: 29500, image: '/images/game-coin.jpg' },
      { id: 'cod_pass_w', name: 'تذكرة الإمداد الأسبوعية', price: 290, image: '/images/game-coin.jpg' },
      { id: 'cod_pass_m', name: 'تذكرة الإمداد الشهرية', price: 990, image: '/images/game-coin.jpg' },
    ];

    async function fetchProductById(pid: string): Promise<Product | null> {
      if (adminDb) {
        try {
          const prodDoc = await adminDb.collection('products').doc(pid).get();
          if (prodDoc.exists) return { id: prodDoc.id, ...prodDoc.data() } as Product;
        } catch (e) {}
      }
      try {
        const docSnap = await getDoc(doc(db, 'products', pid));
        if (docSnap.exists()) return { id: docSnap.id, ...docSnap.data() } as Product;
      } catch (err) {}
      return INITIAL_PRODUCTS.find((p) => p.id === pid) || null;
    }

    let product: Product | null = null;
    let finalOrderPrice = 0;
    let selectedVariantObj: any = null;
    let resolvedCartItems: any[] | null = null;

    if (productId === 'cart' && Array.isArray(cartItems) && cartItems.length > 0) {
      resolvedCartItems = [];
      for (const ci of cartItems) {
        const [rawId, ...rest] = String(ci.id).split('_');
        const itemVariantId = rest.join('_');
        const itemQty = Math.max(1, Number(ci.quantity || 1));
        const p = await fetchProductById(rawId);
        if (!p) {
          return NextResponse.json({ success: false, error: 'أحد المنتجات في السلة غير موجود أو تم حذفه' }, { status: 404 });
        }
        const itemOutOfStock = Boolean(
          p.status === 'out_of_stock' ||
          (p.stockType === 'numeric'
            ? (!p.unlimitedStock && typeof p.stock === 'number' && p.stock <= 0)
            : (p.stockLinks && Array.isArray(p.stockLinks) ? p.stockLinks.length === 0 : typeof p.stock === 'number' && p.stock <= 0))
        );
        if (itemOutOfStock) {
          return NextResponse.json({ success: false, error: `عذراً، نفذت كمية "${p.name}" من المخزون.` }, { status: 400 });
        }

        let unitPrice = Number(p.price || 0);
        let itemName = p.name;
        if (itemVariantId) {
          const foundVar = p.variants?.find((v: any) => v.id === itemVariantId) || DEFAULT_COD_VARIANTS.find((v: any) => v.id === itemVariantId);
          if (foundVar) {
            unitPrice = Number(foundVar.price);
            itemName = `${p.name} (${foundVar.name})`;
          }
        }
        finalOrderPrice += unitPrice * itemQty;
        resolvedCartItems.push({
          id: rawId,
          variantId: itemVariantId || undefined,
          name: itemName,
          price: unitPrice,
          quantity: itemQty,
          imageUrl: (p.imageUrl || p.image || '').replace(/^"+|"+$/g, ''),
        });
      }

      const combinedName = resolvedCartItems
        .map((i) => (i.quantity > 1 ? `${i.name} ×${i.quantity}` : i.name))
        .join(' + ');

      product = {
        id: 'cart',
        name: combinedName,
        price: finalOrderPrice,
        currency: 'dzd',
        type: 'digital',
      } as Product;
    } else {
      // 4. Fetch Single Product from Firestore or local fallback
      product = await fetchProductById(productId);

      if (!product) {
        return NextResponse.json({ success: false, error: 'المنتج المطلوب غير موجود أو تم حذفه' }, { status: 404 });
      }

      const isOutOfStock = Boolean(
        product.status === 'out_of_stock' ||
        (product.stockType === 'numeric'
          ? (!product.unlimitedStock && typeof product.stock === 'number' && product.stock <= 0)
          : (product.stockLinks && Array.isArray(product.stockLinks) ? product.stockLinks.length === 0 : typeof product.stock === 'number' && product.stock <= 0))
      );
      if (isOutOfStock) {
        return NextResponse.json(
          { success: false, error: 'عذراً، لقد تم نفاذ كمية هذا المنتج من المخزون حالياً ولا يمكن إتمام عملية الشراء.' },
          { status: 400 }
        );
      }

      if (quantity > 1) {
        const availableStock = product.stockType === 'units'
          ? (product.stockLinks?.length ?? 0)
          : (product.unlimitedStock ? Infinity : (product.stock ?? 0));
        if (availableStock !== Infinity && quantity > availableStock) {
          return NextResponse.json(
            { success: false, error: `الكمية المطلوبة (${quantity}) تتجاوز المخزون المتوفر (${availableStock}).` },
            { status: 400 }
          );
        }
      }

      finalOrderPrice = product.price;
      if (variantId) {
        let foundVar = product.variants?.find((v: any) => v.id === variantId);
        if (!foundVar) {
          foundVar = DEFAULT_COD_VARIANTS.find((v: any) => v.id === variantId);
        }
        if (foundVar) {
          finalOrderPrice = Number(foundVar.price);
          selectedVariantObj = {
            id: foundVar.id,
            name: foundVar.name,
            price: Number(foundVar.price),
            image: foundVar.image || '/images/game-coin.jpg',
          };
        }
      } else if (product.priceUnspecified && customAmount && customAmount > 0) {
        finalOrderPrice = Number(customAmount);
      }
    }

    // 5. Generate Order ID & Guest Access Token
    const orderId = 'ord_' + crypto.randomBytes(8).toString('hex');
    const guestAccessToken = crypto.randomBytes(16).toString('hex');
    
    // Dynamic Base URL detection (works on Vercel, localhost, custom domains)
    const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
    const proto = req.headers.get('x-forwarded-proto') || 'https';
    const baseUrl = host ? `${proto}://${host}` : (process.env.NEXT_PUBLIC_BASE_URL || 'https://lokstor.vercel.app');

    // 5.6. Handle Discount Code Server-Side
    let appliedDiscount: any = null;
    let discountUsageKey: string | null = null;
    let discountDocId: string | null = null;
    
    if (discountCode && adminDb && cleanEmail) {
      const codeStr = String(discountCode).trim().toUpperCase();
      const snap = await adminDb.collection('discountCodes').where('code', '==', codeStr).limit(1).get();
      
      if (!snap.empty) {
        const docSnap = snap.docs[0];
        const data = docSnap.data();
        discountDocId = docSnap.id;
        
        // Re-validate all rules
        const isActive = data.isActive !== false;
        const notExpired = !data.expiresAt || data.expiresAt > Date.now();
        const underMaxUsage = !data.maxUsage || (data.usageCount || 0) < data.maxUsage;
        const validScope = data.scope !== 'product' || data.productId === productId;
        const validMinOrder = !data.minOrderAmount || finalOrderPrice >= data.minOrderAmount;
        
        if (isActive && notExpired && underMaxUsage && validScope && validMinOrder) {
          // Check per-email usage
          discountUsageKey = `${docSnap.id}_${cleanEmail.replace(/[^a-z0-9@._-]/gi, '_')}`;
          const usageSnap = await adminDb.collection('discountUsages').doc(discountUsageKey).get();
          
          if (!usageSnap.exists) {
            // Valid! Apply discount
            const originalPrice = finalOrderPrice;
            if (data.type === 'percentage') {
              finalOrderPrice = Math.max(0, Math.round(originalPrice * (1 - data.value / 100)));
            } else {
              finalOrderPrice = Math.max(0, originalPrice - data.value);
            }
            appliedDiscount = {
              id: discountDocId,
              code: data.code,
              type: data.type,
              value: data.value,
              originalPrice,
              discountedPrice: finalOrderPrice,
              savings: originalPrice - finalOrderPrice,
            };
          }
        }
      }
    }

    // 6. Create Order object without undefined fields (Strictly sanitized for Firestore)
    const orderData: any = {
      id: orderId,
      productId: product.id,
      productName: selectedVariantObj ? `${product.name} (${selectedVariantObj.name})` : product.name,
      productPrice: finalOrderPrice,
      currency: product.currency || 'dzd',
      customerName: cleanName,
      customerEmail: cleanEmail,
      paymentMethod,
      status: 'pending',
      createdAt: Date.now(),
      fcmToken: fcmToken || null,
      userId,
      guestAccessToken,
      quantity,
    };

    if (selectedVariantObj) {
      orderData.selectedVariant = selectedVariantObj;
    }
    if (resolvedCartItems && resolvedCartItems.length > 0) {
      orderData.cartItems = resolvedCartItems;
      orderData.metadata = { items: resolvedCartItems };
    }
    if (customFieldsData && typeof customFieldsData === 'object' && Object.keys(customFieldsData).length > 0) {
      orderData.customFieldsData = customFieldsData;
    }
    if (cleanPhone) {
      orderData.customerPhone = cleanPhone;
    }
    if (appliedDiscount) {
      orderData.discount = appliedDiscount;
    }

    // Safety check: remove any undefined keys
    Object.keys(orderData).forEach(key => {
      if (orderData[key] === undefined) {
        delete orderData[key];
      }
    });

    let dbBinanceUid = '427636242';
    let dbBinanceAddress = '0xf0782cc454c9f0b273a11aba636fac62f18b24dd';
    let dbRedotpayId = '1622725404';
    let dbRedotpayName = 'Lokmanosky';

    // Verify payment gateway is enabled in store settings
    if (adminDb) {
      try {
        const storeSnap = await adminDb.collection('settings').doc('store').get();
        if (storeSnap.exists) {
          const storeData = storeSnap.data();
          if (storeData?.binanceUid) dbBinanceUid = storeData.binanceUid;
          if (storeData?.binanceAddress) dbBinanceAddress = storeData.binanceAddress;
          if (storeData?.redotpayId) dbRedotpayId = storeData.redotpayId;
          if (storeData?.redotpayAccountName) dbRedotpayName = storeData.redotpayAccountName;
          const storeGateways = storeData?.paymentGateways;
          if (storeGateways) {
            if (paymentMethod === 'chargily' && storeGateways.chargilyEnabled === false) {
              return NextResponse.json({ success: false, error: 'بوابة دفع شارجيلي متوقفة حالياً' }, { status: 400 });
            }
            if (paymentMethod === 'oneclick' && storeGateways.oneclickEnabled === false) {
              return NextResponse.json({ success: false, error: 'بوابة دفع OneClickDz متوقفة حالياً' }, { status: 400 });
            }
            if (paymentMethod === 'binance' && storeGateways.binanceEnabled === false) {
              return NextResponse.json({ success: false, error: 'طريقة دفع بايننس متوقفة حالياً' }, { status: 400 });
            }
            if (paymentMethod === 'redotpay' && storeGateways.redotpayEnabled === false) {
              return NextResponse.json({ success: false, error: 'طريقة دفع ريدوت باي متوقفة حالياً' }, { status: 400 });
            }
          }
        }
      } catch (gtErr) {
        console.warn('Error reading gateway settings:', gtErr);
      }
    }

    // 6.5. Handle Binance Checkout
    if (paymentMethod === 'binance') {
      orderData.paymentMethod = 'binance';
      orderData.binanceUid = dbBinanceUid;
      (orderData as any).binanceAddress = dbBinanceAddress;
      orderData.status = 'pending';

      if (!adminDb) throw new Error('adminDb not initialized');
      
      const batch = adminDb.batch();
      batch.set(adminDb.collection('orders').doc(orderId), orderData);
      if (appliedDiscount && discountUsageKey && discountDocId) {
        batch.set(adminDb.collection('discountUsages').doc(discountUsageKey), { usedAt: Date.now(), orderId, email: cleanEmail });
        batch.update(adminDb.collection('discountCodes').doc(discountDocId), { usageCount: FieldValue.increment(1) } as any);
      }
      await batch.commit();
      
      // Notify admins via push notification
      await notifyAdminsOfNewOrder(orderData, baseUrl);

      // Send manual review notification email to Admin ONLY (No customer email)
      try {
        await sendManualPaymentAdminEmail({
          order: orderData,
          paymentMethod: 'binance',
        });
      } catch (mailErr) {
        console.warn('Failed to send Binance manual review email:', mailErr);
      }

      return NextResponse.json({
        success: true,
        orderId,
        guestAccessToken,
        paymentMethod: 'binance',
      });
    }

    // 6.6. Handle RedotPay Checkout
    if (paymentMethod === 'redotpay') {
      orderData.paymentMethod = 'redotpay';
      orderData.redotpayId = dbRedotpayId;
      orderData.redotpayName = dbRedotpayName;
      orderData.status = 'pending';

      if (!adminDb) throw new Error('adminDb not initialized');
      
      const batch = adminDb.batch();
      batch.set(adminDb.collection('orders').doc(orderId), orderData);
      if (appliedDiscount && discountUsageKey && discountDocId) {
        batch.set(adminDb.collection('discountUsages').doc(discountUsageKey), { usedAt: Date.now(), orderId, email: cleanEmail });
        batch.update(adminDb.collection('discountCodes').doc(discountDocId), { usageCount: FieldValue.increment(1) } as any);
      }
      await batch.commit();

      // Notify admins via push notification
      await notifyAdminsOfNewOrder(orderData, baseUrl);

      // Send manual review notification email to Admin ONLY (No customer email)
      try {
        await sendManualPaymentAdminEmail({
          order: orderData,
          paymentMethod: 'redotpay',
        });
      } catch (mailErr) {
        console.warn('Failed to send RedotPay manual review email:', mailErr);
      }

      return NextResponse.json({
        success: true,
        orderId,
        guestAccessToken,
        paymentMethod: 'redotpay',
      });
    }

    // 6.7. Handle OneClickDz (Navio OCPay) Checkout
    if (paymentMethod === 'oneclick') {
      orderData.paymentMethod = 'oneclick';
      orderData.status = 'pending';

      if (!adminDb) throw new Error('adminDb not initialized');

      // Fetch custom OneClick API Key from private settings if available
      let customOneClickKey = '';
      try {
        const privateSnap = await adminDb.collection('settings').doc('private').get();
        if (privateSnap.exists) {
          customOneClickKey = privateSnap.data()?.oneclickApiKey || '';
        }
      } catch (err) {}

      const oneclickResult = await createOneClickPaymentLink({
        amount: finalOrderPrice * quantity,
        productName: product.name,
        orderId,
        guestAccessToken,
        baseUrl,
        customerEmail: cleanEmail,
        customerName: cleanName,
        customerPhone: cleanPhone,
        customKey: customOneClickKey,
      });

      if (!oneclickResult.success || !oneclickResult.paymentUrl) {
        return NextResponse.json(
          { success: false, error: oneclickResult.error || 'فشل إنشاء رابط الدفع عبر OneClickDz' },
          { status: 500 }
        );
      }

      orderData.oneclickPaymentRef = oneclickResult.paymentRef;
      orderData.oneclickPaymentUrl = oneclickResult.paymentUrl;

      const batch = adminDb.batch();
      batch.set(adminDb.collection('orders').doc(orderId), orderData);
      if (appliedDiscount && discountUsageKey && discountDocId) {
        batch.set(adminDb.collection('discountUsages').doc(discountUsageKey), { usedAt: Date.now(), orderId, email: cleanEmail });
        batch.update(adminDb.collection('discountCodes').doc(discountDocId), { usageCount: FieldValue.increment(1) } as any);
      }
      await batch.commit();

      // Notify admins via push notification
      await notifyAdminsOfNewOrder(orderData, baseUrl);

      return NextResponse.json({
        success: true,
        checkoutUrl: oneclickResult.paymentUrl,
        orderId,
        guestAccessToken,
        paymentMethod: 'oneclick',
      });
    }

    // Save initial order for Chargily
    if (!adminDb) throw new Error('adminDb not initialized');
    
    const batch = adminDb.batch();
    batch.set(adminDb.collection('orders').doc(orderId), orderData);
    if (appliedDiscount && discountUsageKey && discountDocId) {
      batch.set(adminDb.collection('discountUsages').doc(discountUsageKey), { usedAt: Date.now(), orderId, email: tokenEmail });
      batch.update(adminDb.collection('discountCodes').doc(discountDocId), { usageCount: FieldValue.increment(1) } as any);
    }
    await batch.commit();

    // Notify admins via push notification
    await notifyAdminsOfNewOrder(orderData, baseUrl);

    // 7. Create Chargily Checkout
    let customChargilyKey = '';
    try {
      const privateSnap = await adminDb.collection('settings').doc('private').get();
      if (privateSnap.exists) {
        customChargilyKey = privateSnap.data()?.chargilyApiKey || '';
      }
    } catch (err) {}

    if (isChargilyConfigured(customChargilyKey)) {
      const chargily = getChargilyClient(customChargilyKey);
      let customerId: string | undefined = undefined;

      try {
        const customer = await chargily.createCustomer({
          name: cleanName,
          email: cleanEmail,
        });
        if (customer && customer.id) {
          customerId = customer.id;
        }
      } catch (custErr: any) {
        console.warn('Chargily createCustomer notice:', custErr?.message || custErr);
      }

      const checkoutPayload: any = {
        amount: finalOrderPrice * quantity,
        currency: 'dzd',
        success_url: `${baseUrl}/success?order_id=${orderId}&token=${guestAccessToken}`,
        failure_url: `${baseUrl}/failure?order_id=${orderId}`,
        webhook_endpoint: `${baseUrl}/api/webhook/chargily`,
        description: `طلب شراء: ${product.name}`,
        metadata: {
          order_id: orderId,
          customer_email: cleanEmail,
        },
      };

      if (customerId) {
        checkoutPayload.customer_id = customerId;
      }

      const checkout = await chargily.createCheckout(checkoutPayload);

      const updatePayload = {
        chargilyInvoiceId: checkout.id,
        chargilyCheckoutUrl: checkout.checkout_url,
      };

      if (!adminDb) throw new Error('adminDb not initialized');
      await adminDb.collection('orders').doc(orderId).update(updatePayload);

      return NextResponse.json({
        success: true,
        checkoutUrl: checkout.checkout_url,
        orderId,
        guestAccessToken,
      });
    } else {
      // Mock mode: blocked in production
      if (process.env.NODE_ENV === 'production') {
        console.error('Chargily is not configured. Cannot process payment in production.');
        return NextResponse.json(
          { success: false, error: 'Payment provider is not configured. Contact support.' },
          { status: 500 }
        );
      }
      // Mock mode fallback if Chargily keys are not yet configured on environment
      const mockCheckoutUrl = `${baseUrl}/success?order_id=${orderId}&token=${guestAccessToken}&mock=true`;
      const updatePayload = {
        chargilyInvoiceId: 'mock_inv_' + orderId,
        chargilyCheckoutUrl: mockCheckoutUrl,
      };

      if (!adminDb) throw new Error('adminDb not initialized');
      await adminDb.collection('orders').doc(orderId).update(updatePayload);

      return NextResponse.json({
        success: true,
        checkoutUrl: mockCheckoutUrl,
        orderId,
        guestAccessToken,
        isMock: true,
      });
    }
  } catch (error: any) {
    console.error('Checkout API error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'حدث خطأ أثناء معالجة الطلب في الخادم' },
      { status: 500 }
    );
  }
}
