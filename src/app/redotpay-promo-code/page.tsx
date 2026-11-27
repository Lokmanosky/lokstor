import type { Metadata } from 'next';
import RedotpayPromoClient from './RedotpayPromoClient';

export const metadata: Metadata = {
  title: 'كود برومو بطاقة ريدوت باي RedotPay: كود LOKTECH و LOKSTOR + هدية 5$ عند التسجيل',
  description: 'سجّل واحصل على هدية 5 دولار ترحيبية، واستخدم كود برومو بطاقة ريدوت باي الافتراضية LOKTECH لخصم 2 دولار وتخفيض السعر من 10$ إلى 8$، وكود LOKSTOR لخصم 20 دولار من البطاقة البلاستيكية.',
  keywords: [
    'كود برومو ريدوت باي',
    'كود خصم ريدوت باي',
    'كود برومو بطاقة ريدوت باي',
    'هدية 5 دولار ريدوت باي',
    'رابط احالة ريدوت باي',
    'Redotpay promo code',
    'Redotpay 5$ bonus',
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
    title: 'كود برومو بطاقة ريدوت باي RedotPay لعام 2026: LOKTECH و LOKSTOR + هدية 5$',
    description: 'هدية 5$ عند التسجيل + خصم 2$ على البطاقة الافتراضية بكود LOKTECH وخصم 20$ على البطاقة البلاستيكية بكود LOKSTOR.',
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
    title: 'كود برومو ريدوت باي: هدية 5$ عند التسجيل + LOKTECH لخصم 2$ و LOKSTOR لخصم 20$',
    description: 'سجّل واحصل على هدية 5$، مع خصم فوري على بطاقات RedotPay الافتراضية والبلاستيكية في الجزائر.',
    images: ['https://www.loktech.store/og-image.png'],
  },
};

export default function RedotpayPromoPage() {
  return <RedotpayPromoClient />;
}
