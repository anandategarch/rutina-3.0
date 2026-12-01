// Peta ikon kebiasaan → komponen lucide (import statis agar tree-shaking aman)
import {
  GlassWater,
  Dumbbell,
  BookOpen,
  NotebookPen,
  Flower2,
  WalletCards,
  Languages,
  Sparkles,
  Phone,
  Sprout,
  HeartPulse,
  Moon,
  Footprints,
  Bike,
  Music,
  BookMarked,
  Brain,
  Droplets,
  Utensils,
  type LucideIcon,
} from "lucide-react";

export const HABIT_ICONS: Record<string, LucideIcon> = {
  "glass-water": GlassWater,
  dumbbell: Dumbbell,
  "book-open": BookOpen,
  "notebook-pen": NotebookPen,
  "flower-2": Flower2,
  "wallet-cards": WalletCards,
  languages: Languages,
  sparkles: Sparkles,
  phone: Phone,
  sprout: Sprout,
  "heart-pulse": HeartPulse,
  moon: Moon,
  footprints: Footprints,
  bike: Bike,
  music: Music,
  "book-marked": BookMarked,
  brain: Brain,
  droplets: Droplets,
  utensils: Utensils,
};

export function habitIcon(key: string | null | undefined): LucideIcon {
  if (!key) return Sprout;
  return HABIT_ICONS[key] ?? Sprout;
}

/** Label Indonesia untuk aria tombol ikon — jangan umumkan kunci teknis
 *  seperti "glass-water" ke screen reader (audit visual 3.0 P2). */
export const HABIT_ICON_LABELS: Record<string, string> = {
  "glass-water": "gelas air",
  dumbbell: "dumbel",
  "book-open": "buku terbuka",
  "notebook-pen": "catatan",
  "flower-2": "bunga",
  "wallet-cards": "kartu dompet",
  languages: "bahasa",
  sparkles: "kilau",
  phone: "telepon",
  sprout: "tunas",
  "heart-pulse": "detak jantung",
  moon: "bulan",
  footprints: "langkah kaki",
  bike: "sepeda",
  music: "musik",
  "book-marked": "buku penanda",
  brain: "otak",
  droplets: "butir air",
  utensils: "alat makan",
};

export function habitIconLabel(key: string | null | undefined): string {
  if (!key) return "tunas";
  return HABIT_ICON_LABELS[key] ?? "tunas";
}

// Warna kebiasaan → kelas tailwind (soft bg + deep text)
export const HABIT_COLOR: Record<string, { soft: string; deep: string; solid: string }> = {
  emerald: { soft: "bg-garden-soft", deep: "text-garden-deep", solid: "bg-garden" },
  amber: { soft: "bg-gold-soft", deep: "text-gold-deep", solid: "bg-gold" },
  teal: { soft: "bg-vault-soft", deep: "text-vault-deep", solid: "bg-vault" },
  rose: { soft: "bg-clay-soft", deep: "text-clay-deep", solid: "bg-clay" },
  orange: { soft: "bg-studio-soft", deep: "text-studio-deep", solid: "bg-studio" },
  stone: { soft: "bg-secondary", deep: "text-secondary-foreground", solid: "bg-secondary" },
};

export function habitColor(key: string | null | undefined) {
  if (!key) return HABIT_COLOR.emerald;
  return HABIT_COLOR[key] ?? HABIT_COLOR.emerald;
}
