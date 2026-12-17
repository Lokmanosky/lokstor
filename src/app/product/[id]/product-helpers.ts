export interface ParsedDescriptionSection {
  title: string;
  items: string[];
}

export interface ParsedProductDescription {
  summary: string;
  highlights: string[];
  sections: ParsedDescriptionSection[];
}

const SECTION_HEADER_REGEX = /^([\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}✅⚡🛡️🔥🧠🎬💻📱☁️👥👑✨📌📦🎁🔒💳])\s*(.+)$/u;
const SUB_BULLET_REGEX = /^([\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}✅✓✔•\-–—*⚡🚀🎨🗣️📽️💻🛠️📱📺🏠☁️👥])\s*(.+)$/u;

function cleanLinePrefix(line: string): string {
  return line
    .replace(/^[\s✅✓✔•\-–—*]+/, '')
    .replace(/^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]\s*/u, '')
    .trim();
}

export function parseProductDescription(
  description?: string,
  explicitFeatures?: string[]
): ParsedProductDescription {
  const raw = (description || '').trim();
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // 1. Summary: pick the first meaningful prose line(s) that aren't just a short section header
  const summaryCandidates: string[] = [];
  for (const line of lines) {
    if (summaryCandidates.length >= 2) break;
    const cleaned = cleanLinePrefix(line);
    if (cleaned.length >= 20) {
      summaryCandidates.push(cleaned);
    }
  }
  const summary = summaryCandidates.join(' ') || raw.slice(0, 180);

  // 2. Parse emoji-headed blocks into sections
  const sections: ParsedDescriptionSection[] = [];
  let currentSection: ParsedDescriptionSection | null = null;

  for (const line of lines) {
    const isShortHeader = line.length <= 55 && !line.includes('—') && !line.includes(':') && SECTION_HEADER_REGEX.test(line);
    const isColonHeader = line.endsWith(':') && line.length <= 60;

    if (isShortHeader || isColonHeader) {
      if (currentSection && currentSection.items.length > 0) {
        sections.push(currentSection);
      }
      currentSection = { title: line.replace(/:$/, '').trim(), items: [] };
    } else if (currentSection) {
      currentSection.items.push(line);
    } else {
      currentSection = { title: 'نبذة عن المنتج', items: [line] };
    }
  }
  if (currentSection && currentSection.items.length > 0) {
    sections.push(currentSection);
  }

  // 3. Highlights: use explicit product.features first, then fill up to 6 from checkmark/bullet lines
  const highlights: string[] = [];
  const seen = new Set<string>();

  const pushHighlight = (text: string) => {
    const clean = cleanLinePrefix(text);
    if (!clean || clean.length < 4) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    highlights.push(clean);
  };

  if (explicitFeatures && explicitFeatures.length > 0) {
    explicitFeatures.forEach(pushHighlight);
  }

  // Prefer lines marked with ✅ / ✓ / ✔ or containing '—'
  for (const line of lines) {
    if (highlights.length >= 6) break;
    if (/^[✅✓✔]/.test(line) || line.includes('—')) {
      pushHighlight(line);
    }
  }

  // Fill remaining slots up to 5-6 from other bullet lines
  if (highlights.length < 5) {
    for (const line of lines) {
      if (highlights.length >= 6) break;
      if (SUB_BULLET_REGEX.test(line) && line.length > 12) {
        pushHighlight(line);
      }
    }
  }

  return {
    summary,
    highlights: highlights.slice(0, 6),
    sections,
  };
}

export function formatOptionLabel(variantName: string, productName?: string): string {
  let label = (variantName || '').trim();
  if (!label) return '';

  // Remove redundant "اشتراك رسمي" / "اشتراك لمدة" prefixes when product title already says it
  label = label
    .replace(/^(?:إشتراك|اشتراك)\s+(?:رسمي\s+)?(?:لمدة\s+)?/i, '')
    .replace(/^(?:لمدة)\s+/i, '')
    .trim();

  // Convert "[حسابك برو]" or "(حسابك برو)" into "· حسابك برو"
  label = label
    .replace(/\s*\[([^\]]+)\]\s*/g, ' · $1')
    .replace(/\s*\(([^)]+)\)\s*/g, ' · $1')
    .replace(/\s*·\s*$/, '')
    .replace(/^\s*·\s*/, '')
    .trim();

  // Strip exact product brand phrase if it was duplicated inside the option
  if (productName) {
    const cleanProd = productName.replace(/[^\p{L}\p{N}\s]/gu, '').trim();
    if (cleanProd.length > 4 && label.toLowerCase().includes(cleanProd.toLowerCase())) {
      const stripped = label.replace(new RegExp(cleanProd, 'ig'), '').replace(/\s{2,}/g, ' ').trim();
      if (stripped.length >= 3) label = stripped;
    }
  }

  return label || variantName;
}

export interface VariantTypeGroup {
  accountType: string;
  items: Array<{
    variant: import('@/types').ProductVariant;
    durationLabel: string;
  }>;
}

export interface GroupedVariantsResult {
  useTwoColumnSelector: boolean;
  groups: VariantTypeGroup[];
}

const DURATION_REGEX = /(\d+\s*(?:شهر|أشهر|شهور|سنة|سنوات|أسبوع|أسابيع|يوم|أيام|month|months|year|years|week|weeks|day|days)|سنة\s*كاملة|شهر\s*واحد|مدى\s*الحياة)/i;

