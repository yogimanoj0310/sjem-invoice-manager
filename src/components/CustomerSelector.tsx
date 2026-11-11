import React, { useState, useMemo } from 'react';
import { Customer } from '../types';
import { INDIAN_STATES } from '../constants/states';
import { validateGSTIN } from '../utils/gst';
import { useToast } from '../contexts/ToastContext';
import { Users, Plus, CheckCircle2, AlertCircle, Building2, MapPin, Phone, Loader2 } from 'lucide-react';

interface CustomerSelectorProps {
  customers: Customer[];
  selectedCustomerId: string;
  onSelectCustomer: (customer: Customer) => void;
  onAddNewCustomer: (customerData: Omit<Customer, 'id'>) => Promise<string>;
  activeCompanyId?: string;
}

export const CustomerSelector: React.FC<CustomerSelectorProps> = ({
  customers,
  selectedCustomerId,
  onSelectCustomer,
  onAddNewCustomer,
  activeCompanyId,
}) => {
  const { showToast } = useToast();
  const [isAdding, setIsAdding] = useState(false);
  const [isSavingCustomer, setIsSavingCustomer] = useState(false);
  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [gstin, setGstin] = useState('');
  const [pan, setPan] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Guntur');
  const [state, setState] = useState('Andhra Pradesh');
  const [stateCode, setStateCode] = useState('37');
  const [pincode, setPincode] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');

  const selectedCustomer = useMemo(() => {
    return customers.find((c) => c.id === selectedCustomerId);
  }, [customers, selectedCustomerId]);

  const allDisplayCustomers = useMemo(() => {
    if (selectedCustomer && !customers.some((c) => c.id === selectedCustomer.id)) {
      return [selectedCustomer, ...customers];
    }
    return customers;
  }, [customers, selectedCustomer]);

  const handleStateChange = (newStateName: string) => {
    const found = INDIAN_STATES.find((s) => s.name === newStateName);
    setState(newStateName);
    if (found) setStateCode(found.code);
  };

  const isGstinValid = !gstin || validateGSTIN(gstin);

  const resetForm = () => {
    setName('');
    setCompanyName('');
    setGstin('');
    setPan('');
    setAddress('');
    setCity('Guntur');
    setState('Andhra Pradesh');
    setStateCode('37');
    setPincode('');
    setPhone('');
    setEmail('');
  };

  const handleSaveCustomer = async (e?: React.FormEvent) => {
    if (e) {
      e.preventDefault();
    }
    if (isSavingCustomer) return;

    const trimmedCompanyName = companyName.trim();
    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    const trimmedAddress = address.trim();
    const trimmedCity = city.trim();
    const trimmedGstin = gstin.trim().toUpperCase();
    const trimmedPan = pan.trim().toUpperCase();
    const trimmedEmail = email.trim();
    const trimmedPincode = pincode.trim();

    // Required Field Validations with Clear Feedback
    if (!trimmedCompanyName && !trimmedName) {
      showToast('Please enter a Company / Firm Name or Contact Person Name.', 'error');
      return;
    }

    if (!trimmedPhone) {
      showToast('Please enter a contact phone number.', 'error');
      return;
    }

    if (!trimmedAddress) {
      showToast('Please enter billing address / site location.', 'error');
      return;
    }

    if (!trimmedCity) {
      showToast('Please enter the city.', 'error');
      return;
    }

    if (trimmedGstin && !validateGSTIN(trimmedGstin)) {
      showToast('Invalid GSTIN format. Must be a valid 15-character GSTIN (e.g. 37AAACN1234A1Z5) or left blank.', 'error');
      return;
    }

    if (trimmedPan && !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(trimmedPan)) {
      showToast('Invalid PAN format. Must be a valid 10-character PAN (e.g. AAACN1234A) or left blank.', 'error');
      return;
    }

    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      showToast('Invalid email address format.', 'error');
      return;
    }

    setIsSavingCustomer(true);
    try {
      const targetCompany = activeCompanyId || 'mnts';
      const newCustomerData: Omit<Customer, 'id'> = {
        companyId: targetCompany,
        name: trimmedName || trimmedCompanyName,
        companyName: trimmedCompanyName || trimmedName,
        gstin: trimmedGstin || undefined,
        pan: trimmedPan || undefined,
        address: trimmedAddress,
        city: trimmedCity,
        state,
        stateCode,
        pincode: trimmedPincode || undefined,
        phone: trimmedPhone,
        email: trimmedEmail || undefined,
      };

      const newId = await onAddNewCustomer(newCustomerData);
      if (newId) {
        const savedCustomer: Customer = {
          ...newCustomerData,
          id: newId,
        };
        onSelectCustomer(savedCustomer);
        setIsAdding(false);
        resetForm();
        showToast(
          `Customer "${savedCustomer.companyName || savedCustomer.name}" saved & selected!`,
          'success'
        );
      } else {
        showToast('Customer could not be saved. Please try again.', 'error');
      }
    } catch (err: any) {
      console.error('[CustomerSelector] Error saving customer:', err);
      showToast(err?.message || 'Error saving customer. Please check your network and try again.', 'error');
    } finally {
      setIsSavingCustomer(false);
    }
  };

  return (
    <div className="bg-white rounded-xl p-5 border border-slate-200/90 shadow-2xs space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-lg bg-blue-50 text-blue-600 border border-blue-100">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Customer / Billed To Details</h3>
            <p className="text-[11px] text-slate-500">Select an existing client or register a new party</p>
          </div>
        </div>
        {!isAdding && (
          <button
            type="button"
            onClick={() => setIsAdding(true)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100/80 px-3 py-1.5 rounded-xl border border-blue-200/60 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Quick Add Customer</span>
          </button>
        )}
      </div>

      {!isAdding ? (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Select Client Account <span className="text-rose-500">*</span>
            </label>
            <select
              value={selectedCustomerId}
              onChange={(e) => {
                const c = allDisplayCustomers.find((cust) => cust.id === e.target.value);
                if (c) onSelectCustomer(c);
              }}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none text-slate-900 font-medium cursor-pointer"
            >
              <option value="">-- Choose a Customer / Contractor --</option>
              {allDisplayCustomers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.companyName} ({c.name}) {c.gstin ? `— GSTIN: ${c.gstin}` : '— Unregistered'}
                </option>
              ))}
            </select>
          </div>

          {selectedCustomer && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-slate-900 text-sm">
                  <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>{selectedCustomer.companyName}</span>
                </div>
                <p className="text-slate-600">Contact Person: {selectedCustomer.name}</p>
                <p className="text-slate-600 flex items-start gap-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                  <span>
                    {selectedCustomer.address}, {selectedCustomer.city}, {selectedCustomer.state} (
                    {selectedCustomer.stateCode}) {selectedCustomer.pincode}
                  </span>
                </p>
              </div>
              <div className="space-y-1 md:text-right flex flex-col justify-between">
                <div>
                  <span className="inline-block px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-mono font-bold text-slate-800">
                    GSTIN: {selectedCustomer.gstin || 'Unregistered / Consumer'}
                  </span>
                </div>
                <div className="text-slate-600 flex items-center md:justify-end gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  <span>{selectedCustomer.phone}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleSaveCustomer} className="p-4 bg-blue-50/40 rounded-xl border border-blue-200 space-y-4">
          <div className="flex items-center justify-between border-b border-blue-100 pb-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-blue-900">
              Add New Customer / Contractor
            </h4>
            <button
              type="button"
              disabled={isSavingCustomer}
              onClick={() => {
                setIsAdding(false);
                resetForm();
              }}
              className="text-xs text-slate-500 hover:text-slate-700 font-medium cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Company / Firm Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                placeholder="e.g. Navayuga Engineering Ltd"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                disabled={isSavingCustomer}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Contact Person Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                placeholder="e.g. Ramesh Babu"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={isSavingCustomer}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                GSTIN (15-Digit Optional)
              </label>
              <input
                type="text"
                maxLength={15}
                placeholder="e.g. 37AAACN1234A1Z5"
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                disabled={isSavingCustomer}
                className={`w-full px-3 py-2 text-xs font-mono border rounded-xl bg-white outline-none disabled:bg-slate-50 ${
                  isGstinValid ? 'border-slate-300 focus:border-blue-600' : 'border-rose-400'
                }`}
              />
              {!isGstinValid && (
                <p className="text-[10px] text-rose-600 mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> Invalid GSTIN format
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Phone Number <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                placeholder="+91 98450 12345"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={isSavingCustomer}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none disabled:bg-slate-50"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Billing Address / Site Location <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                placeholder="Street, Industrial Area, Site Phase"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                disabled={isSavingCustomer}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                City <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                disabled={isSavingCustomer}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                State <span className="text-rose-500">*</span>
              </label>
              <select
                value={state}
                onChange={(e) => handleStateChange(e.target.value)}
                disabled={isSavingCustomer}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none disabled:bg-slate-50 cursor-pointer"
              >
                {INDIAN_STATES.map((st) => (
                  <option key={st.code} value={st.name}>
                    {st.name} ({st.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                PIN Code (Optional)
              </label>
              <input
                type="text"
                maxLength={6}
                placeholder="e.g. 522001"
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                disabled={isSavingCustomer}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                PAN (10-Digit Optional)
              </label>
              <input
                type="text"
                maxLength={10}
                placeholder="e.g. AAACN1234A"
                value={pan}
                onChange={(e) => setPan(e.target.value.toUpperCase())}
                disabled={isSavingCustomer}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none disabled:bg-slate-50"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email Address (Optional)
              </label>
              <input
                type="email"
                placeholder="e.g. billing@navayuga.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isSavingCustomer}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none disabled:bg-slate-50"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={isSavingCustomer}
              onClick={() => {
                setIsAdding(false);
                resetForm();
              }}
              className="px-3.5 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSavingCustomer}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-xl shadow-xs cursor-pointer transition-colors"
            >
              {isSavingCustomer ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving & Selecting Customer...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Save & Select Customer</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
