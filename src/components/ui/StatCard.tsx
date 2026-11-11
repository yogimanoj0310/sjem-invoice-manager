import React from 'react';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  color?: 'blue' | 'amber' | 'emerald' | 'rose' | 'indigo' | 'slate';
  trend?: string;
  onClick?: () => void;
}

const colorStyles: Record<string, { iconBg: string; borderHover: string; accentBar: string }> = {
  blue: {
    iconBg: 'bg-blue-50 text-blue-600 border-blue-100',
    borderHover: 'hover:border-blue-300',
    accentBar: 'bg-blue-600',
  },
  amber: {
    iconBg: 'bg-amber-50 text-amber-600 border-amber-100',
    borderHover: 'hover:border-amber-300',
    accentBar: 'bg-amber-500',
  },
  emerald: {
    iconBg: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    borderHover: 'hover:border-emerald-300',
    accentBar: 'bg-emerald-500',
  },
  rose: {
    iconBg: 'bg-rose-50 text-rose-600 border-rose-100',
    borderHover: 'hover:border-rose-300',
    accentBar: 'bg-rose-500',
  },
  indigo: {
    iconBg: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    borderHover: 'hover:border-indigo-300',
    accentBar: 'bg-indigo-600',
  },
  slate: {
    iconBg: 'bg-slate-100 text-slate-700 border-slate-200',
    borderHover: 'hover:border-slate-300',
    accentBar: 'bg-slate-600',
  },
};

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  color = 'blue',
  trend,
  onClick,
}) => {
  const theme = colorStyles[color] || colorStyles.blue;

  return (
    <div
      onClick={onClick}
      className={`group relative bg-white rounded-xl p-5 border border-slate-200/90 shadow-2xs transition-all duration-200 flex items-start justify-between overflow-hidden ${
        onClick ? `cursor-pointer ${theme.borderHover} hover:shadow-sm` : ''
      }`}
    >
      <div className="min-w-0 flex-1 pr-3">
        <div className="flex items-center gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 truncate">{title}</p>
          {trend && (
            <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-100">
              {trend}
            </span>
          )}
        </div>
        <h3 className="text-2xl font-bold text-slate-900 mt-2 tracking-tight font-mono truncate">{value}</h3>
        {subtitle && <p className="text-xs text-slate-500 mt-1.5 font-medium truncate">{subtitle}</p>}
      </div>
      <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${theme.iconBg}`}>
        <Icon className="w-5 h-5" />
      </div>
    </div>
  );
};
