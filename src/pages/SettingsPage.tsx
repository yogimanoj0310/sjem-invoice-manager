import React, { useState, useEffect, useRef } from 'react';
import { useBilling } from '../contexts/BillingContext';
import { useCompany } from '../contexts/CompanyContext';
import { useToast } from '../contexts/ToastContext';
import { INDIAN_STATES } from '../constants/states';
import { BankAccount } from '../types';
import { DEFAULT_SIGNATURES, resolveCompanySignature } from '../utils/signatures';
import {
  Save,
  Building2,
  Landmark,
  FileText,
  AlertCircle,
  Loader2,
  Check,
  Plus,
  Pencil,
  Trash2,
  Star,
  X,
  PenTool,
  Upload,
  RotateCcw,
} from 'lucide-react';

export const SettingsPage: React.FC = () => {
  const {
    companyDetails,
    updateCompanyDetails,
    isSettingsLoading,
    settingsError,
    settingsDiagnostic,
  } = useBilling();
  const { activeCompanyId, activeCompany, availableCompanies, switchCompany } = useCompany();
  const { showToast } = useToast();

  const [form, setForm] = useState(companyDetails);
  const [isSaving, setIsSaving] = useState(false);

  const [isBankModalOpen, setIsBankModalOpen] = useState(false);
  const [editingBankId, setEditingBankId] = useState<string | null>(null);
  const [bankDraft, setBankDraft] = useState<BankAccount>({
    id: '',
    accountName: '',
    bankName: '',
    accountHolderName: '',
    accountNumber: '',
    ifscCode: '',
    branch: '',
    upiId: '',
    isActive: true,
    isDefault: false,
  });

  useEffect(() => {
    setForm(companyDetails);
  }, [companyDetails, activeCompanyId]);

  const handleStateChange = (stateName: string) => {
    const found = INDIAN_STATES.find((s) => s.name === stateName);
    setForm((prev) => ({
      ...prev,
      state: stateName,
      stateCode: found ? found.code : prev.stateCode,
    }));
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSignatureFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('Please upload a valid image file (PNG, JPG, or WebP).', 'error');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      showToast('Image file size must be under 2MB.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) {
        setForm((prev) => ({
          ...prev,
          signatureUrl: dataUrl,
          signatureEnabled: true,
        }));
        showToast(
          `New signature image selected for ${activeCompany.shortLabel}. Click "Save Company Settings" to persist.`,
          'success'
        );
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRemoveSignature = () => {
    setForm((prev) => ({
      ...prev,
      signatureUrl: '',
      signatureEnabled: false,
    }));
    showToast(
      `Signature removed for ${activeCompany.shortLabel}. Click "Save Company Settings" to persist.`,
      'info'
    );
  };

  const handleRestoreDefaultSignature = () => {
    const defaults = DEFAULT_SIGNATURES[activeCompanyId === 'mnts' ? 'mnts' : 'sjem'];
    setForm((prev) => ({
      ...prev,
      signatureUrl: defaults.signatureUrl,
      signatureEnabled: true,
      proprietor: prev.proprietor || defaults.signatoryName,
      authorizedSignatoryName: defaults.signatoryName,
    }));
    showToast(
      `Restored default signature (${defaults.assetFilename}) for ${activeCompany.shortLabel}.`,
      'success'
    );
  };

  const bankAccounts = form.bankAccounts || [];

  const openAddBankModal = () => {
    setEditingBankId(null);
    setBankDraft({
      id: `bank_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      accountName: '',
      bankName: '',
      accountHolderName: form.name || '',
      accountNumber: '',
      ifscCode: '',
      branch: '',
      upiId: '',
      isActive: true,
      isDefault: bankAccounts.length === 0,
    });
    setIsBankModalOpen(true);
  };

  const openEditBankModal = (bank: BankAccount) => {
    setEditingBankId(bank.id);
    setBankDraft({ ...bank });
    setIsBankModalOpen(true);
  };

  const handleSaveBankDraft = () => {
    if (!bankDraft.bankName.trim() || !bankDraft.accountNumber.trim() || !bankDraft.ifscCode.trim()) {
      showToast('Please enter Bank Name, Account Number, and IFSC Code.', 'error');
      return;
    }

    const cleaned: BankAccount = {
      ...bankDraft,
      accountName: bankDraft.accountName?.trim() || bankDraft.bankName.trim(),
      bankName: bankDraft.bankName.trim(),
      accountHolderName: bankDraft.accountHolderName?.trim() || form.name,
      accountNumber: bankDraft.accountNumber.trim(),
      ifscCode: bankDraft.ifscCode.trim().toUpperCase(),
      branch: (bankDraft.branch || '').trim(),
      upiId: bankDraft.upiId?.trim() || '',
      isActive: bankDraft.isActive !== false,
    };

    let nextList: BankAccount[];
    if (editingBankId) {
      nextList = bankAccounts.map((b) => (b.id === editingBankId ? cleaned : b));
    } else {
      nextList = [...bankAccounts, cleaned];
    }

    if (cleaned.isDefault || nextList.length === 1) {
      nextList = nextList.map((b) => ({
        ...b,
        isDefault: b.id === cleaned.id,
      }));
    } else if (!nextList.some((b) => b.isDefault)) {
      nextList[0] = { ...nextList[0], isDefault: true };
    }

    const defaultAcc = nextList.find((b) => b.isDefault) || nextList[0];

    setForm((prev) => ({
      ...prev,
      bankAccounts: nextList,
      bankName: defaultAcc?.bankName || prev.bankName,
      accountNumber: defaultAcc?.accountNumber || prev.accountNumber,
      ifscCode: defaultAcc?.ifscCode || prev.ifscCode,
      branch: defaultAcc?.branch || prev.branch,
      upiId: defaultAcc?.upiId || prev.upiId,
    }));

    setIsBankModalOpen(false);
  };

  const handleSetDefaultBank = (id: string) => {
    const nextList = bankAccounts.map((b) => ({
      ...b,
      isDefault: b.id === id,
    }));
    const defaultAcc = nextList.find((b) => b.isDefault) || nextList[0];
    setForm((prev) => ({
      ...prev,
      bankAccounts: nextList,
      bankName: defaultAcc?.bankName || prev.bankName,
      accountNumber: defaultAcc?.accountNumber || prev.accountNumber,
      ifscCode: defaultAcc?.ifscCode || prev.ifscCode,
      branch: defaultAcc?.branch || prev.branch,
      upiId: defaultAcc?.upiId || prev.upiId,
    }));
  };

  const handleDeleteBank = (id: string) => {
    const nextList = bankAccounts.filter((b) => b.id !== id);
    if (nextList.length > 0 && !nextList.some((b) => b.isDefault)) {
      nextList[0] = { ...nextList[0], isDefault: true };
    }
    const defaultAcc = nextList.find((b) => b.isDefault) || nextList[0];
    setForm((prev) => ({
      ...prev,
      bankAccounts: nextList,
      bankName: defaultAcc?.bankName || '',
      accountNumber: defaultAcc?.accountNumber || '',
      ifscCode: defaultAcc?.ifscCode || '',
      branch: defaultAcc?.branch || '',
      upiId: defaultAcc?.upiId || '',
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    setIsSaving(true);
    try {
      const saved = await updateCompanyDetails(form);
      setForm(saved);
      showToast(
        `${activeCompany.shortLabel} settings, bank accounts & terms saved successfully!`,
        'success'
      );
    } catch (err: any) {
      showToast(err?.message || 'Error saving settings to Firestore', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const signatureInfo = resolveCompanySignature(form, activeCompanyId);

  if (isSettingsLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[45vh] gap-3 text-slate-500">
        <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
        <p className="text-xs font-medium">Loading {activeCompany.name} settings...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl pb-10">
      {/* Header & Company Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-bold mb-1.5">
            <span>Configuring: {activeCompany.shortLabel}</span>
          </div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
            Company & GST Settings
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Configure GSTIN, multiple bank accounts, invoice/quotation numbering, and separate Terms & Conditions for{' '}
            <span className="font-semibold text-slate-700">{activeCompany.name}</span>.
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-white p-1.5 rounded-xl border border-slate-200/90 shadow-2xs self-start">
          {availableCompanies.map((comp) => {
            const isSelected = comp.id === activeCompanyId;
            return (
              <button
                key={comp.id}
                type="button"
                onClick={() => switchCompany(comp.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span>{comp.shortLabel}</span>
                {isSelected && <Check className="w-3.5 h-3.5" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Diagnostic Banner */}
      {settingsDiagnostic && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 font-mono">
          <div>
            <span className="font-bold text-slate-800">Active Company:</span>{' '}
            {activeCompanyId.toUpperCase()} |{' '}
            <span className="font-bold text-slate-800">Settings Doc:</span>{' '}
            <code>{settingsDiagnostic.documentPath || `companies/${activeCompanyId}`}</code>
          </div>
          <div>
            <span className="font-bold text-slate-800">Status:</span>{' '}
            <span
              className={`px-2 py-0.5 rounded font-semibold ${
                !settingsDiagnostic.readErrorCode
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              {settingsDiagnostic.readErrorCode || 'Connected'}
            </span>
          </div>
        </div>
      )}

      {settingsError && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-start gap-3 text-rose-800 text-xs">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Settings Load Warning</p>
            <p className="mt-0.5 text-rose-700">{settingsError}</p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6 text-xs">
        {/* Company & GST Details */}
        <div className="bg-white rounded-xl p-6 border border-slate-200/90 shadow-2xs space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <div className="p-2 rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Company Profile & GST Registration
              </h3>
              <p className="text-[11px] text-slate-500">
                Printed in the header of every A4 tax invoice and quotation
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                Business / Trade Name *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3.5 py-2 border border-slate-300 rounded-xl font-bold text-slate-900 focus:border-blue-600 outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Proprietor / Authorized Signatory *
              </label>
              <input
                type="text"
                required
                value={form.proprietor}
                onChange={(e) => setForm({ ...form, proprietor: e.target.value })}
                className="w-full px-3.5 py-2 border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Business Tagline / Description
              </label>
              <input
                type="text"
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                className="w-full px-3.5 py-2 border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Company GSTIN (15-Digit) *
              </label>
              <input
                type="text"
                required
                maxLength={15}
                value={form.gstin}
                onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
                className="w-full px-3.5 py-2 font-mono font-bold border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Company PAN *</label>
              <input
                type="text"
                required
                maxLength={10}
                value={form.pan}
                onChange={(e) => setForm({ ...form, pan: e.target.value.toUpperCase() })}
                className="w-full px-3.5 py-2 font-mono border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                Registered Office Address *
              </label>
              <input
                type="text"
                required
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full px-3.5 py-2 border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">City *</label>
              <input
                type="text"
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full px-3.5 py-2 border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Home State *</label>
              <select
                value={form.state}
                onChange={(e) => handleStateChange(e.target.value)}
                className="w-full px-3.5 py-2 border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none"
              >
                {INDIAN_STATES.map((st) => (
                  <option key={st.code} value={st.name}>
                    {st.name} ({st.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Primary Phone *</label>
              <input
                type="text"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3.5 py-2 border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3.5 py-2 border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
              />
            </div>
          </div>
        </div>

        {/* Authorized Signatory & Signature Section */}
        <div className="bg-white rounded-xl p-6 border border-slate-200/90 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-orange-50 text-orange-600 border border-orange-100">
                <PenTool className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Authorized Signatory & Signature
                </h3>
                <p className="text-[11px] text-slate-500">
                  Configured independently for {activeCompany.shortLabel} — printed on Tax Invoices and Quotations
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {signatureInfo.hasSignature && !signatureInfo.isDefault && (
                <button
                  type="button"
                  onClick={handleRestoreDefaultSignature}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                  title={`Restore default ${signatureInfo.assetFilename}`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restore Default</span>
                </button>
              )}
              {signatureInfo.hasSignature && (
                <button
                  type="button"
                  onClick={handleRemoveSignature}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove Signature</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-2xs transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{signatureInfo.hasSignature ? 'Replace Signature' : 'Upload Signature'}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/jpg,image/webp"
                className="hidden"
                onChange={handleSignatureFileUpload}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-1">
            <div>
              <label className="block font-semibold text-slate-700 text-xs mb-1">
                Authorized Signatory Name *
              </label>
              <input
                type="text"
                required
                value={form.proprietor || signatureInfo.signatoryName}
                onChange={(e) =>
                  setForm({
                    ...form,
                    proprietor: e.target.value,
                    authorizedSignatoryName: e.target.value,
                  })
                }
                placeholder={DEFAULT_SIGNATURES[signatureInfo.companyId].signatoryName}
                className="w-full px-3.5 py-2 border border-slate-300 rounded-xl focus:border-blue-600 outline-none text-sm font-semibold text-slate-900"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                This name is printed directly below the signature on all {activeCompany.shortLabel} invoices and quotations.
                (Default: <strong className="text-slate-700">{DEFAULT_SIGNATURES[signatureInfo.companyId].signatoryName}</strong>)
              </p>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 text-xs mb-1">
                Active Signature Preview
              </label>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between min-h-[72px]">
                {signatureInfo.hasSignature && signatureInfo.signatureUrl ? (
                  <div className="flex items-center gap-3">
                    <div className="h-14 w-32 bg-white border border-slate-300/80 rounded-lg p-1 flex items-center justify-center overflow-hidden shadow-2xs">
                      <img
                        src={signatureInfo.signatureUrl}
                        alt={`Signature - ${signatureInfo.signatoryName}`}
                        className="max-h-12 max-w-[120px] w-auto h-auto object-contain mix-blend-multiply"
                      />
                    </div>
                    <div>
                      <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-200">
                        {signatureInfo.isDefault ? 'Default Signature' : 'Custom Signature'}
                      </span>
                      <p className="text-[11px] font-mono text-slate-500 mt-1">
                        {signatureInfo.isDefault ? signatureInfo.assetFilename : 'Custom uploaded image'}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2.5 text-slate-500 text-xs py-1">
                    <div className="p-2 rounded-lg bg-slate-200/60 text-slate-400">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-700">No Signature Configured</p>
                      <p className="text-[11px] text-slate-400">
                        Invoices will display a blank line for manual physical signature.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Multiple Bank Accounts Section */}
        <div className="bg-white rounded-xl p-6 border border-slate-200/90 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
                <Landmark className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Bank Accounts & Remittance Details
                </h3>
                <p className="text-[11px] text-slate-500">
                  Add multiple bank accounts for {activeCompany.shortLabel} and choose which account is printed on each invoice
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={openAddBankModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-2xs transition-colors cursor-pointer self-start"
            >
              <Plus className="w-4 h-4" />
              <span>Add Bank Account</span>
            </button>
          </div>

          {bankAccounts.length === 0 ? (
            <div className="p-6 text-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 space-y-2">
              <p className="text-xs font-semibold text-slate-700">
                No bank accounts configured for {activeCompany.shortLabel} yet.
              </p>
              <p className="text-[11px] text-slate-500">
                Click &ldquo;Add Bank Account&rdquo; above to add one or more bank accounts for your invoices.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {bankAccounts.map((acc) => (
                <div
                  key={acc.id}
                  className={`p-4 rounded-xl border transition-all flex flex-col justify-between gap-3 ${
                    acc.isDefault
                      ? 'border-blue-300 bg-blue-50/40'
                      : 'border-slate-200 bg-slate-50/40'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-slate-900">
                        {acc.accountName || acc.bankName}
                      </span>
                      {acc.isDefault && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
                          <Star className="w-3 h-3 fill-blue-600 text-blue-600" />
                          Default
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-slate-700">{acc.bankName}</p>
                    <div className="text-[11px] text-slate-600 space-y-0.5 font-mono pt-1">
                      <div>
                        <span className="text-slate-400 font-sans">A/c Holder:</span>{' '}
                        {acc.accountHolderName || form.name}
                      </div>
                      <div>
                        <span className="text-slate-400 font-sans">A/c No:</span>{' '}
                        <span className="font-bold text-slate-900">{acc.accountNumber}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 font-sans">IFSC:</span>{' '}
                        <span className="font-bold text-slate-900">{acc.ifscCode}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 font-sans">Branch:</span>{' '}
                        <span className="font-sans">{acc.branch || '—'}</span>
                      </div>
                      {acc.upiId && (
                        <div>
                          <span className="text-slate-400 font-sans">UPI ID:</span> {acc.upiId}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-200/70">
                    {!acc.isDefault ? (
                      <button
                        type="button"
                        onClick={() => handleSetDefaultBank(acc.id)}
                        className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
                      >
                        Set as Default
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-400">
                        Auto-selected on new invoices
                      </span>
                    )}

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditBankModal(acc)}
                        className="p-1.5 rounded-lg text-slate-600 hover:bg-white border border-transparent hover:border-slate-200 cursor-pointer"
                        title="Edit Bank Account"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBank(acc.id)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Delete Bank Account"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Invoice & Quotation Defaults & Separate Terms */}
        <div className="bg-white rounded-xl p-6 border border-slate-200/90 shadow-2xs space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Document Numbering & Separate Terms & Conditions
              </h3>
              <p className="text-[11px] text-slate-500">
                Prefix, numbering, default SAC/GST, and independent Terms & Conditions for Invoices vs Quotations
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Invoice Prefix</label>
              <input
                type="text"
                value={form.invoicePrefix}
                onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value })}
                className="w-full px-3.5 py-2 font-mono border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Default Credit Due Days</label>
              <input
                type="number"
                min="0"
                value={form.defaultDueDays ?? 15}
                onChange={(e) =>
                  setForm({ ...form, defaultDueDays: parseInt(e.target.value, 10) || 15 })
                }
                className="w-full px-3.5 py-2 font-mono border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Quotation Prefix</label>
              <input
                type="text"
                value={form.quotationPrefix || 'SJEM'}
                onChange={(e) => setForm({ ...form, quotationPrefix: e.target.value })}
                className="w-full px-3.5 py-2 font-mono border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Default Place of Supply
              </label>
              <input
                type="text"
                value={form.defaultPlaceOfSupply || form.state || 'Karnataka'}
                onChange={(e) =>
                  setForm({ ...form, defaultPlaceOfSupply: e.target.value })
                }
                className="w-full px-3.5 py-2 border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Default HSN / SAC Code
              </label>
              <input
                type="text"
                value={form.defaultHsnSac || '9973'}
                onChange={(e) => setForm({ ...form, defaultHsnSac: e.target.value })}
                className="w-full px-3.5 py-2 font-mono border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Default GST Rate (%)
              </label>
              <input
                type="number"
                min="0"
                max="28"
                value={form.defaultGstRate ?? 18}
                onChange={(e) =>
                  setForm({ ...form, defaultGstRate: parseFloat(e.target.value) || 0 })
                }
                className="w-full px-3.5 py-2 font-mono border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block font-semibold text-slate-700 mb-1">
                Invoice Terms & Conditions (Printed on Tax Invoices)
              </label>
              <textarea
                rows={4}
                value={form.invoiceTerms ?? form.termsAndConditions ?? ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    invoiceTerms: e.target.value,
                    termsAndConditions: e.target.value,
                  })
                }
                className="w-full px-3.5 py-2 border border-slate-300 rounded-xl focus:border-blue-600 outline-none leading-relaxed"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block font-semibold text-slate-700 mb-1">
                Quotation Terms & Conditions (Printed on Quotations)
              </label>
              <textarea
                rows={4}
                value={form.quotationTerms ?? form.termsAndConditions ?? ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    quotationTerms: e.target.value,
                  })
                }
                className="w-full px-3.5 py-2 border border-slate-300 rounded-xl focus:border-blue-600 outline-none leading-relaxed"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            {isSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>{isSaving ? 'Saving Settings...' : `Save ${activeCompany.shortLabel} Settings`}</span>
          </button>
        </div>
      </form>

      {/* Add / Edit Bank Account Modal */}
      {isBankModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900">
                {editingBankId ? 'Edit Bank Account' : 'Add Bank Account'}
              </h3>
              <button
                type="button"
                onClick={() => setIsBankModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Account Label (e.g. HDFC Current / SBI OD)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Primary Current Account"
                  value={bankDraft.accountName || ''}
                  onChange={(e) => setBankDraft({ ...bankDraft, accountName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Bank Name *</label>
                <input
                  type="text"
                  placeholder="e.g. State Bank of India"
                  value={bankDraft.bankName}
                  onChange={(e) => setBankDraft({ ...bankDraft, bankName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Account Holder Name *
                </label>
                <input
                  type="text"
                  placeholder={form.name}
                  value={bankDraft.accountHolderName || ''}
                  onChange={(e) => setBankDraft({ ...bankDraft, accountHolderName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Account Number *
                  </label>
                  <input
                    type="text"
                    value={bankDraft.accountNumber}
                    onChange={(e) => setBankDraft({ ...bankDraft, accountNumber: e.target.value })}
                    className="w-full px-3 py-2 font-mono border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">IFSC Code *</label>
                  <input
                    type="text"
                    value={bankDraft.ifscCode}
                    onChange={(e) =>
                      setBankDraft({ ...bankDraft, ifscCode: e.target.value.toUpperCase() })
                    }
                    className="w-full px-3 py-2 font-mono border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Branch Name</label>
                  <input
                    type="text"
                    value={bankDraft.branch || ''}
                    onChange={(e) => setBankDraft({ ...bankDraft, branch: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    UPI ID (Optional)
                  </label>
                  <input
                    type="text"
                    value={bankDraft.upiId || ''}
                    onChange={(e) => setBankDraft({ ...bankDraft, upiId: e.target.value })}
                    className="w-full px-3 py-2 font-mono border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={bankDraft.isDefault}
                  onChange={(e) => setBankDraft({ ...bankDraft, isDefault: e.target.checked })}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="font-semibold text-slate-700">
                  Set as default bank account for new invoices
                </span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsBankModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveBankDraft}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold cursor-pointer"
              >
                {editingBankId ? 'Update Account' : 'Add Account'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
