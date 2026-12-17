'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Mail, Send, Copy, Check, ArrowRight, Headphones } from 'lucide-react';
import { useTranslation } from '@/lib/i18n-context';

export default function ContactPage() {
  const { lang } = useTranslation();
  const [copied, setCopied] = useState(false);

  const email = 'loktech.dz@gmail.com';
  const telegramUrl = 'https://t.me/Loktech';
  const telegramHandle = telegramUrl.replace(/^https?:\/\/t\.me\//i, '@').replace(/\/+$/, '');

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-6">
      <div className="space-y-2 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-500 text-xs font-bold">
          <Headphones className="w-3.5 h-3.5" />
          <span>{lang === 'ar' ? 'الدعم المباشر' : lang === 'fr' ? 'Support Direct' : 'Direct Support'}</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-[var(--store-text)]">
          {lang === 'ar' ? 'تواصل معنا' : lang === 'fr' ? 'Contactez-nous' : 'Contact Us'}
        </h1>
        <p className="text-sm text-[var(--store-text-muted)] max-w-lg mx-auto">
          {lang === 'ar'
            ? 'نحن هنا لمساعدتك في أي استفسار حول الطلبات أو التفعيل أو الباقات. تواصل معنا عبر تلغرام للرد السريع أو عبر البريد الإلكتروني.'
            : lang === 'fr'
              ? 'Nous sommes là pour répondre à toutes vos questions. Contactez-nous sur Telegram pour une réponse rapide ou par e-mail.'
              : 'We are here to help with any questions about orders, activation, or plans. Reach out on Telegram for fast replies or via email.'}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Telegram Card */}
        <a
          href={telegramUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="group bg-[var(--store-card)] border border-[var(--store-border)] hover:border-[#0088cc]/60 rounded-2xl p-6 space-y-4 transition-all shadow-sm"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#0088cc]/15 text-[#0088cc] flex items-center justify-center">
            <Send className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-black text-[var(--store-text)] group-hover:text-[#0088cc] transition-colors">
              {lang === 'ar' ? 'تلغرام (Telegram)' : 'Telegram'}
            </h2>
            <p className="text-xs text-[var(--store-text-muted)]">
              {lang === 'ar' ? 'الرد السريع ومتابعة الطلبات' : lang === 'fr' ? 'Réponse rapide & suivi' : 'Fast response & order support'}
            </p>
            <p className="text-sm font-bold text-[#0088cc] pt-1" dir="ltr">
              {telegramHandle}
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0088cc]">
            <span>{lang === 'ar' ? 'فتح المحادثة' : lang === 'fr' ? 'Ouvrir le chat' : 'Open Chat'}</span>
            <ArrowRight className="w-3.5 h-3.5 rotate-180 rtl:rotate-0" />
          </div>
        </a>

        {/* Email Card */}
        <div className="bg-[var(--store-card)] border border-[var(--store-border)] rounded-2xl p-6 space-y-4 shadow-sm flex flex-col justify-between">
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
              <Mail className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-black text-[var(--store-text)]">
                {lang === 'ar' ? 'البريد الإلكتروني' : lang === 'fr' ? 'Adresse E-mail' : 'Email Address'}
              </h2>
              <p className="text-xs text-[var(--store-text-muted)]">
                {lang === 'ar' ? 'للاستفسارات الرسمية والدعم الفني' : lang === 'fr' ? 'Pour les demandes officielles' : 'For official inquiries & support'}
              </p>
              <p className="text-sm font-bold text-[var(--store-text)] pt-1 select-all" dir="ltr">
                {email}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <a
              href={`mailto:${email}`}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs hover:opacity-90 transition-opacity"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'إرسال رسالة' : lang === 'fr' ? 'Envoyer un e-mail' : 'Send Email'}</span>
            </a>
            <button
              type="button"
              onClick={handleCopyEmail}
              className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl border border-[var(--store-border)] bg-[var(--store-bg)] text-xs font-bold text-[var(--store-text)] hover:border-emerald-500/50 transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? (lang === 'ar' ? 'تم النسخ' : 'Copied') : (lang === 'ar' ? 'نسخ' : 'Copy')}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="text-center pt-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--store-text-muted)] hover:text-emerald-500 transition-colors"
        >
          <span>{lang === 'ar' ? 'العودة إلى المتجر' : lang === 'fr' ? 'Retour à la boutique' : 'Back to Store'}</span>
        </Link>
      </div>
    </div>
  );
}
