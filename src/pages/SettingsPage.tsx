import React, { useState, useEffect } from 'react';
import { useBilling } from '../contexts/BillingContext';
import { useToast } from '../contexts/ToastContext';
import { CompanyDetails } from '../types';
import { Building, Landmark, Save, FileText, Settings2, Loader2 } from 'lucide-react';

/**
 * Builds a form-safe copy of companyDetails where every field has a concrete value.
 * Converts undefined optional fields to empty strings or 0 so that:
 * 1. Input fields always have a controlled value (no undefined → uncontrolled)
 * 2. The form object sent to Firestore never contains undefined
 */
function toFormState(details: CompanyDetails): CompanyDetails {
  return {
    name: details.name ?? '',
    tagline: details.tagline ?? '',
    proprietor: details.proprietor ?? '',
    gstin: details.gstin ?? '',
    pan: details.pan ?? '',
    phone: details.phone ?? '',
    alternatePhone: details.alternatePhone ?? '',
    email: details.email ?? '',
    address: details.address ?? '',
    city: details.city ?? '',
    state: details.state ?? '',
    stateCode: details.stateCode ?? '',
    pincode: details.pincode ?? '',
    bankName: details.bankName ?? '',
    accountNumber: details.accountNumber ?? '',
    ifscCode: details.ifscCode ?? '',
    branch: details.branch ?? '',
    upiId: details.upiId ?? '',
    invoicePrefix: details.invoicePrefix ?? '',
    quotationPrefix: details.quotationPrefix ?? '',
    defaultDueDays: details.defaultDueDays ?? 15,
    defaultGstRate: details.defaultGstRate ?? 18,
    defaultHsnSac: details.defaultHsnSac ?? '',
    defaultPlaceOfSupply: details.defaultPlaceOfSupply ?? details.state ?? '',
    defaultPlaceOfSupplyCode: details.defaultPlaceOfSupplyCode ?? details.stateCode ?? '',
    termsAndConditions: details.termsAndConditions ?? '',
    defaultNotes: details.defaultNotes ?? '',
    invoiceFooter: details.invoiceFooter ?? '',
  };
}

