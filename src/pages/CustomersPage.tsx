import React, { useState, useMemo } from 'react';
import { useBilling } from '../contexts/BillingContext';
import { useToast } from '../contexts/ToastContext';
import { Customer } from '../types';
import { INDIAN_STATES } from '../constants/states';
import { validateGSTIN } from '../utils/gst';
import { formatCurrency } from '../utils/currency';
import { EmptyState } from '../components/ui/EmptyState';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import {
  Users,
  Plus,
  Search,
  Building2,
  MapPin,
  Phone,
  Mail,
  Edit3,
  Trash2,
  Eye,
  X,
  AlertCircle,
} from 'lucide-react';

interface CustomersPageProps {
  onNavigate: (page: string, id?: string) => void;
}

export const CustomersPage: React.FC<CustomersPageProps> = ({ onNavigate }) => {
  const {
    customers,
    invoices,
    quotations,
    activeCompanyId,
    addCustomer,
    updateCustomer,
    deleteCustomer,
    getInvoicePaymentSummary,
  } = useBilling();
  const { showToast } = useToast();

  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Form states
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

  const openAddModal = () => {
    setEditingCustomer(null);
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
    setIsModalOpen(true);
  };

  const openEditModal = (cust: Customer) => {
    setEditingCustomer(cust);
    setName(cust.name);
    setCompanyName(cust.companyName || cust.name);
    setGstin(cust.gstin || '');
    setPan(cust.pan || '');
    setAddress(cust.address);
    setCity(cust.city);
    setState(cust.state);
    setStateCode(cust.stateCode);
    setPincode(cust.pincode || '');
    setPhone(cust.phone);
    setEmail(cust.email || '');
    setIsModalOpen(true);
  };

  const handleStateChange = (stateName: string) => {
    const found = INDIAN_STATES.find((s) => s.name === stateName);
    setState(stateName);
    if (found) setStateCode(found.code);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() && !name.trim()) {
      showToast('Please enter a company or customer name.', 'error');
      return;
    }
    if (isSaving) return;

    const payload: Omit<Customer, 'id'> = {
      companyId: editingCustomer?.companyId || activeCompanyId,
      name: name.trim() || companyName.trim(),
      companyName: companyName.trim() || name.trim(),
      gstin: gstin.trim().toUpperCase() || undefined,
      pan: pan.trim().toUpperCase() || undefined,
      address: address.trim(),
      city: city.trim(),
      state,
      stateCode,
      pincode: pincode.trim() || undefined,
      phone: phone.trim(),
      email: email.trim() || undefined,
    };

    setIsSaving(true);
    try {
      if (editingCustomer) {
        await updateCustomer(editingCustomer.id, payload);
        showToast('Customer updated successfully!', 'success');
      } else {
        await addCustomer(payload);
        showToast('New customer added!', 'success');
      }
      setIsModalOpen(false);
    } catch (err: any) {
      showToast(err?.message || 'Error saving customer', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      if (!searchTerm.trim()) return true;
      const q = searchTerm.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        (c.companyName || '').toLowerCase().includes(q) ||
        (c.gstin && c.gstin.toLowerCase().includes(q)) ||
        c.city.toLowerCase().includes(q) ||
        c.phone.includes(q)
      );
    });
  }, [customers, searchTerm]);

  const getCustomerStats = (customerId: string) => {
    const custInvoices = invoices.filter(
      (i) => i.customerId === customerId && i.status !== 'draft'
    );
    const custQuotations = quotations.filter((q) => q.customerId === customerId);
    const totalBilled = custInvoices.reduce((acc, i) => acc + i.grandTotal, 0);
    const pending = custInvoices.reduce(
      (acc, i) => acc + getInvoicePaymentSummary(i).outstandingBalance,
      0
    );
    return {
      count: custInvoices.length,
      quotationCount: custQuotations.length,
      totalBilled,
      pending,
    };
  };

  const isGstinValid = !gstin || validateGSTIN(gstin);

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
            Customers & Contractors
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Directory of construction contractors, real estate developers, and B2B GSTIN client accounts.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors cursor-pointer self-start"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Customer</span>
        </button>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Total Registered Clients
          </p>
          <p className="text-xl font-bold font-mono text-slate-900 mt-1">{customers.length}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            B2B GSTIN Registered
          </p>
          <p className="text-xl font-bold font-mono text-blue-600 mt-1">
            {customers.filter((c) => Boolean(c.gstin)).length}
          </p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Unregistered / B2C Clients
          </p>
          <p className="text-xl font-bold font-mono text-slate-700 mt-1">
            {customers.filter((c) => !c.gstin).length}
          </p>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by company, contact person, GSTIN, city or phone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 focus:bg-white border border-slate-200 focus:border-blue-500 rounded-xl outline-none text-slate-800 transition-colors"
          />
        </div>
      </div>

      {/* Customers Grid */}
      {filteredCustomers.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No customers found"
          description="Add your regular contractors and clients to speed up GST invoice and quotation generation."
          actionText="Add First Customer"
          onAction={openAddModal}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCustomers.map((cust) => {
            const stats = getCustomerStats(cust.id);
            return (
              <div
                key={cust.id}
                className="bg-white rounded-xl p-5 border border-slate-200/90 shadow-2xs hover:border-blue-300 hover:shadow-sm transition-all flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-slate-900 truncate">
                          {cust.companyName}
                        </h3>
                        <p className="text-xs text-slate-500 truncate">{cust.name}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(cust)}
                        className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-lg cursor-pointer"
                        title="Edit Customer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteId(cust.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                        title="Delete Customer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-600 pt-1">
                    <div className="flex items-start gap-2">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <span>
                        {cust.address}, {cust.city}, {cust.state} ({cust.stateCode})
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{cust.phone}</span>
                    </div>
                    {cust.email && (
                      <div className="flex items-center gap-2">
                        <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{cust.email}</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-1 flex flex-wrap items-center gap-2">
                    <span className="inline-block px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 text-[11px] font-mono font-semibold">
                      GSTIN: {cust.gstin || 'Unregistered'}
                    </span>
                    {stats.quotationCount > 0 && (
                      <span className="inline-block px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[10px] font-bold">
                        {stats.quotationCount} Quotation{stats.quotationCount !== 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-bold">
                      Total Billed ({stats.count})
                    </span>
                    <span className="font-extrabold text-slate-900 font-mono">
                      {formatCurrency(stats.totalBilled)}
                    </span>
                    {stats.pending > 0 && (
                      <span className="text-[10px] text-rose-600 font-semibold block font-mono">
                        Due: {formatCurrency(stats.pending)}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('customer-detail', cust.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-xl transition-colors cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View Ledger</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto custom-scrollbar">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4">
              <h3 className="text-base font-bold text-slate-900">
                {editingCustomer ? 'Edit Customer Account' : 'Add New Customer'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">
                    Company / Firm Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="e.g. Prestige Estates Projects Ltd"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Contact Person Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Rajesh Kumar"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Phone Number *</label>
                  <input
                    type="text"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98450 00000"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    GSTIN (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={15}
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value.toUpperCase())}
                    placeholder="37AAAAA0000A1Z5"
                    className="w-full px-3 py-2 font-mono border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
                  />
                  {!isGstinValid && (
                    <span className="text-[10px] text-rose-600 flex items-center gap-1 mt-1">
                      <AlertCircle className="w-3 h-3" /> Check 15-character GSTIN format
                    </span>
                  )}
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">PAN (Optional)</label>
                  <input
                    type="text"
                    maxLength={10}
                    value={pan}
                    onChange={(e) => setPan(e.target.value.toUpperCase())}
                    placeholder="AAAAA0000A"
                    className="w-full px-3 py-2 font-mono border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">
                    Billing Address *
                  </label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Plot No, Industrial Area, Street"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">City *</label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Pincode</label>
                  <input
                    type="text"
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">State *</label>
                  <select
                    value={state}
                    onChange={(e) => handleStateChange(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none"
                  >
                    {INDIAN_STATES.map((st) => (
                      <option key={st.code} value={st.name}>
                        {st.name} ({st.code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Email (Optional)
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="accounts@client.com"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-xl shadow-xs cursor-pointer"
                >
                  {isSaving ? 'Saving...' : editingCustomer ? 'Save Changes' : 'Add Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={!!deleteId}
        title="Delete Customer"
        message="Are you sure you want to delete this customer? Existing invoices for this customer will remain intact."
        confirmLabel="Delete"
        isDestructive={true}
        onConfirm={async () => {
          if (deleteId) {
            await deleteCustomer(deleteId);
            showToast('Customer removed', 'info');
            setDeleteId(null);
          }
        }}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
