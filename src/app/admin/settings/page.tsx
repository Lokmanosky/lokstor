'use client';

import { useState, useEffect } from 'react';
import { Save, Upload, Image as ImageIcon, Loader2, Lock, User, Eye, EyeOff, CheckCircle2, XCircle, KeyRound, Bell, DollarSign, CreditCard, Wallet, Zap, ShieldCheck, Sparkles, RotateCw, Wrench, ExternalLink, Link2 } from 'lucide-react';
import { useStoreSettings, saveStoreSettings } from '@/lib/store-settings';
import HeroPhrasesEditor from '@/components/admin/HeroPhrasesEditor';
import { useAuth } from '@/lib/auth-context';
import { updateProfile, updatePassword, EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';
import { doc, updateDoc, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { logAdminActivity } from '@/lib/admin-logger';

export default function SettingsPage() {
  const currentSettings = useStoreSettings();
  const { user } = useAuth();
  const { requestPermission, permissionStatus } = usePushNotifications();

  // Store settings
  const [storeName, setStoreName] = useState(currentSettings.storeName || 'Lokstor');
  const [logoUrl, setLogoUrl] = useState(currentSettings.logoImageUrl || '');
  const [adminNotificationEmail, setAdminNotificationEmail] = useState(currentSettings.adminNotificationEmail || 'admin@lokstor.dz');
  const [dollarRate, setDollarRate] = useState<number>(currentSettings.dollarRate || 250);
  const [showUsdGlobally, setShowUsdGlobally] = useState<boolean>(Boolean(currentSettings.showUsdGlobally));
  const [paymentGateways, setPaymentGateways] = useState({
    chargilyEnabled: currentSettings.paymentGateways?.chargilyEnabled ?? true,
    oneclickEnabled: currentSettings.paymentGateways?.oneclickEnabled ?? true,
    binanceEnabled: currentSettings.paymentGateways?.binanceEnabled ?? true,
    redotpayEnabled: currentSettings.paymentGateways?.redotpayEnabled ?? true,
  });
  const [oneclickApiKey, setOneclickApiKey] = useState(currentSettings.oneclickApiKey || '');
  const [chargilyApiKey, setChargilyApiKey] = useState(currentSettings.chargilyApiKey || '');
  const [redotpayId, setRedotpayId] = useState(currentSettings.redotpayId || '1622725404');
  const [redotpayAccountName, setRedotpayAccountName] = useState(currentSettings.redotpayAccountName || 'Lokmanosky');
  const [binanceUid, setBinanceUid] = useState(currentSettings.binanceUid || '427636242');
  const [binanceAddress, setBinanceAddress] = useState(currentSettings.binanceAddress || '0xf0782cc454c9f0b273a11aba636fac62f18b24dd');
  const [maintenanceMode, setMaintenanceMode] = useState(Boolean(currentSettings.maintenanceMode));
  const [maintenanceMessage, setMaintenanceMessage] = useState(currentSettings.maintenanceMessage || '');
  const [maintenanceRedirectUrl, setMaintenanceRedirectUrl] = useState(currentSettings.maintenanceRedirectUrl || '');
  const [maintenanceRedirectLabel, setMaintenanceRedirectLabel] = useState(currentSettings.maintenanceRedirectLabel || '');
  const [file, setFile] = useState<File | null>(null);
  const [storeLoading, setStoreLoading] = useState(false);
  const [storeMsg, setStoreMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [forceRefreshLoading, setForceRefreshLoading] = useState(false);
  const [forceRefreshConfirmOpen, setForceRefreshConfirmOpen] = useState(false);

  const handleForceRefreshAll = async () => {
    setForceRefreshConfirmOpen(false);
    setForceRefreshLoading(true);
    setStoreMsg(null);
    try {
      const token = user ? await user.getIdToken() : '';
      const now = Date.now();

      // 1. Call server API to clear in-memory cache and revalidate Next.js ISR
      try {
        await fetch('/api/admin/purge-cache', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          }
        });
      } catch (err) {
        console.warn('API purge call error, falling back to direct Firestore write:', err);
      }

      // 2. Direct Firestore update to broadcast immediately to all visitors via StoreSettingsProvider
      await setDoc(doc(db, 'settings', 'store'), {
        forceRefreshTimestamp: now,
        lastForcedRefreshBy: user?.email || 'admin'
      }, { merge: true });

      // 3. Log the administrative action
      await logAdminActivity({
        category: 'settings',
        actionType: 'update',
        title: 'فرض التحديث القسري ومسح الكاش للجميع',
        description: 'تم إرسال إشارة فورية لمسح الكاش (CacheStorage & ServiceWorker) وإعادة تحميل المتجر لدى جميع الزوار',
        metadata: { timestamp: now, initiatedBy: user?.email }
      });

      setStoreMsg({
        type: 'success',
        text: '⚡ تم فرض التحديث القسري ومسح الكاش بنجاح! سيتم تحديث المتصفح تلقائياً لدى جميع الزوار فوراً.'
      });
    } catch (err: any) {
      setStoreMsg({
        type: 'error',
        text: 'حدث خطأ أثناء إرسال أمر التحديث القسري: ' + (err?.message || 'خطأ غير معروف')
      });
    } finally {
      setForceRefreshLoading(false);
    }
  };

  // Account settings
  const [displayName, setDisplayName] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [accountLoading, setAccountLoading] = useState(false);
  const [accountMsg, setAccountMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [activeTab, setActiveTab] = useState<'store' | 'hero' | 'account'>('store');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab');
      if (tabParam === 'hero' || tabParam === 'account' || tabParam === 'store') {
        setActiveTab(tabParam as any);
      }
    }
  }, []);

  const [testNotifLoading, setTestNotifLoading] = useState(false);
  const [testNotifMsg, setTestNotifMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSendTestNotification = async () => {
    if (!user) return;
    setTestNotifLoading(true);
    setTestNotifMsg(null);
    try {
      const token = await user.getIdToken();
      const localFcmToken = typeof window !== 'undefined' ? localStorage.getItem('fcm_token') : null;
      const res = await fetch('/api/admin/test-notification', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ token: localFcmToken || undefined })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setTestNotifMsg({ type: 'success', text: 'تم إرسال الإشعار التجريبي! تفقد شريط إشعارات هاتفك الآن 🔔' });
      } else {
        setTestNotifMsg({ type: 'error', text: data.error || 'فشل إرسال الإشعار التجريبي' });
      }
    } catch (err: any) {
      setTestNotifMsg({ type: 'error', text: err.message || 'حدث خطأ في الاتصال' });
    } finally {
      setTestNotifLoading(false);
    }
  };

  useEffect(() => {
    setStoreName(currentSettings.storeName || 'Lokstor');
    setLogoUrl(currentSettings.logoImageUrl || '');
    if (currentSettings.adminNotificationEmail) {
      setAdminNotificationEmail(currentSettings.adminNotificationEmail);
    }
    if (currentSettings.dollarRate !== undefined) {
      setDollarRate(currentSettings.dollarRate);
    }
    if (currentSettings.showUsdGlobally !== undefined) {
      setShowUsdGlobally(Boolean(currentSettings.showUsdGlobally));
    }
    if (currentSettings.paymentGateways) {
      setPaymentGateways({
        chargilyEnabled: currentSettings.paymentGateways.chargilyEnabled ?? true,
        oneclickEnabled: currentSettings.paymentGateways.oneclickEnabled ?? true,
        binanceEnabled: currentSettings.paymentGateways.binanceEnabled ?? true,
        redotpayEnabled: currentSettings.paymentGateways.redotpayEnabled ?? true,
      });
    }
    if (currentSettings.oneclickApiKey !== undefined) {
      setOneclickApiKey(currentSettings.oneclickApiKey);
    }
    if (currentSettings.chargilyApiKey !== undefined) {
      setChargilyApiKey(currentSettings.chargilyApiKey);
    }
    if (currentSettings.redotpayId !== undefined) {
      setRedotpayId(currentSettings.redotpayId);
    }
    if (currentSettings.redotpayAccountName !== undefined) {
      setRedotpayAccountName(currentSettings.redotpayAccountName);
    }
    if (currentSettings.binanceUid !== undefined) {
      setBinanceUid(currentSettings.binanceUid);
    }
    if (currentSettings.binanceAddress !== undefined) {
      setBinanceAddress(currentSettings.binanceAddress);
    }
    if (currentSettings.maintenanceMode !== undefined) {
      setMaintenanceMode(Boolean(currentSettings.maintenanceMode));
    }
    if (currentSettings.maintenanceMessage !== undefined) {
      setMaintenanceMessage(currentSettings.maintenanceMessage);
    }
    if (currentSettings.maintenanceRedirectUrl !== undefined) {
      setMaintenanceRedirectUrl(currentSettings.maintenanceRedirectUrl);
    }
    if (currentSettings.maintenanceRedirectLabel !== undefined) {
      setMaintenanceRedirectLabel(currentSettings.maintenanceRedirectLabel);
    }
  }, [currentSettings]);

  useEffect(() => {
    if (user) setDisplayName(user.displayName || '');
  }, [user]);

  const fileToBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
    });

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setStoreLoading(true);
    setStoreMsg(null);
    try {
      let finalLogoUrl = logoUrl;
      if (file) {
        finalLogoUrl = await fileToBase64(file);
        setLogoUrl(finalLogoUrl);
      }
      await saveStoreSettings({
        storeName,
        logoImageUrl: finalLogoUrl,
        adminNotificationEmail: adminNotificationEmail.trim(),
        dollarRate: Number(dollarRate || 250),
        showUsdGlobally: Boolean(showUsdGlobally),
        paymentGateways,
        oneclickApiKey: oneclickApiKey.trim(),
        chargilyApiKey: chargilyApiKey.trim(),
        redotpayId: redotpayId.trim(),
        redotpayAccountName: redotpayAccountName.trim(),
        binanceUid: binanceUid.trim(),
        binanceAddress: binanceAddress.trim(),
        maintenanceMode: Boolean(maintenanceMode),
        maintenanceMessage: maintenanceMessage.trim(),
        maintenanceRedirectUrl: maintenanceRedirectUrl.trim(),
        maintenanceRedirectLabel: maintenanceRedirectLabel.trim(),
      });
      setStoreMsg({ type: 'success', text: 'تم حفظ إعدادات المتجر بنجاح!' });
      await logAdminActivity({
        category: 'settings',
        actionType: 'update',
        title: 'تعديل إعدادات المتجر',
        description: `تم تحديث اسم المتجر (${storeName})، سعر صرف الدولار (1$ = ${dollarRate} د.ج) وإيميل الإشعارات (${adminNotificationEmail.trim()})${file ? ' وتحديث الشعار' : ''}`,
        metadata: { storeName, dollarRate, adminNotificationEmail: adminNotificationEmail.trim(), logoChanged: Boolean(file) }
      });
    } catch (err: any) {
      setStoreMsg({ type: 'error', text: 'حدث خطأ أثناء الحفظ.' });
    } finally {
      setStoreLoading(false);
      setFile(null);
    }
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setAccountLoading(true);
    setAccountMsg(null);
    try {
      let changedName = false;
      let changedPass = false;
      // Update display name
      if (displayName.trim() && displayName !== user.displayName) {
        await updateProfile(user, { displayName: displayName.trim() });
        try { await updateDoc(doc(db, 'users', user.uid), { displayName: displayName.trim() }); } catch (_) {}
        changedName = true;
      }
      // Update password
      if (newPassword) {
        if (newPassword.length < 6) { setAccountMsg({ type: 'error', text: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.' }); return; }
        if (newPassword !== confirmPassword) { setAccountMsg({ type: 'error', text: 'كلمتا المرور غير متطابقتين.' }); return; }
        if (!currentPassword) { setAccountMsg({ type: 'error', text: 'أدخل كلمة المرور الحالية للتحقق.' }); return; }
        const credential = EmailAuthProvider.credential(user.email!, currentPassword);
        await reauthenticateWithCredential(user, credential);
        await updatePassword(user, newPassword);
        setCurrentPassword(''); setNewPassword(''); setConfirmPassword('');
        changedPass = true;
      }
      setAccountMsg({ type: 'success', text: 'تم حفظ التعديلات وتزامنت مع السحابة بنجاح!' });
      await logAdminActivity({
        category: 'settings',
        actionType: 'update',
        title: 'تحديث بيانات حساب الأدمن',
        description: `تم تحديث بيانات الحساب${changedName ? ` (تعديل الاسم إلى: ${displayName.trim()})` : ''}${changedPass ? ' (تغيير كلمة المرور)' : ''}`,
        metadata: { changedName, changedPass }
      });
    } catch (err: any) {
      const code = err?.code || '';
      let msg = 'حدث خطأ. حاول مجدداً.';
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential' || code === 'auth/invalid-login-credentials') {
        msg = 'كلمة المرور الحالية غير صحيحة. تحقق منها وأعد المحاولة.';
      } else if (code === 'auth/requires-recent-login') {
        msg = 'لأمان حسابك، سجّل الخروج وادخل مجدداً ثم حاول.';
      } else if (code === 'auth/too-many-requests') {
        msg = 'محاولات كثيرة جداً. انتظر دقيقة ثم حاول.';
      } else if (code === 'auth/weak-password') {
        msg = 'كلمة المرور الجديدة ضعيفة. استخدم 6 أحرف أو أكثر.';
      }
      setAccountMsg({ type: 'error', text: msg });
      setAccountMsg({ type: 'error', text: msg });
    } finally {
      setAccountLoading(false);
    }
  };

  const inputCls = "w-full bg-[var(--admin-bg)] border border-[var(--admin-border)] rounded-lg px-3 py-2.5 text-sm text-[var(--admin-text)] focus:outline-none focus:border-[var(--admin-primary)] transition-colors";
  const MsgBox = ({ msg }: { msg: { type: 'success' | 'error'; text: string } | null }) => msg ? (
    <div className={`p-3 rounded-lg text-sm font-medium flex items-center gap-2 ${msg.type === 'success' ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20' : 'bg-red-500/10 text-red-500 border border-red-500/20'}`}>
      {msg.type === 'success' ? <CheckCircle2 className="w-4 h-4 flex-shrink-0" /> : <XCircle className="w-4 h-4 flex-shrink-0" />}
      {msg.text}
    </div>
  ) : null;

  return (
    <div className={`space-y-6 ${activeTab === 'hero' ? 'max-w-4xl' : 'max-w-2xl'}`}>
      <div>
        <h1 className="text-xl font-semibold text-[var(--admin-text)]">الإعدادات</h1>
        <p className="text-sm text-[var(--admin-text-muted)] mt-1">إعدادات المتجر، عبارات الواجهة، والحساب الشخصي</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-[var(--admin-border)] overflow-x-auto no-scrollbar">
        {[
          { key: 'store' as const, label: 'إعدادات المتجر العامة', icon: <ImageIcon className="w-4 h-4" /> },
          { key: 'hero' as const, label: 'نصوص الواجهة (الهيرو)', icon: <Sparkles className="w-4 h-4" /> },
          { key: 'account' as const, label: 'الحساب الشخصي', icon: <KeyRound className="w-4 h-4" /> },
        ].map(t => (
          <button key={t.key} onClick={() => setActiveTab(t.key)}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
              activeTab === t.key
                ? 'border-[var(--admin-primary)] text-[var(--admin-primary)]'
                : 'border-transparent text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]'
            }`}>
            {t.icon}{t.label}
          </button>
        ))}
      </div>

      {/* Store Settings Tab */}
      {activeTab === 'store' && (
        <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-xl shadow-sm p-6">
          <form onSubmit={handleSaveStore} className="space-y-6">
            <div className="space-y-2">
              <label className="text-sm font-medium text-[var(--admin-text)]">اسم المتجر</label>
              <input type="text" value={storeName} onChange={(e) => setStoreName(e.target.value)}
                className={inputCls} placeholder="مثال: Lokstor" required />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-[var(--admin-text)] flex items-center justify-between">
                <span>بريد إشعارات الطلبات (الأدمن)</span>
                <span className="text-xs text-[var(--admin-primary)] font-normal">Resend Email</span>
              </label>
              <input 
                type="email" 
                value={adminNotificationEmail} 
                onChange={(e) => setAdminNotificationEmail(e.target.value)}
                className={inputCls} 
                placeholder="admin@lokstor.dz" 
                dir="ltr" 
              />
              <p className="text-xs text-[var(--admin-text-muted)]">
                البريد الذي ستصلك عليه إشعارات الدفع الناجح (شارجيلي) وطلبات التحقق اليدوي (بايننس وريدوت باي).
              </p>
            </div>

            {/* Dollar Exchange Rate Setting */}
            <div className="p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/20 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <DollarSign className="w-4 h-4" />
                  </div>
                  <div>
                    <label className="text-sm font-bold text-[var(--admin-text)] block">
                      سعر صرف الدولار الافتراضي للمتجر (USD Rate)
                    </label>
                    <p className="text-xs text-[var(--admin-text-muted)]">
                      سعر الصرف الافتراضي لحساب الأسعار وطلبات بايننس (Binance USDT) وريدوت باي (1$ = ... د.ج).
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <div className="relative w-40">
                  <input
                    type="number"
                    min={1}
                    step="any"
                    value={dollarRate}
                    onChange={(e) => setDollarRate(Number(e.target.value))}
                    className={inputCls + ' pl-10 font-mono font-bold text-emerald-600 dark:text-emerald-400'}
                    placeholder="250"
                    required
                  />
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[var(--admin-text-muted)] pointer-events-none">
                    د.ج
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {[240, 245, 250, 255, 260].map(r => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setDollarRate(r)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
                        dollarRate === r
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-[var(--admin-bg)] border border-[var(--admin-border)] text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]'
                      }`}
                    >
                      {r} د.ج
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-emerald-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-[var(--admin-text)]">
                    إظهار السعر التقريبي بالدولار في كامل المتجر
                  </div>
                  <p className="text-[11px] text-[var(--admin-text-muted)]">
                    يتحكم في إظهار أو إخفاء السعر بالدولار للكل، وإذا تم تفعيله داخل منتج بعينه يتم تقديم اختيار المنتج وسعره.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowUsdGlobally(prev => !prev)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer shrink-0 ${
                    showUsdGlobally
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-[var(--admin-bg)] text-[var(--admin-text-muted)] border-[var(--admin-border)] hover:text-[var(--admin-text)]'
                  }`}
                >
                  {showUsdGlobally ? '✅ ظاهر في كامل المتجر' : '⏸️ مخفي (إلا للمنتجات المفعّلة)'}
                </button>
              </div>
            </div>

            <div className="space-y-4">
              <label className="text-sm font-medium text-[var(--admin-text)] block">شعار المتجر</label>
              <div className="flex items-center gap-6">
                <div className="w-16 h-16 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-bg)] flex items-center justify-center overflow-hidden shrink-0">
                  {file ? <img src={URL.createObjectURL(file)} alt="Preview" className="w-full h-full object-cover" />
                    : logoUrl ? <img src={logoUrl} alt="Logo" className="w-full h-full object-cover" />
                    : <ImageIcon className="w-6 h-6 text-[var(--admin-text-muted)]" />}
                </div>
                <div className="flex-1 space-y-3">
                  <label className="cursor-pointer flex items-center gap-2 px-4 py-2 bg-[var(--admin-hover)] border border-[var(--admin-border)] text-[var(--admin-text)] rounded-lg text-sm font-medium hover:bg-[var(--admin-border)] transition-colors w-fit">
                    <Upload className="w-4 h-4" />رفع صورة (Base64)
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => { if (e.target.files?.[0]) setFile(e.target.files[0]); }} />
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="h-px bg-[var(--admin-border)] flex-1" />
                    <span className="text-xs text-[var(--admin-text-muted)]">أو</span>
                    <div className="h-px bg-[var(--admin-border)] flex-1" />
                  </div>
                  <input type="text" value={file ? '' : logoUrl} onChange={(e) => { setLogoUrl(e.target.value); setFile(null); }}
                    disabled={file !== null} className={`${inputCls} disabled:opacity-50`} placeholder="رابط الصورة (URL)" dir="ltr" />
                </div>
              </div>
            </div>

            {/* Payment Gateways Switch Section */}
            <div className="p-4 sm:p-5 rounded-xl bg-[var(--admin-bg)] border border-[var(--admin-border)] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--admin-border)] pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-indigo-500/10 text-indigo-500 flex items-center justify-center shrink-0">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[var(--admin-text)] flex items-center gap-2">
                      <span>إدارة بوابات الدفع (تفعيل وإيقاف)</span>
                      <span className="text-[11px] font-normal px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                        التحكم المباشر
                      </span>
                    </h3>
                    <p className="text-xs text-[var(--admin-text-muted)] mt-0.5">
                      حدد البوابات التي ستظهر للعملاء في صفحة الشراء (Checkout). يمكنك تفعيل واحدة فقط أو عدة بوابات معاً.
                    </p>
                  </div>
                </div>

                {/* Bulk Action Buttons */}
                <div className="flex flex-wrap items-center gap-1.5 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setPaymentGateways({ chargilyEnabled: true, oneclickEnabled: true, binanceEnabled: true, redotpayEnabled: true })}
                    className="px-2.5 py-1 text-[11px] font-medium rounded-md bg-[var(--admin-card)] border border-[var(--admin-border)] text-[var(--admin-text)] hover:border-emerald-500/50 hover:text-emerald-400 transition"
                  >
                    تفعيل الكل
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentGateways({ chargilyEnabled: true, oneclickEnabled: true, binanceEnabled: false, redotpayEnabled: false })}
                    className="px-2.5 py-1 text-[11px] font-medium rounded-md bg-[var(--admin-card)] border border-[var(--admin-border)] text-[var(--admin-text)] hover:border-blue-500/50 hover:text-blue-400 transition"
                  >
                    الآلية فقط ⚡
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentGateways({ chargilyEnabled: false, oneclickEnabled: false, binanceEnabled: true, redotpayEnabled: true })}
                    className="px-2.5 py-1 text-[11px] font-medium rounded-md bg-[var(--admin-card)] border border-[var(--admin-border)] text-[var(--admin-text)] hover:border-amber-500/50 hover:text-amber-400 transition"
                  >
                    اليدوية فقط 🤝
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentGateways({ chargilyEnabled: false, oneclickEnabled: false, binanceEnabled: false, redotpayEnabled: false })}
                    className="px-2.5 py-1 text-[11px] font-medium rounded-md bg-[var(--admin-card)] border border-[var(--admin-border)] text-red-400 hover:bg-red-500/10 transition"
                  >
                    تعطيل الكل
                  </button>
                </div>
              </div>

              {/* Gateway Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* 1. Chargily Pay */}
                <div className={`p-3.5 rounded-xl border transition-all ${
                  paymentGateways.chargilyEnabled
                    ? 'bg-emerald-500/5 border-emerald-500/30 shadow-xs'
                    : 'bg-[var(--admin-card)] border-[var(--admin-border)] opacity-60'
                }`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 flex items-center justify-center shrink-0 mt-0.5">
                        <CreditCard className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-[var(--admin-text)]">شارجيلي (Chargily Pay)</span>
                          <span className="text-[10px] px-1.5 py-0.2 rounded font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            ⚡ دفع آلي
                          </span>
                          <span className="text-[10px] px-1.5 py-0.2 rounded font-semibold bg-slate-500/10 text-[var(--admin-text-muted)] border border-[var(--admin-border)]">
                            الذهبية / CIB
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--admin-text-muted)] mt-1 leading-relaxed">
                          دفع تلقائي عبر بريد الجزائر مع تسليم فوري وتلقائي للكود فور نجاح العملية.
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setPaymentGateways(prev => ({ ...prev, chargilyEnabled: !prev.chargilyEnabled }))}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                        paymentGateways.chargilyEnabled ? 'bg-emerald-500' : 'bg-slate-700'
                      }`}
                    >
                      <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                        paymentGateways.chargilyEnabled ? 'translate-x-5' : 'translate-x-0'
                      }`} />
                    </button>
                  </div>

                  {/* Chargily Secret API Key Custom Override */}
                  <div className="mt-3 pt-2.5 border-t border-[var(--admin-border)]/60">
                    <label className="text-[11px] font-medium text-[var(--admin-text-muted)] flex items-center justify-between mb-1">
                      <span>مفتاح API الخاص بـ Chargily (Secret Key)</span>
                      <span className="text-[10px] text-emerald-400">اختياري (مضبوط تلقائياً من .env)</span>
                    </label>
                    <input
                      type="password"
                      value={chargilyApiKey}
                      onChange={(e) => setChargilyApiKey(e.target.value)}
                      placeholder="live_sk_... أو test_sk_... (اتركه فارغاً للاعتماد على .env)"
                      className="w-full px-3 py-1.5 text-xs rounded-lg bg-[var(--admin-bg)] border border-[var(--admin-border)] text-[var(--admin-text)] placeholder:text-[var(--admin-text-muted)] focus:outline-hidden focus:border-emerald-500 font-mono"
                      dir="ltr"
                    />
                  </div>
                </div>

                {/* 2. OneClickDz (Navio) */}
                <div className={`p-3.5 rounded-xl border transition-all ${
                  paymentGateways.oneclickEnabled
                    ? 'bg-blue-500/5 border-blue-500/30 shadow-xs'
                    : 'bg-[var(--admin-card)] border-[var(--admin-border)] opacity-60'
                }`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <div className="w-9 h-9 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-500 flex items-center justify-center shrink-0 mt-0.5">
                        <Zap className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-[var(--admin-text)]">ون كليك (OneClickDz Navio)</span>
                          <span className="text-[10px] px-1.5 py-0.2 rounded font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/20">
                            ⚡ دفع آلي
                          </span>
                          <span className="text-[10px] px-1.5 py-0.2 rounded font-semibold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                            الذهبية / CIB
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--admin-text-muted)] mt-1 leading-relaxed">
                          بوابة الدفع بالبطاقة الذهبية و CIB مع التحقق والتسليم التلقائي عبر OneClickDz.
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setPaymentGateways(prev => ({ ...prev, oneclickEnabled: !prev.oneclickEnabled }))}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                        paymentGateways.oneclickEnabled ? 'bg-blue-500' : 'bg-slate-700'
                      }`}
                    >
                      <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                        paymentGateways.oneclickEnabled ? 'translate-x-5' : 'translate-x-0'
                      }`} />
                    </button>
                  </div>

                  {/* OneClick API Key Custom Override */}
                  <div className="mt-3 pt-2.5 border-t border-[var(--admin-border)]/60">
                    <label className="text-[11px] font-medium text-[var(--admin-text-muted)] flex items-center justify-between mb-1">
                      <span>مفتاح API الخاص بـ OneClickDz (X-Access-Token)</span>
                      <span className="text-[10px] text-blue-400">اختياري (مضبوط تلقائياً من .env)</span>
                    </label>
                    <input
                      type="password"
                      value={oneclickApiKey}
                      onChange={(e) => setOneclickApiKey(e.target.value)}
                      placeholder="اتركه فارغاً لاستخدام المفتاح من .env.local أو أدخل مفتاحك هنا"
                      className="w-full text-xs font-mono px-3 py-1.5 rounded-lg bg-[var(--admin-card)] border border-[var(--admin-border)] text-[var(--admin-text)] placeholder:text-[var(--admin-text-muted)]/50 focus:border-blue-500 focus:outline-hidden"
                      dir="ltr"
                    />
                  </div>
                </div>

                {/* 3. Binance Pay */}
                <div className={`p-3.5 rounded-xl border transition-all ${
                  paymentGateways.binanceEnabled
                    ? 'bg-amber-500/5 border-amber-500/30 shadow-xs'
                    : 'bg-[var(--admin-card)] border-[var(--admin-border)] opacity-60'
                }`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <div className="w-9 h-9 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-500 flex items-center justify-center shrink-0 mt-0.5">
                        <Wallet className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-[var(--admin-text)]">بايننس (Binance USDT)</span>
                          <span className="text-[10px] px-1.5 py-0.2 rounded font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                            🤝 يدوي
                          </span>
                          <span className="text-[10px] px-1.5 py-0.2 rounded font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono">
                            UID: {binanceUid || '427636242'}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--admin-text-muted)] mt-1 leading-relaxed">
                          تحويل بالـ UID أو عنوان BEP20، مع تأكيد الدفع وإرسال الإثبات يدوياً عبر تيليغرام.
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setPaymentGateways(prev => ({ ...prev, binanceEnabled: !prev.binanceEnabled }))}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                        paymentGateways.binanceEnabled ? 'bg-amber-500' : 'bg-slate-700'
                      }`}
                    >
                      <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                        paymentGateways.binanceEnabled ? 'translate-x-5' : 'translate-x-0'
                      }`} />
                    </button>
                  </div>

                  {/* Binance UID & Address Configuration */}
                  <div className="mt-3 pt-2.5 border-t border-[var(--admin-border)]/60 space-y-2">
                    <div>
                      <label className="text-[11px] font-medium text-[var(--admin-text-muted)] flex items-center justify-between mb-1">
                        <span>معرّف بايننس (Binance UID)</span>
                        <span className="text-[10px] text-amber-400">تحويل داخلي مجاني بالـ ID</span>
                      </label>
                      <input
                        type="text"
                        value={binanceUid}
                        onChange={(e) => setBinanceUid(e.target.value)}
                        placeholder="427636242"
                        className="w-full px-3 py-1.5 text-xs rounded-lg bg-[var(--admin-bg)] border border-[var(--admin-border)] text-[var(--admin-text)] placeholder:text-[var(--admin-text-muted)] focus:outline-hidden focus:border-amber-500 font-mono font-bold"
                        dir="ltr"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-[var(--admin-text-muted)] flex items-center justify-between mb-1">
                        <span>عنوان المحفظة USDT (شبكة BSC - BEP20)</span>
                        <span className="text-[10px] text-[var(--admin-text-muted)]">إيداع مباشر</span>
                      </label>
                      <input
                        type="text"
                        value={binanceAddress}
                        onChange={(e) => setBinanceAddress(e.target.value)}
                        placeholder="0xf0782cc454c9f0b273a11aba636fac62f18b24dd"
                        className="w-full px-3 py-1.5 text-xs rounded-lg bg-[var(--admin-bg)] border border-[var(--admin-border)] text-[var(--admin-text)] placeholder:text-[var(--admin-text-muted)] focus:outline-hidden focus:border-amber-500 font-mono text-[11px]"
                        dir="ltr"
                      />
                    </div>
                  </div>
                </div>

                {/* 4. RedotPay */}
                <div className={`p-3.5 rounded-xl border transition-all ${
                  paymentGateways.redotpayEnabled
                    ? 'bg-rose-500/5 border-rose-500/30 shadow-xs'
                    : 'bg-[var(--admin-card)] border-[var(--admin-border)] opacity-60'
                }`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <div className="w-9 h-9 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-500 flex items-center justify-center shrink-0 mt-0.5">
                        <Wallet className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-[var(--admin-text)]">ريدوت باي (RedotPay)</span>
                          <span className="text-[10px] px-1.5 py-0.2 rounded font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20">
                            🤝 يدوي
                          </span>
                          <span className="text-[10px] px-1.5 py-0.2 rounded font-semibold bg-slate-500/10 text-[var(--admin-text-muted)] border border-[var(--admin-border)] font-mono">
                            ID: {redotpayId || '1622725404'}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--admin-text-muted)] mt-1 leading-relaxed">
                          تحويل مباشر بالـ ID عبر تطبيق RedotPay مع مراجعة يدوية للطلب وإرسال السكرين شوت.
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setPaymentGateways(prev => ({ ...prev, redotpayEnabled: !prev.redotpayEnabled }))}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                        paymentGateways.redotpayEnabled ? 'bg-rose-500' : 'bg-slate-700'
                      }`}
                    >
                      <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                        paymentGateways.redotpayEnabled ? 'translate-x-5' : 'translate-x-0'
                      }`} />
                    </button>
                  </div>

                  {/* RedotPay ID & Name Configuration */}
                  <div className="mt-3 pt-2.5 border-t border-[var(--admin-border)]/60 space-y-2">
                    <div>
                      <label className="text-[11px] font-medium text-[var(--admin-text-muted)] flex items-center justify-between mb-1">
                        <span>معرّف حساب ريدوت باي (RedotPay ID)</span>
                        <span className="text-[10px] text-rose-400">تحويل فوري بدون عمولة بالـ ID</span>
                      </label>
                      <input
                        type="text"
                        value={redotpayId}
                        onChange={(e) => setRedotpayId(e.target.value)}
                        placeholder="1622725404"
                        className="w-full px-3 py-1.5 text-xs rounded-lg bg-[var(--admin-bg)] border border-[var(--admin-border)] text-[var(--admin-text)] placeholder:text-[var(--admin-text-muted)] focus:outline-hidden focus:border-rose-500 font-mono font-bold"
                        dir="ltr"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-[var(--admin-text-muted)] flex items-center justify-between mb-1">
                        <span>اسم المستلم في ريدوت باي (Account Name)</span>
                        <span className="text-[10px] text-[var(--admin-text-muted)]">لتأكيد الهوية للعميل</span>
                      </label>
                      <input
                        type="text"
                        value={redotpayAccountName}
                        onChange={(e) => setRedotpayAccountName(e.target.value)}
                        placeholder="Lokmanosky"
                        className="w-full px-3 py-1.5 text-xs rounded-lg bg-[var(--admin-bg)] border border-[var(--admin-border)] text-[var(--admin-text)] placeholder:text-[var(--admin-text-muted)] focus:outline-hidden focus:border-rose-500 font-mono text-[11px]"
                        dir="ltr"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Status Notice */}
              {(!paymentGateways.chargilyEnabled && !paymentGateways.oneclickEnabled && !paymentGateways.binanceEnabled && !paymentGateways.redotpayEnabled) && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
                  <XCircle className="w-4 h-4 shrink-0" />
                  <span>تنبيه: جميع بوابات الدفع معطلة حالياً! لن يتمكن الزبائن من اختيار أي طريقة دفع في صفحة الشراء.</span>
                </div>
              )}
            </div>

            {/* Maintenance Mode Section */}
            <div className={`p-4 sm:p-5 rounded-xl border space-y-4 transition-colors ${
              maintenanceMode
                ? 'bg-amber-500/10 border-amber-500/40'
                : 'bg-[var(--admin-bg)] border-[var(--admin-border)]'
            }`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--admin-border)]/70 pb-3">
                <div className="flex items-start gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                    maintenanceMode
                      ? 'bg-amber-500/20 border-amber-500/40 text-amber-500'
                      : 'bg-[var(--admin-card)] border-[var(--admin-border)] text-[var(--admin-text-muted)]'
                  }`}>
                    <Wrench className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-[var(--admin-text)]">
                        إغلاق المتجر مؤقتاً للصيانة (Maintenance Mode)
                      </h3>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${
                        maintenanceMode
                          ? 'bg-amber-500/20 text-amber-500 border-amber-500/40'
                          : 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                      }`}>
                        {maintenanceMode ? '🔒 المتجر مغلق للزوار' : '🟢 المتجر مفتوح'}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--admin-text-muted)] mt-1">
                      عند التفعيل تظهر شاشة "المتجر مغلق للصيانة" لجميع الزوار مع زر اختياري للتوجيه إلى رابط بديل، بينما تبقى لوحة التحكم (`/admin`) مفتوحة لك.
                    </p>
                  </div>
                </div>

                <label className="relative inline-flex items-center cursor-pointer shrink-0 self-start sm:self-center">
                  <input
                    type="checkbox"
                    checked={maintenanceMode}
                    onChange={(e) => setMaintenanceMode(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-[var(--admin-border)] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
                </label>
              </div>

              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[var(--admin-text)] block">
                    رسالة الصيانة الظاهرة للزوار (اختياري):
                  </label>
                  <textarea
                    rows={2}
                    value={maintenanceMessage}
                    onChange={(e) => setMaintenanceMessage(e.target.value)}
                    placeholder="نقوم حالياً بإجراء تحديثات وتحسينات على المتجر لتقديم تجربة أفضل. سنعود للعمل قريباً جداً!"
                    className={`${inputCls} resize-none`}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <label className="text-xs font-bold text-[var(--admin-text)] flex items-center gap-1">
                        <Link2 className="w-3.5 h-3.5 text-emerald-500" />
                        <span>رابط التوجيه البديل (اختياري):</span>
                      </label>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setMaintenanceRedirectUrl('https://t.me/Loktech');
                            if (!maintenanceRedirectLabel) setMaintenanceRedirectLabel('تواصل معنا عبر تلغرام');
                          }}
                          className="text-[10px] font-bold px-2 py-0.5 rounded bg-[var(--admin-card)] border border-[var(--admin-border)] text-sky-500 hover:border-sky-500/40 cursor-pointer"
                        >
                          💬 تلغرام
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMaintenanceRedirectUrl('/redotpay-promo-code');
                            if (!maintenanceRedirectLabel) setMaintenanceRedirectLabel('كود خصم RedotPay');
                          }}
                          className="text-[10px] font-bold px-2 py-0.5 rounded bg-[var(--admin-card)] border border-[var(--admin-border)] text-emerald-500 hover:border-emerald-500/40 cursor-pointer"
                        >
                          💳 RedotPay
                        </button>
                        {maintenanceRedirectUrl && (
                          <button
                            type="button"
                            onClick={() => setMaintenanceRedirectUrl('')}
                            className="text-[10px] font-bold px-2 py-0.5 rounded bg-[var(--admin-card)] border border-[var(--admin-border)] text-rose-500 cursor-pointer"
                          >
                            مسح
                          </button>
                        )}
                      </div>
                    </div>
                    <input
                      type="text"
                      dir="ltr"
                      value={maintenanceRedirectUrl}
                      onChange={(e) => setMaintenanceRedirectUrl(e.target.value)}
                      placeholder="https://t.me/Loktech أو /redotpay-promo-code"
                      className={`${inputCls} font-mono text-xs`}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[var(--admin-text)] flex items-center gap-1">
                      <ExternalLink className="w-3.5 h-3.5 text-emerald-500" />
                      <span>نص زر التوجيه (اختياري):</span>
                    </label>
                    <input
                      type="text"
                      value={maintenanceRedirectLabel}
                      onChange={(e) => setMaintenanceRedirectLabel(e.target.value)}
                      placeholder="مثال: تواصل معنا عبر تلغرام"
                      className={inputCls}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Force Hard Refresh & Cache Purge Section */}
            <div className="p-4 sm:p-5 rounded-xl bg-gradient-to-br from-rose-500/10 via-amber-500/5 to-transparent border border-rose-500/30 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-500 flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                    <RotateCw className={`w-5 h-5 ${forceRefreshLoading ? 'animate-spin' : ''}`} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-[var(--admin-text)]">
                        فرض التحديث القسري وتطهير الكاش للجميع (Force Cache Purge)
                      </h3>
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-rose-500/15 text-rose-500 border border-rose-500/30">
                        ⚡ فوري لجميع المتصفحات
                      </span>
                    </div>
                    <p className="text-xs text-[var(--admin-text-muted)] mt-1.5 leading-relaxed">
                      يقوم بفرض إعادة تحميل صفحات المتجر تلقائياً لجميع الزبائن والزوار الحاليين والجدد ومسح أي كاش محفوظ في هواتفهم وحواسيبهم (CacheStorage و ServiceWorker و PWA)، لإجبارهم على رؤية أحدث التعديلات والمنتجات فورياً دون الحاجة لأن يضغطوا يدوياً على تحديث الصفحة.
                    </p>
                    {currentSettings.forceRefreshTimestamp ? (
                      <div className="mt-2 text-[11px] text-slate-400 font-mono flex items-center gap-1.5 flex-wrap">
                        <span>🕒 آخر أمر تحديث قسري:</span>
                        <span className="font-bold text-[var(--admin-text)]" dir="ltr">
                          {new Date(currentSettings.forceRefreshTimestamp).toLocaleString('ar-DZ')}
                        </span>
                        {currentSettings.lastForcedRefreshBy && (
                          <span className="text-[10px] text-slate-500">
                            (بواسطة {currentSettings.lastForcedRefreshBy})
                          </span>
                        )}
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-rose-500/20">
                <span className="text-[11px] text-[var(--admin-text-muted)] flex items-center gap-1">
                  <span>🛡️</span>
                  <span>لا يؤثر نهائياً على سلات التسوق للعملاء ولا يسجل خروجهم من حساباتهم.</span>
                </span>
                <button
                  type="button"
                  onClick={() => setForceRefreshConfirmOpen(true)}
                  disabled={forceRefreshLoading}
                  className="flex items-center justify-center gap-2 px-4 py-2 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white rounded-lg text-xs font-bold transition-all shadow-md hover:shadow-rose-500/20 disabled:opacity-50 cursor-pointer active:scale-95 whitespace-nowrap"
                >
                  {forceRefreshLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <RotateCw className="w-4 h-4" />
                  )}
                  <span>{forceRefreshLoading ? 'جاري الفرض والتطهير...' : '⚡ فرض التحديث القسري لجميع المتصفحات الآن'}</span>
                </button>
              </div>
            </div>

            <MsgBox msg={storeMsg} />

            <div className="pt-4 border-t border-[var(--admin-border)] flex justify-end">
              <button type="submit" disabled={storeLoading}
                className="flex items-center gap-2 px-6 py-2 bg-[var(--admin-primary)] text-[var(--admin-bg)] rounded-lg font-medium text-sm hover:opacity-90 transition-opacity disabled:opacity-50 min-w-[140px] justify-center">
                {storeLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Save className="w-4 h-4" /><span>حفظ الإعدادات</span></>}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Hero Phrases Tab */}
      {activeTab === 'hero' && (
        <HeroPhrasesEditor />
      )}

      {/* Account Tab */}
      {activeTab === 'account' && user && (
        <form onSubmit={handleSaveAccount} className="space-y-5">
          {/* Name */}
          <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-xl p-6 space-y-4">
            <h3 className="font-semibold text-[var(--admin-text)] flex items-center gap-2">
              <User className="w-4 h-4 text-[var(--admin-primary)]" />
              معلومات الحساب
            </h3>
            <div className="space-y-2">
              <label className="text-xs font-medium text-[var(--admin-text-muted)] block">الاسم الظاهر</label>
              <input type="text" value={displayName} onChange={(e) => setDisplayName(e.target.value)}
                placeholder="اسمك الكامل" className={inputCls} />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-medium text-[var(--admin-text-muted)] block">البريد الإلكتروني</label>
              <input value={user.email || ''} disabled className={`${inputCls} opacity-50 cursor-not-allowed`} dir="ltr" />
              <p className="text-[11px] text-[var(--admin-text-muted)]">البريد لا يمكن تغييره من هنا.</p>
            </div>
          </div>

          {/* Password */}
          <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-xl p-6 space-y-4">
            <h3 className="font-semibold text-[var(--admin-text)] flex items-center gap-2">
              <Lock className="w-4 h-4 text-[var(--admin-primary)]" />
              تغيير كلمة المرور
              <span className="text-[11px] font-normal text-[var(--admin-text-muted)]">(اتركها فارغة إذا لا تريد التغيير)</span>
            </h3>
            <div className="space-y-3">
              <div className="space-y-2">
                <label className="text-xs font-medium text-[var(--admin-text-muted)] block">كلمة المرور الحالية</label>
                <div className="relative">
                  <input type={showCurrent ? 'text' : 'password'} value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)} placeholder="••••••••"
                    className={`${inputCls} pl-10`} dir="ltr" />
                  <button type="button" onClick={() => setShowCurrent(!showCurrent)}
                    className="absolute left-3 top-2.5 text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]">
                    {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-medium text-[var(--admin-text-muted)] block">كلمة المرور الجديدة</label>
                <div className="relative">
                  <input type={showNew ? 'text' : 'password'} value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)} placeholder="••••••••"
                    className={`${inputCls} pl-10`} dir="ltr" />
                  <button type="button" onClick={() => setShowNew(!showNew)}
                    className="absolute left-3 top-2.5 text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]">
                    {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-medium text-[var(--admin-text-muted)] block">تأكيد كلمة المرور الجديدة</label>
                <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••" className={inputCls} dir="ltr" />
              </div>
            </div>
          </div>

          {/* Notifications Section */}
          <div className="bg-[var(--admin-card)] rounded-xl border border-[var(--admin-border)] p-4 sm:p-6 space-y-4">
            <h3 className="text-sm font-bold text-[var(--admin-text)] flex items-center gap-2 border-b border-[var(--admin-border)] pb-2">
              <Bell className="w-4 h-4 text-emerald-500" />
              إشعارات النظام (Push Notifications)
            </h3>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="text-xs text-[var(--admin-text-muted)] space-y-1">
                <p>تتيح لك هذه الميزة تلقي إشعارات بالطلبات الجديدة حتى لو كان المتصفح مغلقاً.</p>
                <div className="flex items-center gap-1.5 mt-2 font-medium">
                  حالة الإشعارات في هذا المتصفح: 
                  {permissionStatus === 'granted' ? (
                    <span className="text-emerald-500 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5"/> مسموح بها</span>
                  ) : permissionStatus === 'denied' ? (
                    <span className="text-red-500 flex items-center gap-1"><XCircle className="w-3.5 h-3.5"/> محظورة (تتطلب تفعيل من المتصفح)</span>
                  ) : (
                    <span className="text-amber-500 flex items-center gap-1"><Bell className="w-3.5 h-3.5"/> غير مفعلة</span>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={requestPermission}
                  disabled={permissionStatus === 'denied'}
                  className="flex items-center justify-center gap-2 px-3 py-2 bg-emerald-500 text-white rounded-lg text-xs font-bold hover:bg-emerald-600 transition disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  <Bell className="w-3.5 h-3.5" />
                  {permissionStatus === 'granted' ? 'تحديث وتأكيد الاتصال' : 'تفعيل الإشعارات الآن'}
                </button>
                {permissionStatus === 'granted' && (
                  <button
                    type="button"
                    onClick={handleSendTestNotification}
                    disabled={testNotifLoading}
                    className="flex items-center justify-center gap-2 px-3 py-2 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    {testNotifLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Bell className="w-3.5 h-3.5" />}
                    {testNotifLoading ? 'جاري الإرسال...' : '🔔 إرسال إشعار تجريبي لهاتفي'}
                  </button>
                )}
              </div>
            </div>
            {testNotifMsg && (
              <div className={`text-xs p-3 rounded-lg border ${testNotifMsg.type === 'success' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400' : 'bg-red-500/10 border-red-500/20 text-red-600 dark:text-red-400'}`}>
                {testNotifMsg.text}
              </div>
            )}
          </div>

          <MsgBox msg={accountMsg} />

          <button type="submit" disabled={accountLoading}
            className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[var(--admin-primary)] text-[var(--admin-bg)] font-medium text-sm hover:opacity-90 transition-opacity disabled:opacity-50">
            {accountLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {accountLoading ? 'جاري الحفظ...' : 'حفظ التعديلات'}
          </button>
        </form>
      )}

      {/* Force Refresh Confirmation Modal */}
      {forceRefreshConfirmOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl animate-in fade-in zoom-in-95 duration-200" dir="rtl">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-500 flex items-center justify-center mx-auto">
              <RotateCw className="w-6 h-6 animate-pulse" />
            </div>
            <div className="text-center space-y-2">
              <h3 className="text-base font-bold text-[var(--admin-text)]">
                تأكيد فرض التحديث القسري ومسح الكاش للجميع؟
              </h3>
              <p className="text-xs text-[var(--admin-text-muted)] leading-relaxed">
                سيتم إرسال إشارة فورية لجميع متصفحات الزوار (الهواتف والحواسيب) لمسح ملفات الكاش (CacheStorage و ServiceWorker) وإعادة تحميل المتجر تلقائياً فوراً لتحميل أحدث نسخة.
              </p>
            </div>
            <div className="p-3 rounded-lg bg-[var(--admin-bg)] border border-[var(--admin-border)] text-[11px] text-[var(--admin-text-muted)] space-y-1">
              <p className="font-semibold text-[var(--admin-text)]">ماذا سيحدث بعد الضغط؟</p>
              <p>✓ يتم مسح الكاش المخزن لدى الزوار تلقائياً (CacheStorage & PWA).</p>
              <p>✓ يتم تطهير وتحديث الكاش على السيرفر (Next.js ISR + RAM Cache).</p>
              <p>✓ تبقى سلة مشتريات العملاء وبيانات تسجيل الدخول محفوظة دون مساس.</p>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={handleForceRefreshAll}
                className="flex-1 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs transition-colors cursor-pointer active:scale-95 shadow-md shadow-rose-600/20"
              >
                نعم، افرض التحديث ومسح الكاش الآن
              </button>
              <button
                type="button"
                onClick={() => setForceRefreshConfirmOpen(false)}
                className="px-4 py-2.5 rounded-lg border border-[var(--admin-border)] text-xs font-semibold text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] hover:bg-[var(--admin-hover)] transition-colors cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
