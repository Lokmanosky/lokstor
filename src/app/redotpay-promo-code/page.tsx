import type { Metadata } from 'next';
import RedotpayPromoClient from './RedotpayPromoClient';

export const metadata: Metadata = {
  title: 'كود برومو بطاقة ريدوت باي RedotPay: كود LOKTECH و LOKSTOR | خصم حتى 20$',
  description: 'استخدم كود برومو بطاقة ريدوت باي الافتراضية LOKTECH لخصم 2 دولار وتخفيض السعر من 10$ إلى 8$، وكود LOKSTOR لخصم 20 دولار من البطاقة البلاستيكية. شرح التفعيل ومميزات الشراء في الجزائر.',
  keywords: [
    'كود برومو ريدوت باي',
    'كود خصم ريدوت باي',
    'كود برومو بطاقة ريدوت باي',
    'Redotpay promo code',
    'كود LOKTECH',
    'كود LOKSTOR',
    'بطاقة ريدوت باي في الجزائر',
    'تخفيض بطاقة RedotPay',
    'شحن بطاقة ريدوت باي',
    'فتح بطاقة فيزا ريدوت باي',
  ],
  alternates: {
    canonical: 'https://www.loktech.store/redotpay-promo-code',
  },
  openGraph: {
    title: 'أفضل كود برومو بطاقة ريدوت باي RedotPay لعام 2026: LOKTECH و LOKSTOR',
    description: 'خصم 2$ على البطاقة الافتراضية بكود LOKTECH وخصم 20$ على البطاقة البلاستيكية بكود LOKSTOR. تسليم فوري وتفعيل آمن.',
    url: 'https://www.loktech.store/redotpay-promo-code',
    siteName: 'Loktech',
    images: [
      {
        url: 'https://www.loktech.store/og-image.png',
        width: 1200,
        height: 630,
        alt: 'كود برومو بطاقة ريدوت باي LOKTECH',
      },
    ],
    locale: 'ar_DZ',
    type: 'article',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'كود برومو بطاقة ريدوت باي: كود LOKTECH لخصم 2$ وكود LOKSTOR لخصم 20$',
    description: 'احصل على خصم فوري على بطاقات RedotPay الافتراضية والبلاستيكية في الجزائر.',
    images: ['https://www.loktech.store/og-image.png'],
  },
};

export default function RedotpayPromoPage() {
  return <RedotpayPromoClient />;
}
