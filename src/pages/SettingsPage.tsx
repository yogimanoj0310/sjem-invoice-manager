import React, { useState, useEffect, useRef } from 'react';
import { useBilling } from '../contexts/BillingContext';
import { useToast } from '../contexts/ToastContext';
import { CompanyDetails, BankAccount } from '../types';
import {
  Building,
  Landmark,
  Save,
  FileText,
  Settings2,
  Loader2,
  Plus,
  Edit2,
  CheckCircle2,
  Star,
  Power,
  X,
  AlertCircle,
} from 'lucide-react';
import {
  getCompanyBankAccounts,
  maskAccountNumber,
  validateBankAccountInput,
} from '../utils/bankAccounts';

/**
 * Builds a form-safe copy of companyDetails where every field has a concrete value.
 * Converts undefined optional fields to empty strings or 0 so that:
 * 1. Input fields always have a controlled value (no undefined → uncontrolled)
 * 2. The form object sent to Firestore never contains undefined
 */
function toFormState(details: CompanyDetails): CompanyDetails {
  const bankAccounts = Array.isArray(details.bankAccounts) && details.bankAccounts.length > 0
    ? details.bankAccounts
    : getCompanyBankAccounts(details);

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
    bankAccounts,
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
    termsAndConditions: details.invoiceTerms ?? details.termsAndConditions ?? '',
    invoiceTerms: details.invoiceTerms ?? details.termsAndConditions ?? '',
    quotationTerms: details.quotationTerms ?? '',
    defaultNotes: details.defaultNotes ?? '',
    invoiceFooter: details.invoiceFooter ?? '',
  };
}

interface BankAccountFormData {
  id?: string;
  accountName: string;
  bankName: string;
  accountHolderName: string;
  accountNumber: string;
  confirmAccountNumber: string;
  ifscCode: string;
  branch: string;
  upiId: string;
  isActive: boolean;
  isDefault: boolean;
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

  // Bank account add/edit modal state
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [editingAccountId, setEditingAccountId] = useState<string | null>(null);
  const [isSavingAccount, setIsSavingAccount] = useState(false);
  const [accountForm, setAccountForm] = useState<BankAccountFormData>({
    accountName: '',
    bankName: '',
    accountHolderName: '',
    accountNumber: '',
    confirmAccountNumber: '',
    ifscCode: '',
    branch: '',
    upiId: '',
    isActive: true,
    isDefault: false,
  });
  const [accountFormError, setAccountFormError] = useState<string | null>(null);

  // Visible diagnostic state — shows save result on-screen without needing DevTools
  const [diagnostic, setDiagnostic] = useState<{
    status: 'idle' | 'saving' | 'success' | 'error';
    message: string;
    timestamp: string;
  }>({ status: 'idle', message: '', timestamp: '' });

  // Synchronize form state from Firestore-backed companyDetails
  // Skip if user is actively editing (isDirty) or saving, unless company switched
  const prevCompanyIdRef = useRef(activeCompanyId);
  useEffect(() => {
    if (prevCompanyIdRef.current !== activeCompanyId) {
      prevCompanyIdRef.current = activeCompanyId;
      setIsDirty(false);
      setForm(toFormState(companyDetails));
      return;
    }
    if (isSaving || isDirty) {
      return;
    }
    const newFormState = toFormState(companyDetails);
    setForm(newFormState);
  }, [companyDetails, isSettingsLoading, activeCompanyId]);

