import React from 'react';
import { CompanyFilterOption, DatePresetOption, DateRange } from '../../utils/reportCalculations';
import {
  Building2,
  Calendar,
  RotateCcw,
  Printer,
  FileSpreadsheet,
} from 'lucide-react';

interface ReportsHeaderFiltersProps {
  companyFilter: CompanyFilterOption;
  setCompanyFilter: (opt: CompanyFilterOption) => void;
  datePreset: DatePresetOption;
  setDatePreset: (preset: DatePresetOption) => void;
  customStartDate: string;
  setCustomStartDate: (d: string) => void;
  customEndDate: string;
  setCustomEndDate: (d: string) => void;
  dateRange: DateRange;
  resetFilters: () => void;
  onExportMasterExcel: () => void;
  authWarning?: string;
  activeTab: string;
}

export const ReportsHeaderFilters: React.FC<ReportsHeaderFiltersProps> = ({
  companyFilter,
  setCompanyFilter,
  datePreset,
  setDatePreset,
  customStartDate,
  setCustomStartDate,
  customEndDate,
  setCustomEndDate,
  dateRange,
  resetFilters,
  onExportMasterExcel,
  authWarning,
}) => {
  return (
    <div className="no-print space-y-3 bg-white p-4 sm:p-5 rounded-xl border border-slate-200/90 shadow-2xs">
      {/* Top Row: Title, Period Badge & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-blue-50 text-blue-600 border border-blue-100 rounded-lg">
              <Building2 className="w-4 h-4" />
            </span>
            <h1 className="text-lg md:text-xl font-bold text-slate-900 tracking-tight">
              Financial Reports & GSTR-1 Analytics
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Audit-grade multi-company turnover, GST liabilities, receivables ageing, and customer exposure.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Active Period Pill */}
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 border border-blue-200/70 rounded-xl text-blue-900 font-semibold text-xs">
            <Calendar className="w-3.5 h-3.5 text-blue-600" />
            <span>{dateRange.label}</span>
          </div>

          {/* Master Excel Export Button */}
          <button
            type="button"
            onClick={onExportMasterExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
            title="Download full 8-sheet Excel workbook with all financial data"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Export Excel (.xlsx)</span>
          </button>

          {/* Print Button */}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print</span>
          </button>

          {/* Reset Filters */}
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
            title="Reset to Both Companies and Current Financial Year"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Filter Selectors Bar */}
      <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
        {/* Company Selector */}
        <div className="lg:col-span-5 flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200/60">
          <span className="text-[11px] font-bold text-slate-500 uppercase px-2 shrink-0">
            Entity:
          </span>
          <button
            type="button"
            onClick={() => setCompanyFilter('all')}
            className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold transition-all text-center cursor-pointer ${
              companyFilter === 'all'
                ? 'bg-white text-blue-600 shadow-2xs border border-slate-200/80 font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Both (SJEM + MNTS)
          </button>
          <button
            type="button"
            onClick={() => setCompanyFilter('sjem')}
            className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold transition-all text-center cursor-pointer ${
              companyFilter === 'sjem'
                ? 'bg-blue-600 text-white shadow-2xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            SJEM Only
          </button>
          <button
            type="button"
            onClick={() => setCompanyFilter('mnts')}
            className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold transition-all text-center cursor-pointer ${
              companyFilter === 'mnts'
                ? 'bg-blue-600 text-white shadow-2xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            MNTS Only
          </button>
        </div>

        {/* Date Preset Selector */}
        <div className="lg:col-span-4 flex items-center gap-2">
          <label className="text-xs font-semibold text-slate-600 shrink-0">Period:</label>
          <select
            value={datePreset}
            onChange={(e) => setDatePreset(e.target.value as DatePresetOption)}
            className="w-full px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-xl bg-slate-50 focus:bg-white text-slate-800 outline-none focus:border-blue-600 transition-colors cursor-pointer"
          >
            <option value="current_fy">Current Financial Year (FY 2026-27)</option>
            <option value="this_quarter">This Quarter (Indian Qtr)</option>
            <option value="this_month">This Month</option>
            <option value="previous_month">Previous Month</option>
            <option value="previous_fy">Previous Financial Year (FY 2025-26)</option>
            <option value="custom">Custom Date Range...</option>
          </select>
        </div>

        {/* Custom Date Range (Conditional) */}
        {datePreset === 'custom' ? (
          <div className="lg:col-span-3 flex items-center gap-1.5">
            <input
              type="date"
              value={customStartDate}
              onChange={(e) => setCustomStartDate(e.target.value)}
              className="w-1/2 px-2 py-1.5 text-xs border border-slate-200 rounded-xl bg-white text-slate-800 outline-none"
            />
            <span className="text-slate-400 text-xs">to</span>
            <input
              type="date"
              value={customEndDate}
              onChange={(e) => setCustomEndDate(e.target.value)}
              className="w-1/2 px-2 py-1.5 text-xs border border-slate-200 rounded-xl bg-white text-slate-800 outline-none"
            />
          </div>
        ) : (
          <div className="lg:col-span-3 text-[11px] text-slate-500 font-mono text-right hidden lg:block">
            {dateRange.startDate} → {dateRange.endDate}
          </div>
        )}
      </div>

      {/* Auth Restriction Warning Banner if any */}
      {authWarning && (
        <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-xs flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
          <span>{authWarning}</span>
        </div>
      )}
    </div>
  );
};
