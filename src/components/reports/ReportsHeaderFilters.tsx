import React from 'react';
import { CompanyFilterOption, DatePresetOption, DateRange } from '../../utils/reportCalculations';
import { 
  Building2, 
  Calendar, 
  RotateCcw, 
  Printer, 
  FileSpreadsheet, 
  Download, 
  ChevronDown 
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
    <div className="no-print space-y-3 bg-white p-4 sm:p-5 rounded-2xl border border-neutral-200/80 shadow-xs">
      {/* Top Row: Title, Period Badge & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-amber-500/10 text-amber-700 rounded-lg">
              <Building2 className="w-4 h-4" />
            </span>
            <h1 className="text-lg md:text-xl font-black text-neutral-900 tracking-tight">
              Advanced Financial Reports & Analytics
            </h1>
          </div>
          <p className="text-xs text-neutral-500 mt-0.5">
            Audit-grade multi-company turnover, GST liabilities, receivables ageing, and customer exposure.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Active Period Pill */}
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 border border-amber-200/70 rounded-xl text-amber-900 font-bold text-xs">
            <Calendar className="w-3.5 h-3.5 text-amber-700" />
            <span>{dateRange.label}</span>
          </div>

          {/* Master Excel Export Button */}
          <button
            type="button"
            onClick={onExportMasterExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
            title="Download full 8-sheet Excel workbook with all financial data"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Export Excel (.xlsx)</span>
          </button>

          {/* Print Button */}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-neutral-800 hover:bg-neutral-900 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print</span>
          </button>

          {/* Reset Filters */}
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-neutral-500 hover:text-neutral-800 hover:bg-neutral-100 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
            title="Reset to Both Companies and Current Financial Year"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Filter Selectors Bar */}
      <div className="pt-3 border-t border-neutral-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
        {/* Company Selector */}
        <div className="lg:col-span-5 flex items-center gap-1.5 bg-neutral-100/80 p-1 rounded-xl">
          <span className="text-[11px] font-bold text-neutral-500 uppercase px-2 shrink-0">Company:</span>
          <button
            type="button"
            onClick={() => setCompanyFilter('all')}
            className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all text-center cursor-pointer ${
              companyFilter === 'all'
                ? 'bg-white text-neutral-900 shadow-xs border border-neutral-200/80 font-black'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            Both (SJEM + MNTS)
          </button>
          <button
            type="button"
            onClick={() => setCompanyFilter('sjem')}
            className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all text-center cursor-pointer ${
              companyFilter === 'sjem'
                ? 'bg-amber-600 text-white shadow-xs font-black'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            SJEM Only
          </button>
          <button
            type="button"
            onClick={() => setCompanyFilter('mnts')}
            className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all text-center cursor-pointer ${
              companyFilter === 'mnts'
                ? 'bg-amber-600 text-white shadow-xs font-black'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            MNTS Only
          </button>
        </div>

        {/* Date Preset Selector */}
        <div className="lg:col-span-4 flex items-center gap-2">
          <label className="text-xs font-bold text-neutral-600 shrink-0">Period:</label>
          <select
            value={datePreset}
            onChange={(e) => setDatePreset(e.target.value as DatePresetOption)}
            className="w-full px-3 py-1.5 text-xs font-medium border border-neutral-300 rounded-xl bg-white text-neutral-800 outline-none focus:border-amber-500 transition-colors cursor-pointer"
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
              className="w-1/2 px-2 py-1.5 text-xs border border-neutral-300 rounded-xl bg-white text-neutral-800 outline-none"
            />
            <span className="text-neutral-400 text-xs">to</span>
            <input
              type="date"
              value={customEndDate}
              onChange={(e) => setCustomEndDate(e.target.value)}
              className="w-1/2 px-2 py-1.5 text-xs border border-neutral-300 rounded-xl bg-white text-neutral-800 outline-none"
            />
          </div>
        ) : (
          <div className="lg:col-span-3 text-[11px] text-neutral-500 font-mono text-right hidden lg:block">
            {dateRange.startDate} → {dateRange.endDate}
          </div>
        )}
      </div>

      {/* Auth Restriction Warning Banner if any */}
      {authWarning && (
        <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-xs flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0"></span>
          <span>{authWarning}</span>
        </div>
      )}
    </div>
  );
};