export const SettingsPage: React.FC = () => {
  const {
    companyDetails,
    companyDocPath,
    updateCompanyDetails,
    isSettingsLoading,
    settingsError,
    activeCompanyId,
    activeCompany,
    availableCompanies,
    switchCompany,
    isCompanySetupComplete,
    settingsDiagnostic,
  } = useBilling();
  const { showToast } = useToast();

  const [form, setForm] = useState<CompanyDetails>(() => toFormState(companyDetails));
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Visible diagnostic state — shows save result on-screen without needing DevTools
  const [diagnostic, setDiagnostic] = useState<{
    status: 'idle' | 'saving' | 'success' | 'error';
    message: string;
    timestamp: string;
  }>({ status: 'idle', message: '', timestamp: '' });

  // Synchronize form state from Firestore-backed companyDetails
  // Skip if user is actively editing (isDirty) or saving
  useEffect(() => {
    if (isSaving) {
      console.log('[Settings Debug] useEffect skipped: isSaving=true');
      return;
    }
    if (isDirty) {
      console.log('[Settings Debug] useEffect skipped: isDirty=true');
      return;
    }
    const newFormState = toFormState(companyDetails);
    console.log('[Settings Debug] useEffect syncing form from companyDetails:', JSON.stringify(newFormState));
    setForm(newFormState);
  }, [companyDetails, isSettingsLoading]);

  const handleChange = (field: string, value: string | number) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (!isDirty) setIsDirty(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    const now = new Date().toLocaleTimeString();
    setDiagnostic({ status: 'saving', message: 'Writing to Firestore + verifying with getDoc...', timestamp: now });
    console.log('[Settings Debug] handleSubmit: saving form:', JSON.stringify(form));
    try {
      const verified = await updateCompanyDetails(form);
      // Update form from VERIFIED Firestore data (post-write getDoc)
      setForm(toFormState(verified));
      setIsDirty(false);
      setDiagnostic({
        status: 'success',
        message: `Verified from Firestore: name="${verified.name}", prefix="${verified.invoicePrefix}", hsn="${verified.defaultHsnSac}", gst=${verified.defaultGstRate}`,
        timestamp: now,
      });
      showToast('Settings saved and verified from Firestore!', 'success');
    } catch (err: any) {
      const errMsg = err?.message || err?.code || String(err);
      console.error('Failed to save settings to Firestore:', err);
      setDiagnostic({
        status: 'error',
        message: `Save/verify FAILED: ${errMsg}`,
        timestamp: now,
      });
      showToast('Failed to save settings: ' + errMsg, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  if (isSettingsLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-16 bg-white rounded-2xl border border-neutral-200">
        <Loader2 className="w-8 h-8 animate-spin text-amber-600 mb-3" />
        <p className="text-xs font-semibold text-neutral-600">Loading settings from Firestore...</p>
      </div>
    );
  }

  if (settingsError) {
    return (
      <div className="p-6 bg-red-50 border border-red-300 rounded-2xl text-sm text-red-800">
        <p className="font-bold mb-1">⚠️ Failed to load settings from Firestore</p>
        <p className="text-xs font-mono">{settingsError}</p>
        <p className="text-xs mt-2">Check: Firestore security rules are deployed, network is connected, and Firebase project sjem-a7c5f is correctly configured.</p>
      </div>
    );
  }

  const isSetupComplete = isCompanySetupComplete(companyDetails);

  return (
    <form onSubmit={handleSubmit} className="space-y-6 pb-12">
      {/* Header & Active Company Selection */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider">Company Profile</span>
            <span
              className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full ${
                isSetupComplete
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border border-amber-200'
              }`}
            >
              {isSetupComplete ? 'Setup Active' : 'Setup Incomplete'}
            </span>
          </div>
          <h1 className="text-xl md:text-2xl font-black text-neutral-900 tracking-tight">
            {activeCompany.name}
          </h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Configure legal entity details, GSTIN, PAN, bank accounts, and invoice/quotation templates for {activeCompany.shortName}.
          </p>
        </div>

        {/* Company Quick-Switch Tabs */}
        <div className="flex items-center gap-1.5 p-1 bg-white rounded-xl border border-neutral-200 shadow-xs">
          {availableCompanies.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => switchCompany(c.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                c.id === activeCompanyId
                  ? 'bg-amber-600 text-white shadow-xs font-black'
                  : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100'
              }`}
            >
              {c.shortName}
            </button>
          ))}
        </div>
      </div>

      {/* Incomplete Setup Alert for MNTS or Unconfigured Profile */}
      {!isSetupComplete && (
        <div className="p-4 bg-amber-50 border border-amber-200/90 rounded-2xl flex items-start gap-3">
          <div className="w-8 h-8 rounded-xl bg-amber-100 flex items-center justify-center text-amber-700 shrink-0 mt-0.5">
            <Building className="w-4 h-4" />
          </div>
          <div className="text-xs text-amber-950">
            <h4 className="font-bold text-sm text-amber-900">
              {activeCompany.name} — Legal & Banking Details Required
            </h4>
            <p className="mt-1 text-neutral-700 leading-relaxed">
              Official tax invoices cannot be issued for {activeCompany.shortName} until verified legal details are saved.
              Please enter the official GSTIN, PAN, registered office address, and bank account information below and click Save Settings.
            </p>
          </div>
        </div>
      )}

      {/* DIAGNOSTIC BANNER — shows Firestore write result on-screen */}
      {diagnostic.status !== 'idle' && (
        <div
          className={`p-3 rounded-xl text-xs font-mono border ${
            diagnostic.status === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
              : diagnostic.status === 'error'
              ? 'bg-red-50 border-red-300 text-red-800'
              : 'bg-amber-50 border-amber-300 text-amber-800'
          }`}
        >
          <div className="font-bold">[SETTINGS DIAGNOSTIC] {diagnostic.timestamp}</div>
          <div>{diagnostic.message}</div>
          {diagnostic.status === 'error' && (
            <div className="mt-1 font-bold text-red-900 whitespace-pre-line">
              ⚠️ Firestore write FAILED. Check if Firestore security rules are deployed.
              Target: {companyDocPath || (activeCompanyId === 'mnts' ? 'companies/mnts' : 'companies/sjem')}
              Verify rules allow write to companies/{activeCompanyId} for authorized owners.
            </div>
          )}
        </div>
      )}

      {/* Settings diagnostic readout */}
      {settingsDiagnostic && (
        <div className="p-3 mt-3 rounded-xl text-xs font-mono bg-slate-50 border border-slate-200 text-slate-800">
          <div className="font-bold">[SETTINGS DIAGNOSTIC]</div>
          <div>projectId: {settingsDiagnostic.projectId}</div>
          <div>firestoreDatabaseId: {settingsDiagnostic.firestoreDatabaseId}</div>
          <div>authUid: {settingsDiagnostic.authUid}</div>
          <div>collection: {settingsDiagnostic.collection}</div>
          <div>documentId: {settingsDiagnostic.documentId}</div>
          <div>documentPath: {settingsDiagnostic.documentPath}</div>
          {settingsDiagnostic.readErrorCode && (
            <div className="text-red-700">readErrorCode: {settingsDiagnostic.readErrorCode}</div>
          )}
          {settingsDiagnostic.readErrorMessage && (
            <div className="text-red-700">readErrorMessage: {settingsDiagnostic.readErrorMessage}</div>
          )}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-black text-neutral-900 tracking-tight">
            Company Profile & Billing Configuration
          </h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Configure letterhead, GST credentials, bank accounts, and invoice defaults stored in Firestore.
          </p>
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>Save Changes</span>
        </button>
      </div>

      {/* Business Details Card */}
      <div className="bg-white p-6 rounded-2xl border border-neutral-200/80 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-neutral-100">
          <div className="w-8 h-8 bg-amber-50 rounded-lg flex items-center justify-center text-amber-700">
            <Building className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-neutral-900">Enterprise & GST Profile</h3>
            <p className="text-[11px] text-neutral-500">Authoritative firm identity printed on all tax invoices</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-neutral-700 mb-1">Company / Firm Name *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => handleChange('name', e.target.value)}
              className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none font-bold"
            />
          </div>

          <div>
            <label className="block font-semibold text-neutral-700 mb-1">Proprietor Name *</label>
            <input
              type="text"
              required
              value={form.proprietor}
              onChange={(e) => handleChange('proprietor', e.target.value)}
              className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block font-semibold text-neutral-700 mb-1">Tagline / Sub-header</label>
            <input
              type="text"
              value={form.tagline}
              onChange={(e) => handleChange('tagline', e.target.value)}
              className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-neutral-700 mb-1">GSTIN Number *</label>
            <input
              type="text"
              required
              value={form.gstin}
              onChange={(e) => handleChange('gstin', e.target.value.toUpperCase())}
              className="w-full px-3 py-2 border border-neutral-300 rounded-xl font-mono uppercase focus:ring-1 focus:ring-amber-500 outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-neutral-700 mb-1">PAN Number *</label>
            <input
              type="text"
              required
              value={form.pan}
              onChange={(e) => handleChange('pan', e.target.value.toUpperCase())}
              className="w-full px-3 py-2 border border-neutral-300 rounded-xl font-mono uppercase focus:ring-1 focus:ring-amber-500 outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block font-semibold text-neutral-700 mb-1">Registered Address *</label>
            <input
              type="text"
              required
              value={form.address}
              onChange={(e) => handleChange('address', e.target.value)}
              className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-neutral-700 mb-1">City</label>
            <input
              type="text"
              value={form.city}
              onChange={(e) => handleChange('city', e.target.value)}
              className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold text-neutral-700 mb-1">State</label>
              <input
                type="text"
                value={form.state}
                onChange={(e) => handleChange('state', e.target.value)}
                className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-neutral-700 mb-1">State Code</label>
              <input
                type="text"
                value={form.stateCode}
                onChange={(e) => handleChange('stateCode', e.target.value)}
                className="w-full px-2 py-2 border border-neutral-300 rounded-xl font-mono text-center focus:ring-1 focus:ring-amber-500 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-neutral-700 mb-1">Phone *</label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => handleChange('phone', e.target.value)}
              className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-neutral-700 mb-1">Alternate Phone</label>
            <input
              type="text"
              value={form.alternatePhone ?? ''}
              onChange={(e) => handleChange('alternatePhone', e.target.value)}
              className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-neutral-700 mb-1">Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => handleChange('email', e.target.value)}
              className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none"
            />
          </div>
        </div>
      </div>

      {/* Invoice Settings Card */}
      <div className="bg-white p-6 rounded-2xl border border-neutral-200/80 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-neutral-100">
          <div className="w-8 h-8 bg-emerald-50 rounded-lg flex items-center justify-center text-emerald-700">
            <Settings2 className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-neutral-900">Invoice Defaults & Settings</h3>
            <p className="text-[11px] text-neutral-500">Configurable defaults for new tax invoice generation</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-neutral-700 mb-1">Invoice Number Prefix</label>
            <input
              type="text"
              value={form.invoicePrefix ?? ''}
              onChange={(e) => handleChange('invoicePrefix', e.target.value.toUpperCase())}
              placeholder="e.g. SJEM"
              className="w-full px-3 py-2 border border-neutral-300 rounded-xl font-mono uppercase focus:ring-1 focus:ring-amber-500 outline-none"
            />
            <span className="text-[10px] text-neutral-400">Generates: {form.invoicePrefix || activeCompany.shortName}/26-27/001</span>
          </div>

          <div>
            <label className="block font-semibold text-neutral-700 mb-1">Quotation Number Prefix</label>
            <input
              type="text"
              value={form.quotationPrefix ?? ''}
              onChange={(e) => handleChange('quotationPrefix', e.target.value.toUpperCase())}
              placeholder="e.g. SJEM"
              className="w-full px-3 py-2 border border-neutral-300 rounded-xl font-mono uppercase focus:ring-1 focus:ring-amber-500 outline-none"
            />
            <span className="text-[10px] text-neutral-400">Generates: {form.quotationPrefix || activeCompany.shortName}/QTN/26-27/001</span>
          </div>

          <div>
            <label className="block font-semibold text-neutral-700 mb-1">Default Due Period (Days)</label>
            <input
              type="number"
              min="0"
              max="90"
              value={form.defaultDueDays ?? 15}
              onChange={(e) => handleChange('defaultDueDays', Number(e.target.value) || 0)}
              className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none"
            />
            <span className="text-[10px] text-neutral-400">Auto-sets invoice due date</span>
          </div>

          <div>
            <label className="block font-semibold text-neutral-700 mb-1">Default HSN / SAC Code</label>
            <input
              type="text"
              value={form.defaultHsnSac ?? ''}
              onChange={(e) => handleChange('defaultHsnSac', e.target.value)}
              className="w-full px-3 py-2 border border-neutral-300 rounded-xl font-mono focus:ring-1 focus:ring-amber-500 outline-none"
            />
            <span className="text-[10px] text-neutral-400">9973 = Machinery Rental Tariff</span>
          </div>

          <div>
            <label className="block font-semibold text-neutral-700 mb-1">Default GST Rate (%)</label>
            <input
              type="number"
              min="0"
              max="28"
              value={form.defaultGstRate ?? 18}
              onChange={(e) => handleChange('defaultGstRate', Number(e.target.value) || 0)}
              className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none"
            />
            <span className="text-[10px] text-neutral-400">Standard equipment rental: 18%</span>
          </div>

          <div>
            <label className="block font-semibold text-neutral-700 mb-1">Default Place of Supply</label>
            <input
              type="text"
              value={form.defaultPlaceOfSupply ?? ''}
              onChange={(e) => handleChange('defaultPlaceOfSupply', e.target.value)}
              className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-neutral-700 mb-1">Default State Code</label>
            <input
              type="text"
              value={form.defaultPlaceOfSupplyCode ?? ''}
              onChange={(e) => handleChange('defaultPlaceOfSupplyCode', e.target.value)}
              className="w-full px-3 py-2 border border-neutral-300 rounded-xl font-mono text-center focus:ring-1 focus:ring-amber-500 outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block font-semibold text-neutral-700 mb-1">Invoice Terms & Conditions</label>
            <textarea
              rows={4}
              value={form.termsAndConditions ?? ''}
              onChange={(e) => handleChange('termsAndConditions', e.target.value)}
              className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none font-mono text-[11px]"
            />
            <span className="text-[10px] text-neutral-400">Line breaks are preserved on printed invoices</span>
          </div>

          <div className="md:col-span-2">
            <label className="block font-semibold text-neutral-700 mb-1">Default Invoice Notes / Message</label>
            <input
              type="text"
              value={form.defaultNotes ?? ''}
              onChange={(e) => handleChange('defaultNotes', e.target.value)}
              className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-neutral-700 mb-1">Invoice Footer / Declaration</label>
            <input
              type="text"
              value={form.invoiceFooter ?? ''}
              onChange={(e) => handleChange('invoiceFooter', e.target.value)}
              className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none"
            />
          </div>
        </div>
      </div>

      {/* Bank Account Card */}
      <div className="bg-white p-6 rounded-2xl border border-neutral-200/80 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-neutral-100">
          <div className="w-8 h-8 bg-blue-50 rounded-lg flex items-center justify-center text-blue-700">
            <Landmark className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-neutral-900">Bank Account for RTGS / NEFT / IMPS</h3>
            <p className="text-[11px] text-neutral-500">Printed directly onto invoices for customer payments</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-neutral-700 mb-1">Bank Name *</label>
            <input
              type="text"
              value={form.bankName}
              onChange={(e) => handleChange('bankName', e.target.value)}
              className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none font-semibold"
            />
          </div>

          <div>
            <label className="block font-semibold text-neutral-700 mb-1">Account Number *</label>
            <input
              type="text"
              value={form.accountNumber}
              onChange={(e) => handleChange('accountNumber', e.target.value)}
              className="w-full px-3 py-2 border border-neutral-300 rounded-xl font-mono font-bold focus:ring-1 focus:ring-amber-500 outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-neutral-700 mb-1">IFSC Code *</label>
            <input
              type="text"
              value={form.ifscCode}
              onChange={(e) => handleChange('ifscCode', e.target.value.toUpperCase())}
              className="w-full px-3 py-2 border border-neutral-300 rounded-xl font-mono uppercase focus:ring-1 focus:ring-amber-500 outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-neutral-700 mb-1">Branch Name</label>
            <input
              type="text"
              value={form.branch}
              onChange={(e) => handleChange('branch', e.target.value)}
              className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-neutral-700 mb-1">UPI ID (Optional)</label>
            <input
              type="text"
              value={form.upiId ?? ''}
              onChange={(e) => handleChange('upiId', e.target.value)}
              placeholder="e.g. saijyothi@sbi"
              className="w-full px-3 py-2 border border-neutral-300 rounded-xl font-mono focus:ring-1 focus:ring-amber-500 outline-none"
            />
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          className="inline-flex items-center gap-2 px-6 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>Save Changes</span>
        </button>
      </div>
    </form>
  );
};

