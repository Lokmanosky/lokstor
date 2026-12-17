'use client';

import React, { useEffect, useState } from 'react';
import { useTranslation } from '@/lib/i18n-context';
import { db } from '@/lib/firebase';
import { doc, onSnapshot } from 'firebase/firestore';
import { DEFAULT_STORE_FAQS, StoreFaqItem } from '@/lib/store-faq-defaults';
import { HelpCircle, ArrowLeft, ArrowRight } from 'lucide-react';
import Link from 'next/link';

export default function FAQPage() {
  const { lang } = useTranslation();
  const [customFaqs, setCustomFaqs] = useState<StoreFaqItem[] | null>(null);

  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'settings', 'store'), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (Array.isArray(data?.storeFaqs) && data.storeFaqs.length > 0) {
          setCustomFaqs(data.storeFaqs);
          return;
        }
      }
      setCustomFaqs(null);
    });
    return () => unsub();
  }, []);

  const rawFaqs = customFaqs && customFaqs.length > 0 ? customFaqs : DEFAULT_STORE_FAQS;
  const localizedFaqs = rawFaqs.map((item) => ({
    q: lang === 'en' ? (item.qEn || item.q) : lang === 'fr' ? (item.qFr || item.q) : item.q,
    a: lang === 'en' ? (item.aEn || item.a) : lang === 'fr' ? (item.aFr || item.a) : item.a,
  }));

  const labels = {
    ar: {
      title: 'الأسئلة الشائعة',
      subtitle: 'كل ما تحتاج لمعرفته حول الشراء، الدفع، واستلام المنتجات الرقمية',
      backHome: 'العودة للمتجر',
      contactBanner: 'لم تجد إجابة لسؤالك؟',
      contactDesc: 'فريق الدعم متاح دائماً على تلغرام والبريد الإلكتروني للرد على جميع استفساراتك.',
      contactBtn: 'تواصل معنا الآن',
    },
    en: {
      title: 'Frequently Asked Questions',
      subtitle: 'Everything you need to know about purchasing, payments, and instant delivery',
      backHome: 'Back to Store',
      contactBanner: 'Didn’t find the answer you were looking for?',
      contactDesc: 'Our support team is always ready on Telegram and email to answer your questions.',
      contactBtn: 'Contact Support',
    },
    fr: {
      title: 'Foire Aux Questions (FAQ)',
      subtitle: 'Tout ce que vous devez savoir sur vos achats, paiements et livraisons immédiates',
      backHome: 'Retour à la boutique',
      contactBanner: 'Vous n’avez pas trouvé votre réponse ?',
      contactDesc: 'Notre équipe est à votre disposition sur Telegram et par e-mail pour répondre à toutes vos interrogations.',
      contactBtn: 'Nous contacter',
    },
  };

  const data = labels[lang] || labels.ar;
  const BackArrow = lang === 'ar' ? ArrowRight : ArrowLeft;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 min-h-[75vh]" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      {/* Header */}
      <div className="mb-10 space-y-2 border-b border-[var(--store-border)] pb-6">
        <Link href="/" className="inline-flex items-center gap-1.5 text-xs text-[var(--store-text-muted)] hover:text-[var(--store-primary)] font-semibold mb-3 transition-colors">
          <BackArrow className="w-3.5 h-3.5" />
          <span>{data.backHome}</span>
        </Link>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[var(--store-text)] tracking-tight">
          {data.title}
        </h1>
        <p className="text-sm text-[var(--store-text-muted)]">
          {data.subtitle}
        </p>
      </div>

      {/* FAQ Cards */}
      <div className="space-y-4">
        {localizedFaqs.map((faq, index) => (
          <div key={index} className="bg-[var(--store-card)] border border-[var(--store-border)] rounded-2xl p-5 sm:p-6 space-y-2.5 shadow-2xs hover:border-[var(--store-primary)]/40 transition-colors">
            <h3 className="text-base font-bold text-[var(--store-text)] flex items-start gap-2.5">
              <HelpCircle className="w-5 h-5 text-[var(--store-primary)] shrink-0 mt-0.5" />
              <span>{faq.q}</span>
            </h3>
            <p className="text-sm text-[var(--store-text-muted)] leading-relaxed ps-7.5 whitespace-pre-line">
              {faq.a}
            </p>
          </div>
        ))}
      </div>

      {/* Help Banner */}
      <div className="mt-12 p-6 sm:p-8 rounded-2xl bg-[var(--store-primary)]/10 border border-[var(--store-primary)]/20 flex flex-col sm:flex-row items-center justify-between gap-6">
        <div className="space-y-1 text-center sm:text-start">
          <h4 className="font-bold text-base text-[var(--store-text)]">{data.contactBanner}</h4>
          <p className="text-xs text-[var(--store-text-muted)]">{data.contactDesc}</p>
        </div>
        <Link
          href="/contact"
          className="px-6 py-2.5 rounded-xl bg-[var(--store-primary)] text-[var(--store-bg)] font-bold text-xs hover:opacity-90 transition-opacity shadow-sm shrink-0"
        >
          {data.contactBtn}
        </Link>
      </div>
    </div>
  );
}