  const handleChange = (field: string, value: string | number | BankAccount[]) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (!isDirty) setIsDirty(true);
  };

  // Helper to open Add Bank Account modal
  const handleOpenAddAccount = () => {
    const activeExisting = (form.bankAccounts || []).filter((a) => a.isActive !== false);
    setEditingAccountId(null);
    setAccountForm({
      accountName: '',
      bankName: '',
      accountHolderName: form.proprietor || form.name || '',
      accountNumber: '',
      confirmAccountNumber: '',
      ifscCode: '',
      branch: '',
      upiId: '',
      isActive: true,
      isDefault: activeExisting.length === 0,
    });
    setAccountFormError(null);
    setIsSavingAccount(false);
    setIsAccountModalOpen(true);
  };

  // Helper to open Edit Bank Account modal
  const handleOpenEditAccount = (acc: BankAccount) => {
    setEditingAccountId(acc.id);
    setAccountForm({
      id: acc.id,
      accountName: acc.accountName || '',
      bankName: acc.bankName || '',
      accountHolderName: acc.accountHolderName || '',
      accountNumber: acc.accountNumber || '',
      confirmAccountNumber: acc.accountNumber || '',
      ifscCode: acc.ifscCode || '',
      branch: acc.branch || '',
      upiId: acc.upiId || '',
      isActive: acc.isActive !== false,
      isDefault: Boolean(acc.isDefault),
    });
    setAccountFormError(null);
    setIsSavingAccount(false);
    setIsAccountModalOpen(true);
  };

  // Helper to save Bank Account from modal directly to Firestore
  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingAccount) return;
    setAccountFormError(null);

    const existingAccounts = form.bankAccounts || [];
    const isEditing = Boolean(editingAccountId);

    if (!accountForm.accountName.trim()) {
      setAccountFormError('Please enter an account nickname or display name.');
      return;
    }

    if (!isEditing && accountForm.accountNumber !== accountForm.confirmAccountNumber) {
      setAccountFormError('Account numbers do not match. Please re-enter carefully.');
      return;
    }

    const candidateAccount: Partial<BankAccount> = {
      id: editingAccountId || `bacc-${Date.now()}`,
      accountName: accountForm.accountName.trim(),
      bankName: accountForm.bankName.trim(),
      accountHolderName: accountForm.accountHolderName.trim() || '',
      accountNumber: accountForm.accountNumber.trim(),
      ifscCode: accountForm.ifscCode.trim().toUpperCase(),
      branch: accountForm.branch.trim() || '',
      upiId: accountForm.upiId.trim() || '',
      isActive: accountForm.isActive,
      isDefault: accountForm.isDefault,
    };

    const validation = validateBankAccountInput(candidateAccount, existingAccounts, editingAccountId || undefined);
    if (!validation.isValid) {
      setAccountFormError(validation.error || 'Invalid account details');
      return;
    }

    setIsSavingAccount(true);

    let updatedAccounts: BankAccount[] = [];
    if (isEditing) {
      updatedAccounts = existingAccounts.map((acc) => {
        if (acc.id === editingAccountId) {
          return {
            ...acc,
            accountName: candidateAccount.accountName!,
            bankName: candidateAccount.bankName!,
            accountHolderName: candidateAccount.accountHolderName,
            accountNumber: candidateAccount.accountNumber!,
            ifscCode: candidateAccount.ifscCode!,
            branch: candidateAccount.branch,
            upiId: candidateAccount.upiId,
            isActive: candidateAccount.isActive !== false,
            isDefault: Boolean(candidateAccount.isDefault),
            id: acc.id,
            updatedAt: new Date().toISOString(),
          };
        }
        if (candidateAccount.isDefault) {
          return { ...acc, isDefault: false };
        }
        return acc;
      });
    } else {
      const newAcc: BankAccount = {
        id: candidateAccount.id!,
        accountName: candidateAccount.accountName!,
        bankName: candidateAccount.bankName!,
        accountHolderName: candidateAccount.accountHolderName,
        accountNumber: candidateAccount.accountNumber!,
        ifscCode: candidateAccount.ifscCode!,
        branch: candidateAccount.branch,
        upiId: candidateAccount.upiId,
        isActive: candidateAccount.isActive !== false,
        isDefault: Boolean(candidateAccount.isDefault),
        createdAt: new Date().toISOString(),
      };

      if (newAcc.isDefault) {
        updatedAccounts = existingAccounts.map((acc) => ({ ...acc, isDefault: false })).concat(newAcc);
      } else {
        updatedAccounts = [...existingAccounts, newAcc];
      }
    }

    // Ensure at least one active account is default if any active account exists
    const hasActiveDefault = updatedAccounts.some((a) => a.isActive !== false && a.isDefault);
    if (!hasActiveDefault) {
      const firstActiveIdx = updatedAccounts.findIndex((a) => a.isActive !== false);
      if (firstActiveIdx >= 0) {
        updatedAccounts = updatedAccounts.map((a, idx) => ({
          ...a,
          isDefault: idx === firstActiveIdx,
        }));
      }
    }

    // Sync legacy bank fields from the designated default active account
    const primaryActive = updatedAccounts.find((a) => a.isActive !== false && a.isDefault)
      || updatedAccounts.find((a) => a.isActive !== false);

    const formToSave: CompanyDetails = {
      ...form,
      bankAccounts: updatedAccounts,
      bankName: primaryActive?.bankName || form.bankName,
      accountNumber: primaryActive?.accountNumber || form.accountNumber,
      ifscCode: primaryActive?.ifscCode || form.ifscCode,
      branch: primaryActive?.branch || form.branch,
      upiId: primaryActive?.upiId ?? form.upiId,
    };

    try {
      const verified = await updateCompanyDetails(formToSave);
      setForm(toFormState(verified));
      setIsDirty(false);
      setIsAccountModalOpen(false);
      setEditingAccountId(null);
      showToast(isEditing ? 'Bank account updated successfully!' : 'Bank account added successfully!', 'success');
    } catch (err: any) {
      const errMsg = err?.message || err?.code || String(err);
      console.error('Failed to save bank account to Firestore:', err);
      setAccountFormError(`Save failed: ${errMsg}`);
      showToast('Failed to save bank account: ' + errMsg, 'error');
    } finally {
      setIsSavingAccount(false);
    }
  };

  // Helper to toggle active state directly in Firestore
  const handleToggleActive = async (accId: string) => {
    setIsSaving(true);
    const existingAccounts = form.bankAccounts || [];
    let updated = existingAccounts.map((acc) => {
      if (acc.id === accId) {
        const nextActive = !acc.isActive;
        return {
          ...acc,
          isActive: nextActive,
          isDefault: nextActive ? acc.isDefault : false,
        };
      }
      return acc;
    });

    const hasActiveDefault = updated.some((a) => a.isActive !== false && a.isDefault);
    if (!hasActiveDefault) {
      const firstActiveIdx = updated.findIndex((a) => a.isActive !== false);
      if (firstActiveIdx >= 0) {
        updated = updated.map((a, idx) => ({
          ...a,
          isDefault: idx === firstActiveIdx,
        }));
      }
    }

    const primaryActive = updated.find((a) => a.isActive !== false && a.isDefault)
      || updated.find((a) => a.isActive !== false);

    const formToSave: CompanyDetails = {
      ...form,
      bankAccounts: updated,
      bankName: primaryActive?.bankName || form.bankName,
      accountNumber: primaryActive?.accountNumber || form.accountNumber,
      ifscCode: primaryActive?.ifscCode || form.ifscCode,
      branch: primaryActive?.branch || form.branch,
      upiId: primaryActive?.upiId ?? form.upiId,
    };

    try {
      const verified = await updateCompanyDetails(formToSave);
      setForm(toFormState(verified));
      setIsDirty(false);
      showToast('Bank account status updated', 'success');
    } catch (err: any) {
      showToast('Failed to update bank account: ' + (err?.message || String(err)), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Helper to designate an account as default directly in Firestore
  const handleSetDefault = async (accId: string) => {
    setIsSaving(true);
    const existingAccounts = form.bankAccounts || [];
    const updated = existingAccounts.map((acc) => ({
      ...acc,
      isDefault: acc.id === accId,
      isActive: acc.id === accId ? true : acc.isActive,
    }));

    const primaryActive = updated.find((a) => a.id === accId);

    const formToSave: CompanyDetails = {
      ...form,
      bankAccounts: updated,
      bankName: primaryActive?.bankName || form.bankName,
      accountNumber: primaryActive?.accountNumber || form.accountNumber,
      ifscCode: primaryActive?.ifscCode || form.ifscCode,
      branch: primaryActive?.branch || form.branch,
      upiId: primaryActive?.upiId ?? form.upiId,
    };

    try {
      const verified = await updateCompanyDetails(formToSave);
      setForm(toFormState(verified));
      setIsDirty(false);
      showToast('Default bank account updated', 'info');
    } catch (err: any) {
      showToast('Failed to update default bank account: ' + (err?.message || String(err)), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    const now = new Date().toLocaleTimeString();
    setDiagnostic({ status: 'saving', message: 'Writing to Firestore + verifying with getDoc...', timestamp: now });

    // Sync active default account & invoice terms to legacy fields
    const accounts = form.bankAccounts || [];
    const defAcc = accounts.find((a) => a.isDefault && a.isActive !== false)
      || accounts.find((a) => a.isActive !== false);

    const formToSave: CompanyDetails = {
      ...form,
      bankName: defAcc?.bankName || form.bankName,
      accountNumber: defAcc?.accountNumber || form.accountNumber,
      ifscCode: defAcc?.ifscCode || form.ifscCode,
      branch: defAcc?.branch || form.branch,
      upiId: defAcc?.upiId || form.upiId,
      termsAndConditions: form.invoiceTerms || form.termsAndConditions,
      invoiceTerms: form.invoiceTerms || form.termsAndConditions,
    };

    try {
      const verified = await updateCompanyDetails(formToSave);
      setForm(toFormState(verified));
      setIsDirty(false);
      setDiagnostic({
        status: 'success',
        message: `Verified from Firestore: name="${verified.name}", prefix="${verified.invoicePrefix}", accounts=${(verified.bankAccounts || []).length}`,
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
        <p className="text-xs mt-2">Check: Firestore security rules are deployed, network is connected, and Firebase project is correctly configured.</p>
      </div>
    );
  }

  const isSetupComplete = isCompanySetupComplete(companyDetails);

  return (
    <>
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
                onClick={() => {
                  setIsDirty(false);
                  switchCompany(c.id);
                }}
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
                Please enter the official GSTIN, PAN, registered office address, and bank account information below and click Save Changes.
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
            disabled={isSaving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{isSaving ? 'Saving Changes...' : 'Save Changes'}</span>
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

        {/* FEATURE 1 — Multiple Bank Accounts Card */}
        <div className="bg-white p-6 rounded-2xl border border-neutral-200/80 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-neutral-100">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 bg-blue-50 rounded-lg flex items-center justify-center text-blue-700">
                <Landmark className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-neutral-900">
                  Company Bank Accounts ({activeCompany.shortName})
                </h3>
                <p className="text-[11px] text-neutral-500">
                  Manage accounts for RTGS / NEFT / IMPS payments. Active accounts appear in invoice creation.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleOpenAddAccount}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs rounded-xl border border-blue-200 transition-colors cursor-pointer self-start sm:self-auto"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Bank Account</span>
            </button>
          </div>

          {/* Bank Accounts List */}
          {(!form.bankAccounts || form.bankAccounts.length === 0) ? (
            <div className="p-6 text-center border-2 border-dashed border-neutral-200 rounded-xl">
              <Landmark className="w-8 h-8 text-neutral-300 mx-auto mb-2" />
              <p className="text-xs font-bold text-neutral-700">No bank accounts configured for {activeCompany.shortName}</p>
              <p className="text-[11px] text-neutral-500 mt-0.5 mb-3">Add at least one bank account to print payment details on tax invoices.</p>
              <button
                type="button"
                onClick={handleOpenAddAccount}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Bank Account
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {form.bankAccounts.map((acc) => (
                <div
                  key={acc.id}
                  className={`p-4 rounded-xl border transition-all ${
                    acc.isActive === false
                      ? 'bg-neutral-50/70 border-neutral-200 opacity-70'
                      : acc.isDefault
                      ? 'bg-amber-50/30 border-amber-300 shadow-xs'
                      : 'bg-white border-neutral-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2.5">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-xs text-neutral-900">
                          {acc.accountName || acc.bankName}
                        </span>
                        {acc.isDefault && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-extrabold bg-amber-100 text-amber-800 border border-amber-300">
                            <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-500" /> Default
                          </span>
                        )}
                        {acc.isActive === false ? (
                          <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-neutral-200 text-neutral-600">
                            Inactive
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-emerald-100 text-emerald-800">
                            Active
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-neutral-500 font-medium">
                        {acc.bankName}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        title="Edit Account"
                        onClick={() => handleOpenEditAccount(acc)}
                        className="p-1 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-lg cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title={acc.isActive === false ? 'Activate Account' : 'Deactivate Account'}
                        onClick={() => handleToggleActive(acc.id)}
                        className={`p-1 rounded-lg cursor-pointer ${
                          acc.isActive === false
                            ? 'text-emerald-600 hover:bg-emerald-50'
                            : 'text-neutral-400 hover:text-amber-700 hover:bg-amber-50'
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1 text-[11px] text-neutral-600 font-sans border-t border-neutral-100 pt-2">
                    <div className="flex justify-between">
                      <span className="text-neutral-400">Account No:</span>
                      <span className="font-mono font-bold text-neutral-800">
                        {maskAccountNumber(acc.accountNumber)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-neutral-400">IFSC Code:</span>
                      <span className="font-mono font-semibold text-neutral-700">{acc.ifscCode}</span>
                    </div>
                    {acc.branch && (
                      <div className="flex justify-between">
                        <span className="text-neutral-400">Branch:</span>
                        <span className="text-neutral-700 truncate max-w-[180px]">{acc.branch}</span>
                      </div>
                    )}
                    {acc.accountHolderName && (
                      <div className="flex justify-between">
                        <span className="text-neutral-400">Holder:</span>
                        <span className="text-neutral-700 truncate max-w-[180px]">{acc.accountHolderName}</span>
                      </div>
                    )}
                    {acc.upiId && (
                      <div className="flex justify-between">
                        <span className="text-neutral-400">UPI ID:</span>
                        <span className="font-mono text-neutral-700">{acc.upiId}</span>
                      </div>
                    )}
                  </div>

                  {acc.isActive !== false && !acc.isDefault && (
                    <div className="mt-3 pt-2 border-t border-neutral-100 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleSetDefault(acc.id)}
                        className="text-[10px] font-bold text-amber-700 hover:text-amber-800 hover:underline cursor-pointer inline-flex items-center gap-1"
                      >
                        <Star className="w-3 h-3" /> Set as Default for {activeCompany.shortName}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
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

        {/* FEATURE 2 — Separate Terms & Conditions Card */}
        <div className="bg-white p-6 rounded-2xl border border-neutral-200/80 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-neutral-100">
            <div className="w-8 h-8 bg-amber-50 rounded-lg flex items-center justify-center text-amber-700">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-neutral-900">
                Terms & Conditions ({activeCompany.shortName})
              </h3>
              <p className="text-[11px] text-neutral-500">
                Separate legal terms for official Tax Invoices vs Quotations & Estimates.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
            {/* Invoice Terms */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="font-bold text-neutral-800">
                  Invoice Terms & Conditions
                </label>
                <span className="text-[10px] text-neutral-400">Pre-populated on Tax Invoices</span>
              </div>
              <textarea
                rows={6}
                value={form.invoiceTerms ?? ''}
                onChange={(e) => {
                  handleChange('invoiceTerms', e.target.value);
                  handleChange('termsAndConditions', e.target.value);
                }}
                placeholder="e.g. 1. Payment due upon receipt. 2. Subject to Bengaluru jurisdiction."
                className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none font-mono text-[11px] leading-relaxed"
              />
              <p className="text-[10px] text-neutral-400">
                Preserved across line breaks on printed tax invoices.
              </p>
            </div>

            {/* Quotation Terms */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="font-bold text-neutral-800">
                  Quotation Terms & Conditions
                </label>
                <span className="text-[10px] text-neutral-400">Pre-populated on Quotations</span>
              </div>
              <textarea
                rows={6}
                value={form.quotationTerms ?? ''}
                onChange={(e) => handleChange('quotationTerms', e.target.value)}
                placeholder="e.g. 1. Rates valid for 30 days. 2. Fuel & operator accommodation as per contract."
                className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none font-mono text-[11px] leading-relaxed"
              />
              <p className="text-[10px] text-neutral-400">
                Preserved across line breaks on printed quotations and proposals.
              </p>
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{isSaving ? 'Saving Changes...' : 'Save Changes'}</span>
          </button>
        </div>
      </form>

      {/* Bank Account Modal (Add or Edit) — Rendered OUTSIDE outer form to prevent nested form interference */}
      {isAccountModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-neutral-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <div className="flex items-center gap-2">
                <Landmark className="w-5 h-5 text-amber-600" />
                <h3 className="font-bold text-sm text-neutral-900">
                  {editingAccountId ? 'Edit Bank Account' : `Add Bank Account (${activeCompany.shortName})`}
                </h3>
              </div>
              <button
                type="button"
                disabled={isSavingAccount}
                onClick={() => setIsAccountModalOpen(false)}
                className="text-neutral-400 hover:text-neutral-700 p-1 rounded-lg cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {accountFormError && (
              <div className="p-2.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{accountFormError}</span>
              </div>
            )}

            <form onSubmit={handleSaveAccount} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  Account Display Name / Nickname *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. SBI Current Account, HDFC Main"
                  value={accountForm.accountName}
                  onChange={(e) => setAccountForm((p) => ({ ...p, accountName: e.target.value }))}
                  className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Bank Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. State Bank of India"
                    value={accountForm.bankName}
                    onChange={(e) => setAccountForm((p) => ({ ...p, bankName: e.target.value }))}
                    className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Branch Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Indiranagar, Bengaluru"
                    value={accountForm.branch}
                    onChange={(e) => setAccountForm((p) => ({ ...p, branch: e.target.value }))}
                    className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Account Holder Name</label>
                <input
                  type="text"
                  placeholder={form.name || 'Firm legal name'}
                  value={accountForm.accountHolderName}
                  onChange={(e) => setAccountForm((p) => ({ ...p, accountHolderName: e.target.value }))}
                  className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Account Number *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 34567890123"
                  value={accountForm.accountNumber}
                  onChange={(e) => setAccountForm((p) => ({ ...p, accountNumber: e.target.value.replace(/\s+/g, '') }))}
                  className="w-full px-3 py-2 border border-neutral-300 rounded-xl font-mono font-bold focus:ring-1 focus:ring-amber-500 outline-none"
                />
              </div>

              {!editingAccountId && (
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Confirm Account Number *</label>
                  <input
                    type="text"
                    required
                    placeholder="Re-enter account number"
                    value={accountForm.confirmAccountNumber}
                    onChange={(e) => setAccountForm((p) => ({ ...p, confirmAccountNumber: e.target.value.replace(/\s+/g, '') }))}
                    className="w-full px-3 py-2 border border-neutral-300 rounded-xl font-mono font-bold focus:ring-1 focus:ring-amber-500 outline-none"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">IFSC Code *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. SBIN0004567"
                    value={accountForm.ifscCode}
                    onChange={(e) => setAccountForm((p) => ({ ...p, ifscCode: e.target.value.toUpperCase().replace(/\s+/g, '') }))}
                    className="w-full px-3 py-2 border border-neutral-300 rounded-xl font-mono uppercase focus:ring-1 focus:ring-amber-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">UPI ID (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. firm@bank"
                    value={accountForm.upiId}
                    onChange={(e) => setAccountForm((p) => ({ ...p, upiId: e.target.value.trim() }))}
                    className="w-full px-3 py-2 border border-neutral-300 rounded-xl font-mono focus:ring-1 focus:ring-amber-500 outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-neutral-100 space-y-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={accountForm.isDefault}
                    onChange={(e) => setAccountForm((p) => ({ ...p, isDefault: e.target.checked }))}
                    className="rounded text-amber-600 focus:ring-amber-500"
                  />
                  <span className="font-medium text-neutral-800">Set as default account for {activeCompany.shortName}</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={accountForm.isActive}
                    onChange={(e) => setAccountForm((p) => ({ ...p, isActive: e.target.checked }))}
                    className="rounded text-amber-600 focus:ring-amber-500"
                  />
                  <span className="font-medium text-neutral-800">Account is active (selectable on invoices)</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-neutral-100">
                <button
                  type="button"
                  disabled={isSavingAccount}
                  onClick={() => setIsAccountModalOpen(false)}
                  className="px-4 py-2 border border-neutral-200 text-neutral-600 rounded-xl hover:bg-neutral-50 font-bold cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingAccount}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white font-bold rounded-xl shadow-xs cursor-pointer"
                >
                  {isSavingAccount && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{isSavingAccount ? 'Saving...' : editingAccountId ? 'Update Account' : 'Add Account'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
