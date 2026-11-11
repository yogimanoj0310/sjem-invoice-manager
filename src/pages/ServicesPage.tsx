import React, { useState, useRef, useMemo } from 'react';
import { useBilling } from '../contexts/BillingContext';
import { useToast } from '../contexts/ToastContext';
import { ServiceItem, UnitType } from '../types';
import { UNIT_OPTIONS, GST_RATES } from '../constants/states';
import { formatCurrency } from '../utils/currency';
import { EmptyState } from '../components/ui/EmptyState';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Truck, Plus, Edit3, Trash2, X, Tag, Search } from 'lucide-react';

function generateServiceOperationId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `srv_${crypto.randomUUID()}`;
  }
  return `srv_${Date.now()}_${Math.random().toString(36).substring(2, 10)}`;
}

export const ServicesPage: React.FC = () => {
  const { services, addService, updateService, deleteService } = useBilling();
  const { showToast } = useToast();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<ServiceItem | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);

  // Synchronous re-entrancy lock & stable operation ID per modal session
  const submittingRef = useRef(false);
  const operationIdRef = useRef<string | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Excavator');
  const [hsnSac, setHsnSac] = useState('9973');
  const [unit, setUnit] = useState<UnitType>('Hours');
  const [defaultRate, setDefaultRate] = useState(1400);
  const [gstRate, setGstRate] = useState(18);
  const [description, setDescription] = useState('');

  const categories = ['all', 'Excavator', 'Backhoe Loader', 'Tipper', 'Compactor', 'Grader', 'Contract'];

  const openAddModal = () => {
    setEditingService(null);
    setName('');
    setCategory('Excavator');
    setHsnSac('9973');
    setUnit('Hours');
    setDefaultRate(1400);
    setGstRate(18);
    setDescription('');
    submittingRef.current = false;
    operationIdRef.current = generateServiceOperationId();
    setIsModalOpen(true);
  };

  const openEditModal = (srv: ServiceItem) => {
    setEditingService(srv);
    setName(srv.name);
    setCategory(srv.category || 'Excavator');
    setHsnSac(srv.hsnSac);
    setUnit(srv.unit);
    setDefaultRate(srv.defaultRate ?? srv.rate ?? 1400);
    setGstRate(srv.gstPercent ?? srv.defaultGstRate ?? srv.defaultGstPercent ?? 18);
    setDescription(srv.description || '');
    submittingRef.current = false;
    operationIdRef.current = srv.id;
    setIsModalOpen(true);
  };

  const closeModal = () => {
    if (submittingRef.current || isSaving) return;
    setIsModalOpen(false);
    setEditingService(null);
    operationIdRef.current = null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || isSaving) return;

    const trimmedName = name.trim();
    if (!trimmedName) {
      showToast('Please enter a service or machinery name.', 'error');
      return;
    }

    const parsedRate = Number(defaultRate);
    if (isNaN(parsedRate) || parsedRate < 0) {
      showToast('Please enter a valid rate (₹0 or greater).', 'error');
      return;
    }

    const parsedGstRate = Number(gstRate);
    if (isNaN(parsedGstRate) || parsedGstRate < 0) {
      showToast('Please select a valid GST rate.', 'error');
      return;
    }

    // Check for duplicate service name
    const isDuplicate = services.some(
      (s) =>
        s.name.trim().toLowerCase() === trimmedName.toLowerCase() &&
        (!editingService || s.id !== editingService.id)
    );
    if (isDuplicate) {
      showToast(`A service or machinery with name "${trimmedName}" already exists.`, 'error');
      return;
    }

    submittingRef.current = true;
    setIsSaving(true);

    const payload: Omit<ServiceItem, 'id'> = {
      name: trimmedName,
      category,
      hsnSac: hsnSac.trim() || '9973',
      unit,
      rate: parsedRate,
      defaultRate: parsedRate,
      gstPercent: parsedGstRate,
      defaultGstRate: parsedGstRate,
      defaultGstPercent: parsedGstRate,
      description: description.trim() || '',
    };

    try {
      if (editingService) {
        await updateService(editingService.id, payload);
        showToast('Machinery/service rate updated!', 'success');
      } else {
        const stableId = operationIdRef.current || generateServiceOperationId();
        operationIdRef.current = stableId;
        await addService(payload, stableId);
        showToast('New machinery/service added!', 'success');
      }
      setIsModalOpen(false);
      setEditingService(null);
      operationIdRef.current = null;
    } catch (err: any) {
      showToast(err?.message || 'Failed to save machinery/service. Please try again.', 'error');
    } finally {
      submittingRef.current = false;
      setIsSaving(false);
    }
  };

  const filteredServices = useMemo(() => {
    return services.filter((s) => {
      if (selectedCategory !== 'all' && s.category !== selectedCategory) return false;
      if (!searchTerm.trim()) return true;
      const q = searchTerm.toLowerCase();
      return (
        s.name.toLowerCase().includes(q) ||
        (s.category || '').toLowerCase().includes(q) ||
        s.hsnSac.toLowerCase().includes(q) ||
        (s.description || '').toLowerCase().includes(q)
      );
    });
  }, [services, selectedCategory, searchTerm]);

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
            Services & Machinery Rates
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Preset machinery rental tariffs, earthwork services, and default HSN/SAC codes (9973 / 9954).
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors cursor-pointer self-start"
        >
          <Plus className="w-4 h-4" />
          <span>Add Machinery / Service</span>
        </button>
      </div>

      {/* Search & Category Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search machinery, category, SAC code..."
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 focus:bg-white border border-slate-200 focus:border-blue-500 rounded-xl outline-none text-slate-800 transition-colors"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
              }`}
            >
              {cat === 'all' ? `All Fleet (${services.length})` : cat}
            </button>
          ))}
        </div>
      </div>

      {/* Services Grid */}
      {filteredServices.length === 0 ? (
        <EmptyState
          icon={Truck}
          title="No machinery or services found"
          description="Add your excavators, JCBs, tippers, and standard hourly/trip rental rates."
          actionText="Add Machinery Rate"
          onAction={openAddModal}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredServices.map((srv) => (
            <div
              key={srv.id}
              className="bg-white rounded-xl p-5 border border-slate-200/90 shadow-2xs hover:border-blue-300 hover:shadow-sm transition-all flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                    <Tag className="w-3 h-3" />
                    {srv.category}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(srv)}
                      className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-lg cursor-pointer"
                      title="Edit Service"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteId(srv.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                      title="Delete Service"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-bold text-slate-900">{srv.name}</h3>
                  {srv.description && (
                    <p className="text-xs text-slate-500 mt-1">{srv.description}</p>
                  )}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-end justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">
                    Standard Tariff
                  </span>
                  <span className="text-lg font-extrabold text-slate-900 font-mono">
                    {formatCurrency(srv.defaultRate ?? srv.rate ?? 0)}
                  </span>
                  <span className="text-xs text-slate-500 font-medium"> / {srv.unit}</span>
                </div>
                <div className="text-right text-[11px] font-mono text-slate-600">
                  <div>
                    SAC: <strong className="text-slate-900">{srv.hsnSac}</strong>
                  </div>
                  <div>
                    GST: <strong className="text-blue-600">{srv.gstPercent ?? srv.defaultGstRate ?? 18}%</strong>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="text-base font-bold text-slate-900">
                {editingService ? 'Edit Machinery / Service' : 'Add Machinery / Service'}
              </h3>
              <button
                type="button"
                disabled={isSaving}
                onClick={closeModal}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg disabled:opacity-50 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs" data-testid="service-modal-form">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Machinery / Service Name *
                </label>
                <input
                  type="text"
                  required
                  disabled={isSaving}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. JCB 3DX Backhoe Loader Rental"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-blue-600 outline-none disabled:bg-slate-50"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    disabled={isSaving}
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none disabled:bg-slate-50"
                  >
                    {categories
                      .filter((c) => c !== 'all')
                      .map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">HSN / SAC Code</label>
                  <input
                    type="text"
                    disabled={isSaving}
                    value={hsnSac}
                    onChange={(e) => setHsnSac(e.target.value)}
                    placeholder="9973"
                    className="w-full px-3 py-2 font-mono border border-slate-300 rounded-xl focus:border-blue-600 outline-none disabled:bg-slate-50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Default Rate (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    disabled={isSaving}
                    value={defaultRate}
                    onChange={(e) => setDefaultRate(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 font-mono border border-slate-300 rounded-xl focus:border-blue-600 outline-none disabled:bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Unit</label>
                  <select
                    disabled={isSaving}
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as UnitType)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none disabled:bg-slate-50"
                  >
                    {UNIT_OPTIONS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">GST Rate</label>
                  <select
                    disabled={isSaving}
                    value={gstRate}
                    onChange={(e) => setGstRate(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 font-mono border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none disabled:bg-slate-50"
                  >
                    {GST_RATES.map((r) => (
                      <option key={r} value={r}>
                        {r}%
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Specifications / Notes
                </label>
                <textarea
                  rows={2}
                  disabled={isSaving}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Heavy duty rock breaker or standard bucket"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-blue-600 outline-none disabled:bg-slate-50"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={closeModal}
                  className="px-4 py-2 font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl disabled:opacity-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  data-testid="service-submit-btn"
                  className="px-5 py-2 font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isSaving ? 'Saving...' : editingService ? 'Save Changes' : 'Add Service'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={!!deleteId}
        title="Delete Service Preset"
        message="Are you sure you want to delete this machinery/service preset?"
        confirmLabel="Delete"
        isDestructive={true}
        onConfirm={async () => {
          if (deleteId) {
            await deleteService(deleteId);
            showToast('Service removed', 'info');
            setDeleteId(null);
          }
        }}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
