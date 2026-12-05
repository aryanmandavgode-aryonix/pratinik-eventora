'use client'

import {
  Briefcase,
  Camera,
  Cpu,
  Dumbbell,
  Globe,
  GraduationCap,
  HeartPulse,
  Lightbulb,
  Mic,
  Music,
  Palette,
  Sparkles,
  Theater,
  Trophy,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react'

const ICONS: Record<string, LucideIcon> = {
  Music,
  Cpu,
  Briefcase,
  Trophy,
  GraduationCap,
  Palette,
  UtensilsCrossed,
  Lightbulb,
  Sparkles,
  Mic,
  Dumbbell,
  Camera,
  Theater,
  Globe,
  HeartPulse,
}

export function CategoryIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICONS[name] ?? Sparkles
  return <Icon className={className} aria-hidden />
}
