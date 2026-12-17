'use client';

import { useEffect, useState } from 'react';
import { auth, db } from '@/lib/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { DEFAULT_STORE_FAQS, StoreFaqItem } from '@/lib/store-faq-defaults';
import { logAdminActivity } from '@/lib/admin-logger';
import {
  HelpCircle, Plus, Trash2, ChevronUp, ChevronDown, Save, Loader2, Check, RotateCcw
} from 'lucide-react';

export default function AdminFaqPage() {
  const [faqs, setFaqs] = useState<StoreFaqItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    getDoc(doc(db, 'settings', 'store'))
      .then((snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (Array.isArray(data?.storeFaqs) && data.storeFaqs.length > 0) {
            setFaqs(data.storeFaqs);
          } else {
            setFaqs(DEFAULT_STORE_FAQS);
          }
        } else {
          setFaqs(DEFAULT_STORE_FAQS);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setErrorMsg('');
    try {
      const cleaned = faqs
        .filter((f) => f.q.trim() && f.a.trim())
        .map((f) => ({
          q: f.q.trim(),
          a: f.a.trim(),
          ...(f.qEn?.trim() ? { qEn: f.qEn.trim() } : {}),
          ...(f.aEn?.trim() ? { aEn: f.aEn.trim() } : {}),
          ...(f.qFr?.trim() ? { qFr: f.qFr.trim() } : {}),
          ...(f.aFr?.trim() ? { aFr: f.aFr.trim() } : {}),
        }));

      const user = auth.currentUser;
      if (user) {
        const token = await user.getIdToken();
        const res = await fetch('/api/admin/faq', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ storeFaqs: cleaned }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.error || 'فشل الحفظ');
        }
      } else {
        await setDoc(doc(db, 'settings', 'store'), { storeFaqs: cleaned }, { merge: true });
      }

      try {
        await logAdminActivity({
          category: 'settings',
          actionType: 'update',
          title: 'تحديث الأسئلة الشائعة للمتجر',
          description: `تم حفظ ${cleaned.length} سؤالاً في صفحة الأسئلة الشائعة`,
          metadata: { count: cleaned.length },
        });
      } catch {}

      setFaqs(cleaned);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 3000);
    } catch (err: any) {
      console.error('FAQ save failed:', err);
      setErrorMsg(err?.message || 'تعذّر حفظ التغييرات، تأكد من تسجيل الدخول بحساب الأدمن.');
    } finally {
      setSaving(false);
    }
  };

  const moveItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= faqs.length) return;
    setFaqs((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const inputCls =
    'w-full px-3 py-2 bg-[var(--admin-bg)] border border-[var(--admin-border)] rounded-lg text-sm text-[var(--admin-text)] placeholder:text-[var(--admin-text-muted)] focus:outline-none focus:border-[var(--admin-primary)] transition-colors';

  if (loading) {
    return (
      <div className="py-20 text-center text-[var(--admin-text-muted)]">
        <Loader2 className="w-7 h-7 animate-spin mx-auto mb-3" />
        <p>جاري تحميل الأسئلة الشائعة...</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6" dir="rtl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--admin-text)] flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-emerald-500" />
            <span>إدارة الأسئلة الشائعة (/faq)</span>
          </h1>
          <p className="text-xs text-[var(--admin-text-muted)] mt-1">
            تحكم كامل في أسئلة وأجوبة صفحة الأسئلة الشائعة للمتجر (مع دعم الترجمة الإنجليزية والفرنسية اختيارياً).
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setFaqs(DEFAULT_STORE_FAQS)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-card)] text-xs font-semibold text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>استعادة الافتراضي</span>
          </button>
          <button
            type="button"
            onClick={() => setFaqs((prev) => [...prev, { q: '', a: '' }])}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 text-xs font-bold hover:bg-emerald-500/25 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة سؤال</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-black hover:opacity-90 disabled:opacity-50 cursor-pointer shadow-sm"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : savedToast ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
            <span>{savedToast ? 'تم الحفظ!' : 'حفظ التغييرات'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-500 text-xs font-bold">
          {errorMsg}
        </div>
      )}

      <div className="space-y-4">
        {faqs.map((item, idx) => (
          <div key={idx} className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-xl p-4 sm:p-5 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between border-b border-[var(--admin-border)] pb-2.5">
              <span className="text-xs font-bold text-emerald-500">سؤال #{idx + 1}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveItem(idx, -1)}
                  className="p-1.5 rounded border border-[var(--admin-border)] text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] disabled:opacity-30 cursor-pointer"
                  title="تحريك للأعلى"
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === faqs.length - 1}
                  onClick={() => moveItem(idx, 1)}
                  className="p-1.5 rounded border border-[var(--admin-border)] text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] disabled:opacity-30 cursor-pointer"
                  title="تحريك للأسفل"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setFaqs((prev) => prev.filter((_, i) => i !== idx))}
                  className="p-1.5 rounded border border-rose-500/20 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                  title="حذف السؤال"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <input
                className={inputCls}
                value={item.q}
                onChange={(e) => setFaqs((prev) => prev.map((f, i) => (i === idx ? { ...f, q: e.target.value } : f)))}
                placeholder="السؤال بالعربية..."
              />
              <textarea
                className={inputCls + ' h-20 resize-y'}
                value={item.a}
                onChange={(e) => setFaqs((prev) => prev.map((f, i) => (i === idx ? { ...f, a: e.target.value } : f)))}
                placeholder="الإجابة بالعربية..."
              />
            </div>

            <details className="rounded-lg border border-[var(--admin-border)] bg-[var(--admin-bg)] p-2.5">
              <summary className="text-[11px] font-bold text-[var(--admin-text-muted)] cursor-pointer select-none">
                🌐 ترجمة السؤال (English / Français) — اختياري
              </summary>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-2.5 pt-2.5 border-t border-[var(--admin-border)]">
                <input
                  className={inputCls}
                  dir="ltr"
                  value={item.qEn || ''}
                  onChange={(e) => setFaqs((prev) => prev.map((f, i) => (i === idx ? { ...f, qEn: e.target.value } : f)))}
                  placeholder="Question (English)"
                />
                <input
                  className={inputCls}
                  dir="ltr"
                  value={item.qFr || ''}
                  onChange={(e) => setFaqs((prev) => prev.map((f, i) => (i === idx ? { ...f, qFr: e.target.value } : f)))}
                  placeholder="Question (Français)"
                />
                <textarea
                  className={inputCls + ' h-16 resize-y'}
                  dir="ltr"
                  value={item.aEn || ''}
                  onChange={(e) => setFaqs((prev) => prev.map((f, i) => (i === idx ? { ...f, aEn: e.target.value } : f)))}
                  placeholder="Answer (English)"
                />
                <textarea
                  className={inputCls + ' h-16 resize-y'}
                  dir="ltr"
                  value={item.aFr || ''}
                  onChange={(e) => setFaqs((prev) => prev.map((f, i) => (i === idx ? { ...f, aFr: e.target.value } : f)))}
                  placeholder="Réponse (Français)"
                />
              </div>
            </details>
          </div>
        ))}
      </div>
    </div>
  );
}
