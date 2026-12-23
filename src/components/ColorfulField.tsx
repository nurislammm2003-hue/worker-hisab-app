import React from 'react';

export type FieldColorTheme =
  | 'emerald'
  | 'blue'
  | 'purple'
  | 'yellow'
  | 'orange'
  | 'pink'
  | 'teal'
  | 'indigo'
  | 'rose';

const THEME_STYLES: Record<
  FieldColorTheme,
  { box: string; circle: string }
> = {
  emerald: {
    box: 'bg-emerald-50/55 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800/70 focus-within:border-emerald-600 dark:focus-within:border-emerald-400 focus-within:bg-white dark:focus-within:bg-slate-950',
    circle: 'bg-emerald-100 dark:bg-emerald-900/60 border-emerald-200/80 dark:border-emerald-700/60',
  },
  blue: {
    box: 'bg-blue-50/55 dark:bg-blue-950/25 border-blue-200 dark:border-blue-800/70 focus-within:border-blue-600 dark:focus-within:border-blue-400 focus-within:bg-white dark:focus-within:bg-slate-950',
    circle: 'bg-blue-100 dark:bg-blue-900/60 border-blue-200/80 dark:border-blue-700/60',
  },
  purple: {
    box: 'bg-purple-50/55 dark:bg-purple-950/25 border-purple-200 dark:border-purple-800/70 focus-within:border-purple-600 dark:focus-within:border-purple-400 focus-within:bg-white dark:focus-within:bg-slate-950',
    circle: 'bg-purple-100 dark:bg-purple-900/60 border-purple-200/80 dark:border-purple-700/60',
  },
  yellow: {
    box: 'bg-amber-50/60 dark:bg-amber-950/25 border-amber-200 dark:border-amber-800/70 focus-within:border-amber-600 dark:focus-within:border-amber-400 focus-within:bg-white dark:focus-within:bg-slate-950',
    circle: 'bg-amber-100 dark:bg-amber-900/60 border-amber-200/80 dark:border-amber-700/60',
  },
  orange: {
    box: 'bg-orange-50/55 dark:bg-orange-950/25 border-orange-200 dark:border-orange-800/70 focus-within:border-orange-600 dark:focus-within:border-orange-400 focus-within:bg-white dark:focus-within:bg-slate-950',
    circle: 'bg-orange-100 dark:bg-orange-900/60 border-orange-200/80 dark:border-orange-700/60',
  },
  pink: {
    box: 'bg-pink-50/55 dark:bg-pink-950/25 border-pink-200 dark:border-pink-800/70 focus-within:border-pink-600 dark:focus-within:border-pink-400 focus-within:bg-white dark:focus-within:bg-slate-950',
    circle: 'bg-pink-100 dark:bg-pink-900/60 border-pink-200/80 dark:border-pink-700/60',
  },
  teal: {
    box: 'bg-teal-50/55 dark:bg-teal-950/25 border-teal-200 dark:border-teal-800/70 focus-within:border-teal-600 dark:focus-within:border-teal-400 focus-within:bg-white dark:focus-within:bg-slate-950',
    circle: 'bg-teal-100 dark:bg-teal-900/60 border-teal-200/80 dark:border-teal-700/60',
  },
  indigo: {
    box: 'bg-indigo-50/55 dark:bg-indigo-950/25 border-indigo-200 dark:border-indigo-800/70 focus-within:border-indigo-600 dark:focus-within:border-indigo-400 focus-within:bg-white dark:focus-within:bg-slate-950',
    circle: 'bg-indigo-100 dark:bg-indigo-900/60 border-indigo-200/80 dark:border-indigo-700/60',
  },
  rose: {
    box: 'bg-rose-50/55 dark:bg-rose-950/25 border-rose-200 dark:border-rose-800/70 focus-within:border-rose-600 dark:focus-within:border-rose-400 focus-within:bg-white dark:focus-within:bg-slate-950',
    circle: 'bg-rose-100 dark:bg-rose-900/60 border-rose-200/80 dark:border-rose-700/60',
  },
};

export function getFieldThemeClasses(color: FieldColorTheme) {
  return THEME_STYLES[color];
}

interface ColorfulFieldProps {
  emoji: string;
  color: FieldColorTheme;
  multiline?: boolean;
  className?: string;
  children: React.ReactNode;
}

export function ColorfulField({
  emoji,
  color,
  multiline = false,
  className = '',
  children,
}: ColorfulFieldProps) {
  const theme = THEME_STYLES[color];
  return (
    <div
      className={`compact-field flex ${
        multiline ? 'items-start py-1.5' : 'items-center h-9'
      } gap-2 rounded-lg border px-2 transition-colors ${theme.box} ${className}`}
    >
      <span
        aria-hidden="true"
        className={`w-5 h-5 rounded-full border flex items-center justify-center text-[11px] leading-none shrink-0 ${theme.circle}`}
      >
        {emoji}
      </span>
      {children}
    </div>
  );
}
