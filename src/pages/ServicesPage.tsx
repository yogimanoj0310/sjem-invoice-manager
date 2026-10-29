import React, { useState, useRef } from 'react';
import { useBilling } from '../contexts/BillingContext';
import { useToast } from '../contexts/ToastContext';
import { ServiceItem } from '../types';
import { formatCurrency } from '../utils/currency';
import { DEFAULT_HSN_SAC, DEFAULT_GST_RATE } from '../constants/app';
import { createDocumentId } from '../utils/createDocumentId';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { 
  Truck, 
  Plus, 
  Search, 
  Edit, 
  Trash2, 
  Tag, 
  X, 
  Loader2,
  Clock,
  CheckCircle2
} from 'lucide-react';

export const ServicesPage: React.FC = () => {
  const { services, companyDetails, isLoading, addService, updateService, deleteService } = useBilling();
  const { showToast } = useToast();

  const defaultHsn = companyDetails.defaultHsnSac || DEFAULT_HSN_SAC;
  const defaultGst = companyDetails.defaultGstRate ?? DEFAULT_GST_RATE;

  const [searchTerm, setSearchTerm] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<ServiceItem | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const submittingRef = useRef(false);
  const operationIdRef = useRef<string | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    hsnSac: defaultHsn,
    description: '',
    unit: 'Hours',
    rate: 1500,
    category: 'Earthmoving Machinery Rental',
    gstPercent: defaultGst,
  });

  const filtered = services.filter(
    (s) =>
      s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (s.hsnSac && s.hsnSac.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (s.category && s.category.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const openAddModal = () => {
    setEditingService(null);
    operationIdRef.current = createDocumentId('srv');
    submittingRef.current = false;
    setIsSaving(false);
    setFormData({
      name: '',
      hsnSac: companyDetails.defaultHsnSac || DEFAULT_HSN_SAC,
      description: '',
      unit: 'Hours',
      rate: 1500,
      category: 'Earthmoving Machinery Rental',
      gstPercent: companyDetails.defaultGstRate ?? DEFAULT_GST_RATE,
    });
    setModalOpen(true);
  };

  const openEditModal = (s: ServiceItem) => {
    setEditingService(s);
    operationIdRef.current = null;
    submittingRef.current = false;
    setIsSaving(false);
    setFormData({
      name: s.name,
      hsnSac: s.hsnSac || defaultHsn,
      description: s.description || '',
      unit: s.unit || 'Hours',
      rate: s.rate || s.defaultRate || 0,
      category: s.category || 'Machinery Rental',
      gstPercent: s.gstPercent || s.defaultGstRate || defaultGst,
    });
    setModalOpen(true);
  };

  const closeModal = () => {
    if (isSaving) return;
    operationIdRef.current = null;
    submittingRef.current = false;
    setIsSaving(false);
    setModalOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    if (!formData.name.trim()) {
      showToast('Please enter a machine or service name', 'error');
      return;
    }

    submittingRef.current = true;
    setIsSaving(true);

    try {
      const payload: Omit<ServiceItem, 'id'> = {
        name: formData.name.trim(),
        hsnSac: formData.hsnSac.trim() || defaultHsn,
        description: formData.description.trim() || undefined,
        unit: formData.unit,
        rate: Number(formData.rate) || 0,
        defaultRate: Number(formData.rate) || 0,
        category: formData.category,
        gstPercent: Number(formData.gstPercent) ?? defaultGst,
        defaultGstRate: Number(formData.gstPercent) ?? defaultGst,
      };

      if (editingService) {
        await updateService(editingService.id, payload);
        showToast('Service & rate updated successfully', 'success');
      } else {
        const operationId = operationIdRef.current || createDocumentId('srv');
        operationIdRef.current = operationId;
        await addService(payload, operationId);
        showToast('New machinery/service added to catalog', 'success');
      }
      operationIdRef.current = null;
      setModalOpen(false);
    } catch (err: any) {
      console.error(err);
      showToast(err?.message || 'Failed to save service', 'error');
    } finally {
      submittingRef.current = false;
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteService(deleteId);
      showToast('Machine/service permanently deleted', 'success');
    } catch (err) {
      console.error(err);
      showToast('Failed to delete service', 'error');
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
            Machinery & Services Catalog
          </h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Heavy earthmoving equipment rental tariffs, HSN/SAC codes, and rates.
          </p>
        </div>
        <button
          onClick={openAddModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Machine / Tariff</span>
        </button>
      </div>

      {/* Search & Info Banner */}
      <div className="bg-white p-4 rounded-2xl border border-neutral-200/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            placeholder="Search equipment by name, category, or SAC code..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-xs border border-neutral-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none"
          />
        </div>
        <div className="text-[11px] text-neutral-500 flex items-center gap-2 px-3 py-1.5 bg-amber-50/60 rounded-xl border border-amber-200/50">
          <Tag className="w-3.5 h-3.5 text-amber-600" />
          <span>Default GST Rate: <strong>{defaultGst}% (SAC {defaultHsn})</strong></span>
        </div>
      </div>

      {/* Services List / Loading / Empty State */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center p-16 bg-white rounded-2xl border border-neutral-200">
          <Loader2 className="w-8 h-8 animate-spin text-amber-600 mb-3" />
          <p className="text-xs font-semibold text-neutral-600">Connecting to Cloud Firestore...</p>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Truck}
          title="No Services or Machinery in Catalog"
          description={
            searchTerm
              ? "No machinery tariffs match your search filter."
              : "Your machinery catalog is currently empty. Add your excavators, JCBs, tippers, or civil services."
          }
          actionText="Add Machine / Service"
          onAction={openAddModal}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((s) => (
            <div
              key={s.id}
              className="bg-white p-5 rounded-2xl border border-neutral-200/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow space-y-4"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 bg-amber-50 rounded-xl flex items-center justify-center text-amber-700 border border-amber-100">
                      <Truck className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-neutral-900">{s.name}</h3>
                      <p className="text-[11px] text-neutral-500">{s.category || 'Rental Machinery'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEditModal(s)}
                      className="p-1.5 text-neutral-400 hover:text-amber-700 rounded-lg hover:bg-neutral-50"
                      title="Edit Service"
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setDeleteId(s.id)}
                      className="p-1.5 text-neutral-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                      title="Delete Service"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {s.description && (
                  <p className="text-xs text-neutral-600 line-clamp-2">{s.description}</p>
                )}

                <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-xs">
                  <div className="space-y-0.5">
                    <span className="text-[10px] uppercase font-bold text-neutral-400">SAC Code</span>
                    <p className="font-mono font-bold text-neutral-700">{s.hsnSac || '9973'}</p>
                  </div>
                  <div className="space-y-0.5 text-right">
                    <span className="text-[10px] uppercase font-bold text-neutral-400">GST Rate</span>
                    <p className="font-mono font-bold text-neutral-700">{s.gstPercent || s.defaultGstRate || 18}%</p>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-neutral-100 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-neutral-400 uppercase font-semibold block">Base Tariff</span>
                  <div className="text-base font-black text-amber-800 font-mono">
                    {formatCurrency(s.rate || s.defaultRate || 0)}{' '}
                    <span className="text-xs font-normal text-neutral-500">/ {s.unit}</span>
                  </div>
                </div>
                <button
                  onClick={() => openEditModal(s)}
                  className="px-3 py-1.5 text-xs font-semibold text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded-lg transition-colors cursor-pointer"
                >
                  Edit Rate
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-neutral-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <h3 className="text-base font-bold text-neutral-900">
                {editingService ? 'Edit Service / Tariff' : 'Add New Machine / Service'}
              </h3>
              <button
                type="button"
                disabled={isSaving}
                onClick={closeModal}
                className="text-neutral-400 hover:text-neutral-600 disabled:opacity-40 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  Machinery / Service Name *
                </label>
                <input
                  required
                  type="text"
                  placeholder="e.g. Tata Hitachi EX 200 Excavator Rental"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">
                    HSN / SAC Code *
                  </label>
                  <input
                    required
                    type="text"
                    value={formData.hsnSac}
                    onChange={(e) => setFormData({ ...formData, hsnSac: e.target.value })}
                    placeholder="9973"
                    className="w-full px-3 py-2 border border-neutral-300 rounded-xl font-mono focus:ring-1 focus:ring-amber-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">
                    GST Rate (%)
                  </label>
                  <select
                    value={formData.gstPercent}
                    onChange={(e) => setFormData({ ...formData, gstPercent: parseFloat(e.target.value) || 18 })}
                    className="w-full px-3 py-2 border border-neutral-300 rounded-xl bg-white focus:ring-1 focus:ring-amber-500 outline-none"
                  >
                    <option value="18">18% (Rental / Leasing)</option>
                    <option value="12">12%</option>
                    <option value="5">5%</option>
                    <option value="28">28%</option>
                    <option value="0">0%</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">
                    Base Rate (₹) *
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="any"
                    value={formData.rate}
                    onChange={(e) => setFormData({ ...formData, rate: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 border border-neutral-300 rounded-xl font-mono focus:ring-1 focus:ring-amber-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">
                    Billing Unit *
                  </label>
                  <select
                    value={formData.unit}
                    onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                    className="w-full px-3 py-2 border border-neutral-300 rounded-xl bg-white focus:ring-1 focus:ring-amber-500 outline-none"
                  >
                    <option value="Hours">Hours</option>
                    <option value="Days">Days</option>
                    <option value="Trips">Trips</option>
                    <option value="CFT">CFT</option>
                    <option value="Brass">Brass</option>
                    <option value="Loads">Loads</option>
                    <option value="KMs">KMs</option>
                    <option value="Sq.Ft">Sq.Ft</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  Category
                </label>
                <input
                  type="text"
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  placeholder="e.g. Heavy Earthmoving Machinery"
                  className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  Description / Model Specs
                </label>
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Optional equipment specifications, bucket size, etc."
                  className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:ring-1 focus:ring-amber-500 outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-neutral-100">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={closeModal}
                  className="px-4 py-2 text-neutral-600 hover:bg-neutral-100 disabled:opacity-50 rounded-xl font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-2 px-5 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white rounded-xl font-bold transition-all cursor-pointer"
                >
                  {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{isSaving ? 'Saving...' : editingService ? 'Update Service' : 'Save to Catalog'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      <ConfirmDialog
        isOpen={!!deleteId}
        title="Delete Machine / Tariff"
        message="Are you sure you want to delete this machine or service from the catalog? This will remove it permanently from Cloud Firestore."
        confirmLabel="Delete Permanently"
        isDestructive={true}
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
