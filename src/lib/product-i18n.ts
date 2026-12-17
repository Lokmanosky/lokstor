export type StoreLang = 'ar' | 'en' | 'fr';

export function getLocalizedProductField(
  product: any,
  field: 'name' | 'description' | 'warrantyText' | 'deliveryTime',
  lang: StoreLang
): string {
  if (!product) return '';
  if (lang === 'en') {
    const val = product[`${field}En`];
    if (typeof val === 'string' && val.trim()) return val.trim();
  } else if (lang === 'fr') {
    const val = product[`${field}Fr`];
    if (typeof val === 'string' && val.trim()) return val.trim();
  }
  return typeof product[field] === 'string' ? product[field] : '';
}

export function getLocalizedVariantField(
  variant: any,
  field: 'name' | 'description' | 'warrantyText',
  lang: StoreLang
): string {
  if (!variant) return '';
  if (lang === 'en') {
    const val = variant[`${field}En`];
    if (typeof val === 'string' && val.trim()) return val.trim();
  } else if (lang === 'fr') {
    const val = variant[`${field}Fr`];
    if (typeof val === 'string' && val.trim()) return val.trim();
  }
  return typeof variant[field] === 'string' ? variant[field] : '';
}

export function getLocalizedProductFeatures(product: any, lang: StoreLang): string[] {
  if (!product) return [];
  if (lang === 'en' && Array.isArray(product.featuresEn) && product.featuresEn.length > 0) {
    return product.featuresEn;
  }
  if (lang === 'fr' && Array.isArray(product.featuresFr) && product.featuresFr.length > 0) {
    return product.featuresFr;
  }
  return Array.isArray(product.features) ? product.features : [];
}

export function getLocalizedProductFaqs(
  product: any,
  lang: StoreLang
): Array<{ q: string; a: string }> {
  if (!product) return [];
  const raw =
    lang === 'en' && Array.isArray(product.faqsEn) && product.faqsEn.length > 0
      ? product.faqsEn
      : lang === 'fr' && Array.isArray(product.faqsFr) && product.faqsFr.length > 0
        ? product.faqsFr
        : Array.isArray(product.faqs)
          ? product.faqs
          : [];
  return raw
    .filter((f: any) => f && f.question?.trim() && f.answer?.trim())
    .map((f: any) => ({ q: f.question.trim(), a: f.answer.trim() }));
}

const CATEGORY_TRANSLATIONS: Record<string, { en: string; fr: string }> = {
  'الذكاء الاصطناعي والتصميم': { en: 'AI & Design', fr: 'IA & Design' },
  'إشتراكات التطبيقات': { en: 'App Subscriptions', fr: 'Abonnements Apps' },
  'اشتراكات التطبيقات': { en: 'App Subscriptions', fr: 'Abonnements Apps' },
  'إشتراكات رقمية': { en: 'Digital Subscriptions', fr: 'Abonnements numériques' },
  'اشتراكات رقمية': { en: 'Digital Subscriptions', fr: 'Abonnements numériques' },
  'اشتراكات': { en: 'Subscriptions', fr: 'Abonnements' },
  'شحن ألعاب': { en: 'Game Top-Up', fr: 'Recharge Jeux' },
  'منتجات رقمية': { en: 'Digital Products', fr: 'Produits numériques' },
};

export function localizeCategoryName(name: string, lang: StoreLang): string {
  const clean = (name || '').replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\s]+/u, '').trim() || name;
  if (lang === 'ar') return clean;
  const hit = CATEGORY_TRANSLATIONS[clean] || CATEGORY_TRANSLATIONS[name];
  if (hit) return hit[lang];
  return clean;
}

export function localizeOptionText(text: string, lang: StoreLang): string {
  if (!text || lang === 'ar') return text;
  const replacements: Array<[RegExp, string, string]> = [
    [/الأكثر طلباً/g, 'Most Popular', 'Plus populaire'],
    [/شهر واحد/g, '1 Month', '1 Mois'],
    [/سنة كاملة/g, '1 Year', '1 An'],
    [/1 سنة/g, '1 Year', '1 An'],
    [/1 شهر/g, '1 Month', '1 Mois'],
    [/(\d+)\s*أشهر/g, '$1 Months', '$1 Mois'],
    [/(\d+)\s*سنوات/g, '$1 Years', '$1 Ans'],
    [/أسبوع واحد/g, '1 Week', '1 Semaine'],
    [/مدى الحياة/g, 'Lifetime', 'À vie'],
    [/حسابك برو/g, 'Your Pro Account', 'Votre compte Pro'],
    [/حسابك الشخصي/g, 'Your Personal Account', 'Votre compte personnel'],
    [/حساب مشترك/g, 'Shared Account', 'Compte partagé'],
    [/حساب خاص/g, 'Private Account', 'Compte privé'],
    [/ملف خاص/g, 'Private Profile', 'Profil privé'],
    [/الباقة الأساسية/g, 'Standard Plan', 'Offre standard'],
  ];
  let out = text;
  for (const [regex, en, fr] of replacements) {
    out = out.replace(regex, lang === 'en' ? en : fr);
  }
  return out;
}
