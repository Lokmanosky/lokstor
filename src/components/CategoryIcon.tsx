import React from 'react';
import {
  Package,
  Gamepad2,
  KeyRound,
  Smartphone,
  Laptop,
  Music,
  Tv,
  GraduationCap,
  BookOpen,
  Gift,
  Star,
  ShieldCheck,
  Zap,
  Flame,
  Palette,
  Trophy,
  Globe,
  Target,
  Sparkles,
  Wand2,
  Cpu,
  CreditCard,
  Bot,
  type LucideIcon,
} from 'lucide-react';

export interface CategoryIconOption {
  key: string;
  label: string;
  icon: LucideIcon;
  colorClass: string;
}

export const CATEGORY_ICON_OPTIONS: CategoryIconOption[] = [
  { key: 'sparkles', label: 'نجوم AI', icon: Sparkles, colorClass: 'text-cyan-400' },
  { key: 'wand', label: 'أدوات AI', icon: Wand2, colorClass: 'text-teal-400' },
  { key: 'cpu', label: 'ذكاء وتقنية', icon: Cpu, colorClass: 'text-sky-400' },
  { key: 'bot', label: 'روبوتات AI', icon: Bot, colorClass: 'text-emerald-400' },
  { key: 'package', label: 'عام', icon: Package, colorClass: 'text-teal-400' },
  { key: 'key', label: 'اشتراكات', icon: KeyRound, colorClass: 'text-amber-400' },
  { key: 'gamepad', label: 'ألعاب', icon: Gamepad2, colorClass: 'text-indigo-400' },
  { key: 'credit-card', label: 'بطاقات', icon: CreditCard, colorClass: 'text-sky-400' },
  { key: 'smartphone', label: 'تطبيقات', icon: Smartphone, colorClass: 'text-blue-400' },
  { key: 'laptop', label: 'برمجيات', icon: Laptop, colorClass: 'text-slate-300' },
  { key: 'tv', label: 'ترفيه', icon: Tv, colorClass: 'text-rose-400' },
  { key: 'music', label: 'صوتيات', icon: Music, colorClass: 'text-violet-400' },
  { key: 'palette', label: 'تصميم', icon: Palette, colorClass: 'text-pink-400' },
  { key: 'gift', label: 'هدايا', icon: Gift, colorClass: 'text-amber-400' },
  { key: 'zap', label: 'شحن سريع', icon: Zap, colorClass: 'text-yellow-400' },
  { key: 'flame', label: 'الأكثر طلباً', icon: Flame, colorClass: 'text-orange-400' },
  { key: 'shield', label: 'حماية', icon: ShieldCheck, colorClass: 'text-emerald-400' },
  { key: 'graduation', label: 'تعليم', icon: GraduationCap, colorClass: 'text-sky-400' },
  { key: 'book', label: 'كتب', icon: BookOpen, colorClass: 'text-teal-400' },
  { key: 'trophy', label: 'مميز', icon: Trophy, colorClass: 'text-amber-400' },
  { key: 'globe', label: 'دولي', icon: Globe, colorClass: 'text-cyan-400' },
  { key: 'star', label: 'تقييم', icon: Star, colorClass: 'text-yellow-400' },
  { key: 'target', label: 'عروض', icon: Target, colorClass: 'text-rose-400' },
];

const LEGACY_EMOJI_TO_KEY: Record<string, string> = {
  '📦': 'package',
  '🎮': 'gamepad',
  '🔑': 'key',
  '📱': 'smartphone',
  '💻': 'laptop',
  '🎵': 'music',
  '📺': 'tv',
  '🎓': 'graduation',
  '📚': 'book',
  '🎁': 'gift',
  '⭐': 'star',
  '🛡️': 'shield',
  '🛡': 'shield',
  '⚡': 'zap',
  '🔥': 'flame',
  '🎨': 'palette',
  '🏆': 'trophy',
  '🌐': 'globe',
  '🎯': 'target',
  '✨': 'sparkles',
  '💳': 'credit-card',
  '🤖': 'bot',
};

export function resolveCategoryIcon(value?: string): CategoryIconOption {
  const clean = (value || '').trim();
  const mappedKey = LEGACY_EMOJI_TO_KEY[clean] || clean;
  return CATEGORY_ICON_OPTIONS.find((opt) => opt.key === mappedKey) || CATEGORY_ICON_OPTIONS[0];
}

export function CategoryIcon({
  value,
  sizeClass = 'w-4 h-4',
  withBadge = false,
}: {
  value?: string;
  sizeClass?: string;
  withBadge?: boolean;
}) {
  const opt = resolveCategoryIcon(value);
  const Icon = opt.icon;

  if (withBadge) {
    return (
      <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-[var(--store-primary,var(--admin-primary))]/15 border border-[var(--store-primary,var(--admin-primary))]/25 shrink-0">
        <Icon className={`${sizeClass} ${opt.colorClass}`} />
      </span>
    );
  }

  return <Icon className={`${sizeClass} ${opt.colorClass} shrink-0`} />;
}