export function groupVariantsByTypeAndDuration(
  variants: import('@/types').ProductVariant[],
  productName?: string
): GroupedVariantsResult {
  if (!variants || variants.length < 2) {
    return { useTwoColumnSelector: false, groups: [] };
  }

  const parsed = variants.map((v) => {
    const cleaned = formatOptionLabel(v.name, productName);
    const parts = cleaned.split(/\s*·\s*/).map((p) => p.trim()).filter(Boolean);

    let durationLabel = '';
    let accountType = '';

    if (parts.length >= 2) {
      const durIdx = parts.findIndex((p) => DURATION_REGEX.test(p));
      if (durIdx !== -1) {
        durationLabel = parts[durIdx];
        accountType = parts.filter((_, idx) => idx !== durIdx).join(' · ');
      } else {
        durationLabel = parts[0];
        accountType = parts.slice(1).join(' · ');
      }
    } else {
      const durMatch = cleaned.match(DURATION_REGEX);
      if (durMatch) {
        durationLabel = durMatch[0].trim();
        accountType = cleaned.replace(durMatch[0], '').replace(/^[\s·\-]+|[\s·\-]+$/g, '').trim() || 'الباقة الأساسية';
      } else {
        durationLabel = cleaned;
        accountType = 'الباقة الأساسية';
      }
    }

    return { variant: v, accountType, durationLabel };
  });

  const map = new Map<string, Array<{ variant: import('@/types').ProductVariant; durationLabel: string }>>();
  parsed.forEach((item) => {
    const list = map.get(item.accountType) || [];
    list.push({ variant: item.variant, durationLabel: item.durationLabel });
    map.set(item.accountType, list);
  });

  const groups: VariantTypeGroup[] = Array.from(map.entries()).map(([accountType, items]) => ({
    accountType,
    items,
  }));

  const hasMultipleTypes = groups.length > 1;
  const hasMultipleDurations = groups.some((g) => g.items.length > 1);
  const useTwoColumnSelector = hasMultipleTypes || hasMultipleDurations;

  return { useTwoColumnSelector, groups };
}

export const PRODUCT_FAQ_ITEMS = {
  ar: [
    {
      q: 'كيف يتم التفعيل بعد الدفع؟',
      a: 'فور تأكيد الدفع بنجاح، تظهر بيانات التفعيل أو رابط التحميل مباشرة في شاشة التأكيد وتُحفظ دائماً في صفحة "حسابي"، كما تصلك نسخة آلية إلى بريدك الإلكتروني. للباقات التي تتطلب التفعيل على حسابك الشخصي، يتم التنفيذ بسرعة فور استلام الطلب.',
    },
    {
      q: 'هل الاشتراك على حسابي الشخصي؟',
      a: 'يعتمد ذلك على الباقة التي تختارها من الخيارات أعلاه؛ الباقات الموضحة بـ "حسابك الشخصي / برو" تُفعّل مباشرة على بريدك الشخصي بخصوصية كاملة، بينما تتوفر خيارات أخرى بحساب جاهز ومستقل حسب وصف كل منتج.',
    },
    {
      q: 'ما هي سياسة الضمان؟',
      a: 'نضمن لك صلاحية المنتج وعمله طوال الفترة المحددة في الوصف. وبحسب سياسة المتجر، في حال وجود أي خلل فني مثبت في الكود أو التفعيل ولم نتمكن من حله، نضمن لك استبدال المنتج أو استرجاع أموالك بالكامل.',
    },
    {
      q: 'ما هي طرق الدفع المتوفرة؟',
      a: 'نوفر الدفع الإلكتروني الآمن بالبطاقة الذهبية وبطاقة CIB عبر بوابات الدفع الرسمية المعتمدة (Chargily و OneClick)، بالإضافة إلى الدفع عبر Binance Pay و RedotPay.',
    },
  ],
  en: [
    {
      q: 'How is activation delivered after payment?',
      a: 'Immediately after payment confirmation, your activation details or download link appear on the confirmation screen and stay saved in "My Account", with a copy sent to your email. Account-upgrade packages are activated promptly after your order.',
    },
    {
      q: 'Is the subscription on my personal account?',
      a: 'It depends on the option you select above: options labeled personal/pro are activated directly on your own email with full privacy, while other options provide a dedicated ready account as described.',
    },
    {
      q: 'What is the warranty policy?',
      a: 'All products are covered for the full duration stated in the description. Per our store policy, if a verified technical issue occurs with a code or activation that we cannot resolve, we guarantee a replacement or a full refund.',
    },
    {
      q: 'What payment methods are accepted?',
      a: 'We support secure online payments with Edahabia and CIB cards via official gateways (Chargily & OneClick), as well as Binance Pay and RedotPay.',
    },
  ],
  fr: [
    {
      q: 'Comment se fait l’activation après le paiement ?',
      a: 'Dès la confirmation du paiement, vos informations d’activation ou votre lien de téléchargement s’affichent à l’écran et restent enregistrés dans « Mon compte », avec une copie par e-mail. Les offres sur compte personnel sont activées rapidement après commande.',
    },
    {
      q: 'L’abonnement est-il sur mon compte personnel ?',
      a: 'Cela dépend de l’option choisie : les formules indiquant compte personnel/pro sont activées directement sur votre propre e-mail en toute confidentialité, tandis que d’autres fournissent un compte dédié prêt à l’emploi.',
    },
    {
      q: 'Quelle est la politique de garantie ?',
      a: 'Votre produit est garanti pendant toute la durée indiquée. Conformément à notre politique, en cas de dysfonctionnement technique avéré non résolu, nous garantissons un remplacement ou un remboursement intégral.',
    },
    {
      q: 'Quels modes de paiement sont acceptés ?',
      a: 'Nous acceptons les cartes Edahabia et CIB via les passerelles officielles (Chargily et OneClick), ainsi que Binance Pay et RedotPay.',
    },
  ],
};
