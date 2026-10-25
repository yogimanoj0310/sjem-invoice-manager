import React, { useRef, useState } from 'react';
import { useBilling } from '../contexts/BillingContext';
import { useToast } from '../contexts/ToastContext';
import { Customer } from '../types';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { createDocumentId } from '../utils/createDocumentId';
import { auth } from '../lib/firebase';
import { appRoutes } from '../utils/routes';
import { 
  Users, 
  Search, 
  Plus, 
  Building, 
  MapPin, 
  Phone, 
  Mail, 
  Edit, 
  Trash2, 
  X,
  FileText,
  Eye
} from 'lucide-react';

interface CustomersPageProps {
  onNavigate: (path: string) => void;
}

export const CustomersPage: React.FC<CustomersPageProps> = ({ onNavigate }) => {
  const { customers, invoices, companyDetails, addCustomer, updateCustomer, deleteCustomer } = useBilling();
  const { showToast } = useToast();
  const submittingRef = useRef(false);
  const createOperationIdRef = useRef<string | null>(null);
  const createInvocationCountRef = useRef(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    companyName: '',
    gstin: '',
    pan: '',
    address: '',
    city: companyDetails.city || 'Bengaluru',
    state: companyDetails.state || 'Karnataka',
    stateCode: companyDetails.stateCode || '29',
    pincode: '',
    phone: '',
    email: '',
  });

  const filtered = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.companyName && c.companyName.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (c.gstin && c.gstin.toLowerCase().includes(searchTerm.toLowerCase())) ||
      c.city.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const openAddModal = () => {
    createOperationIdRef.current = null;
    createInvocationCountRef.current = 0;
    setEditingCustomer(null);
    setFormData({
      name: '',
      companyName: '',
      gstin: '',
      pan: '',
      address: '',
      city: companyDetails.city || 'Bengaluru',
      state: companyDetails.state || 'Karnataka',
      stateCode: companyDetails.stateCode || '29',
      pincode: '',
      phone: '',
      email: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (c: Customer) => {
    createOperationIdRef.current = null;
    createInvocationCountRef.current = 0;
    setEditingCustomer(c);
    setFormData({
      name: c.name,
      companyName: c.companyName || '',
      gstin: c.gstin || '',
      pan: c.pan || '',
      address: c.address,
      city: c.city,
      state: c.state,
      stateCode: c.stateCode,
      pincode: c.pincode || '',
      phone: c.phone,
      email: c.email || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCustomer) {
      const operationId = createOperationIdRef.current || createDocumentId('cust');
      createOperationIdRef.current = operationId;
      createInvocationCountRef.current += 1;
      if (import.meta.env.DEV) {
        console.log('[CREATE DEBUG]', {
          operationId,
          documentId: operationId,
          collection: 'customers',
          timestamp: new Date().toISOString(),
          authUid: auth?.currentUser?.uid ?? null,
          handlerInvocationCount: createInvocationCountRef.current,
        });
      }
    }
    if (submittingRef.current) return;
    if (!formData.name.trim()) return;

    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      if (editingCustomer) {
        await updateCustomer(editingCustomer.id, formData);
        showToast('Client details updated', 'success');
      } else {
        const operationId = createOperationIdRef.current!;
        await addCustomer(formData, operationId);
        showToast('Client added successfully', 'success');
      }
      setModalOpen(false);
    } catch (err) {
      showToast('Error saving client', 'error');
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteCustomer(deleteId);
      showToast('Client deleted', 'success');
    } catch (err) {
      showToast('Failed to delete client', 'error');
    } finally {
      setDeleteId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-black text-neutral-900 tracking-tight">
            Client Directory & Sites
          </h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Registered construction contractors, companies, GSTINs, and billing addresses.
          </p>
        </div>
        <button
          onClick={openAddModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Client</span>
        </button>
      </div>

      {/* Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-neutral-200/80 shadow-xs">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            placeholder="Search clients by company name, contact, city, or GSTIN..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-xs border border-neutral-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none"
          />
        </div>
      </div>

      {/* Customer Cards Grid */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No Clients Found"
          description={searchTerm ? "No clients match your search query." : "No clients have been added yet."}
          actionText="Add New Client"
          onAction={openAddModal}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((c) => {
            const clientInvoices = invoices.filter((inv) => inv.customerId === c.id);
            const totalBilled = clientInvoices.reduce((acc, inv) => acc + (inv.grandTotal || 0), 0);

            return (
              <div
                key={c.id}
                className="bg-white p-5 rounded-2xl border border-neutral-200/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 bg-amber-50 rounded-xl flex items-center justify-center text-amber-700 border border-amber-100">
                        <Building className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-neutral-900">{c.companyName || c.name}</h3>
                        <p className="text-[11px] text-neutral-500">{c.name}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => onNavigate(appRoutes.customer(c.id))}
                        className="p-1.5 text-neutral-400 hover:text-amber-700 rounded-lg hover:bg-neutral-50"
                        title="View Customer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => openEditModal(c)}
                        className="p-1.5 text-neutral-400 hover:text-amber-700 rounded-lg hover:bg-neutral-50"
                        title="Edit Client"
                      >
                        <Edit className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setDeleteId(c.id)}
                        className="p-1.5 text-neutral-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                        title="Delete Client"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-neutral-100 space-y-1.5 text-xs text-neutral-600">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 w-12">GSTIN:</span>
                      <span className="font-mono font-bold text-neutral-800">
                        {c.gstin || <span className="text-neutral-400 font-normal">Unregistered</span>}
                      </span>
                    </div>
                    <div className="flex items-start gap-2">
                      <MapPin className="w-3.5 h-3.5 text-neutral-400 flex-shrink-0 mt-0.5" />
                      <span className="text-[11px] leading-tight text-neutral-600">
                        {c.address}, {c.city}, {c.state} ({c.stateCode})
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-neutral-400 flex-shrink-0" />
                      <span className="text-[11px] font-medium text-neutral-700">{c.phone}</span>
                    </div>
                    {c.email && (
                      <div className="flex items-center gap-2">
                        <Mail className="w-3.5 h-3.5 text-neutral-400 flex-shrink-0" />
                        <span className="text-[11px] text-neutral-500 truncate">{c.email}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-neutral-100 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-neutral-400 block text-[10px] uppercase font-semibold">Total Invoiced</span>
                    <span className="font-mono font-bold text-amber-700">₹{totalBilled.toLocaleString('en-IN')}</span>
                  </div>
                  <button
                    onClick={() => onNavigate(appRoutes.newInvoice)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 hover:text-amber-800 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Issue Bill</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Customer Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-neutral-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <h3 className="text-base font-bold text-neutral-900">
                {editingCustomer ? 'Edit Client Details' : 'Add New Client / Company'}
              </h3>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setModalOpen(false)}
                className="text-neutral-400 hover:text-neutral-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Company / Entity Name *</label>
                  <input
                    required
                    type="text"
                    value={formData.companyName}
                    onChange={(e) => setFormData({ ...formData, companyName: e.target.value, name: e.target.value })}
                    placeholder="e.g. Sobha Developers"
                    className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Contact Person Name</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Rajesh Kumar"
                    className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">GSTIN (15 Digits)</label>
                  <input
                    type="text"
                    value={formData.gstin}
                    onChange={(e) => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })}
                    placeholder="29AAAAA0000A1Z5"
                    className="w-full px-3 py-2 border border-neutral-300 rounded-xl font-mono uppercase focus:ring-1 focus:ring-amber-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">PAN Number</label>
                  <input
                    type="text"
                    value={formData.pan}
                    onChange={(e) => setFormData({ ...formData, pan: e.target.value.toUpperCase() })}
                    placeholder="AAAAA0000A"
                    className="w-full px-3 py-2 border border-neutral-300 rounded-xl font-mono uppercase focus:ring-1 focus:ring-amber-500 outline-none"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block font-semibold text-neutral-700 mb-1">Billing / Site Address *</label>
                  <input
                    required
                    type="text"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    placeholder="Plot No., Road, Industrial Area"
                    className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">City</label>
                  <input
                    type="text"
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">State & GST Code</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={formData.state}
                      onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                      className="flex-1 px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none"
                    />
                    <input
                      type="text"
                      value={formData.stateCode}
                      onChange={(e) => setFormData({ ...formData, stateCode: e.target.value })}
                      className="w-14 px-2 py-2 border border-neutral-300 rounded-xl text-center font-mono focus:ring-1 focus:ring-amber-500 outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Phone *</label>
                  <input
                    required
                    type="text"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+91 98450..."
                    className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="billing@company.com"
                    className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-neutral-100">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-neutral-600 hover:bg-neutral-100 rounded-xl font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white rounded-xl font-bold"
                >
                  {isSubmitting ? 'Saving...' : editingCustomer ? 'Update Client' : 'Save Client'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Dialog */}
      <ConfirmDialog
        isOpen={!!deleteId}
        title="Delete Client"
        message="Are you sure you want to delete this client? Invoices linked to this client will remain intact."
        confirmLabel="Delete Client"
        isDestructive={true}
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
