import React, { useRef, useState } from 'react';
import { Customer } from '../types';
import { useBilling } from '../contexts/BillingContext';
import { useToast } from '../contexts/ToastContext';
import { createDocumentId } from '../utils/createDocumentId';
import { auth } from '../lib/firebase';
import { Building, Plus, Search, Check, UserPlus } from 'lucide-react';

interface CustomerSelectorProps {
  selectedCustomer: Customer | null;
  onSelectCustomer: (customer: Customer) => void;
}

export const CustomerSelector: React.FC<CustomerSelectorProps> = ({
  selectedCustomer,
  onSelectCustomer,
}) => {
  const { customers, companyDetails, addCustomer } = useBilling();
  const { showToast } = useToast();
  const submittingRef = useRef(false);
  const createOperationIdRef = useRef<string | null>(null);
  const createInvocationCountRef = useRef(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newCust, setNewCust] = useState({
    name: '',
    companyName: '',
    gstin: '',
    address: '',
    city: companyDetails.city || 'Bengaluru',
    state: companyDetails.state || 'Karnataka',
    stateCode: companyDetails.stateCode || '29',
    phone: '',
    email: '',
  });

  const filtered = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.companyName && c.companyName.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (c.gstin && c.gstin.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const handleCreateCustomer = async () => {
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
    if (submittingRef.current) return;
    if (!newCust.name.trim() || !newCust.address.trim()) {
      showToast('Please enter the customer name and billing address', 'error');
      return;
    }

    submittingRef.current = true;
    setIsCreating(true);
    try {
      const id = await addCustomer(newCust, operationId);
      const createdCustomer: Customer = { ...newCust, id };
      onSelectCustomer(createdCustomer);
      setIsAddingNew(false);
      setNewCust({
        name: '',
        companyName: '',
        gstin: '',
        address: '',
        city: companyDetails.city || 'Bengaluru',
        state: companyDetails.state || 'Karnataka',
        stateCode: companyDetails.stateCode || '29',
        phone: '',
        email: '',
      });
    } catch (err) {
      console.error('Failed to create customer from invoice form:', err);
      showToast('Failed to save client', 'error');
    } finally {
      submittingRef.current = false;
      setIsCreating(false);
    }
  };

  const handleCustomerKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Enter' || !(event.target instanceof HTMLInputElement)) return;
    event.preventDefault();
    event.stopPropagation();
    void handleCreateCustomer();
  };

  return (
    <div className="bg-white p-5 rounded-2xl border border-neutral-200/80 shadow-xs space-y-4">
      <div className="flex items-center justify-between">
        <label className="text-sm font-bold text-neutral-800 flex items-center gap-2">
          <Building className="w-4 h-4 text-amber-600" />
          Billed To / Customer Details
        </label>
        <button
          type="button"
          disabled={isCreating}
          onClick={() => {
            createOperationIdRef.current = null;
            createInvocationCountRef.current = 0;
            setIsAddingNew(!isAddingNew);
          }}
          className="text-xs font-semibold text-amber-600 hover:text-amber-700 flex items-center gap-1 cursor-pointer"
        >
          {isAddingNew ? 'Select Existing' : <><UserPlus className="w-3.5 h-3.5" /> Add New Customer</>}
        </button>
      </div>

      {!isAddingNew ? (
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              placeholder="Search customer by name, company, or GSTIN..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-sm border border-neutral-300 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
            />
          </div>

          <div className="max-h-48 overflow-y-auto space-y-1 border border-neutral-100 rounded-xl p-1 divide-y divide-neutral-50">
            {filtered.length === 0 ? (
              <p className="text-xs text-neutral-400 p-3 text-center">No customers found</p>
            ) : (
              filtered.map((c) => {
                const isSelected = selectedCustomer?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectCustomer(c)}
                    className={`w-full text-left p-2.5 rounded-lg text-xs flex items-center justify-between transition-colors ${
                      isSelected
                        ? 'bg-amber-50 border border-amber-200 text-amber-900 font-semibold'
                        : 'hover:bg-neutral-50 text-neutral-700'
                    }`}
                  >
                    <div>
                      <p className="font-bold text-sm text-neutral-900">{c.companyName || c.name}</p>
                      <p className="text-neutral-500">
                        {c.gstin ? `GSTIN: ${c.gstin}` : 'Unregistered'} • {c.city}, {c.state} ({c.stateCode})
                      </p>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-amber-600" />}
                  </button>
                );
              })
            )}
          </div>

          {selectedCustomer && (
            <div className="p-3 bg-amber-50/60 rounded-xl border border-amber-200/60 text-xs text-neutral-700 space-y-1">
              <div className="flex justify-between font-bold text-sm text-neutral-900">
                <span>{selectedCustomer.companyName || selectedCustomer.name}</span>
                <span className="text-amber-700">{selectedCustomer.gstin ? `GSTIN: ${selectedCustomer.gstin}` : 'URP'}</span>
              </div>
              <p className="text-neutral-600">{selectedCustomer.address}, {selectedCustomer.city}, {selectedCustomer.state} - {selectedCustomer.stateCode}</p>
              <p className="text-neutral-500">Contact: {selectedCustomer.phone} {selectedCustomer.email && `• ${selectedCustomer.email}`}</p>
            </div>
          )}
        </div>
      ) : (
        <div role="group" aria-label="Create customer" onKeyDown={handleCustomerKeyDown} className="space-y-3 pt-2">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Company / Customer Name *</label>
              <input
                required
                type="text"
                placeholder="e.g. Prestige Builders"
                value={newCust.name}
                onChange={(e) => setNewCust({ ...newCust, name: e.target.value, companyName: e.target.value })}
                className="w-full px-3 py-1.5 text-xs border border-neutral-300 rounded-lg focus:ring-1 focus:ring-amber-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">GSTIN (if registered)</label>
              <input
                type="text"
                placeholder="29AAAAA0000A1Z5"
                value={newCust.gstin}
                onChange={(e) => setNewCust({ ...newCust, gstin: e.target.value.toUpperCase() })}
                className="w-full px-3 py-1.5 text-xs border border-neutral-300 rounded-lg focus:ring-1 focus:ring-amber-500 outline-none uppercase"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Site / Billing Address *</label>
              <input
                required
                type="text"
                placeholder="Plot/Site address"
                value={newCust.address}
                onChange={(e) => setNewCust({ ...newCust, address: e.target.value })}
                className="w-full px-3 py-1.5 text-xs border border-neutral-300 rounded-lg focus:ring-1 focus:ring-amber-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">City</label>
              <input
                type="text"
                value={newCust.city}
                onChange={(e) => setNewCust({ ...newCust, city: e.target.value })}
                className="w-full px-3 py-1.5 text-xs border border-neutral-300 rounded-lg focus:ring-1 focus:ring-amber-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Phone</label>
              <input
                type="text"
                placeholder="+91 9876543210"
                value={newCust.phone}
                onChange={(e) => setNewCust({ ...newCust, phone: e.target.value })}
                className="w-full px-3 py-1.5 text-xs border border-neutral-300 rounded-lg focus:ring-1 focus:ring-amber-500 outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={isCreating}
              onClick={() => {
                createOperationIdRef.current = null;
                createInvocationCountRef.current = 0;
                setIsAddingNew(false);
              }}
              className="px-3 py-1.5 text-xs text-neutral-600 hover:bg-neutral-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isCreating}
              onClick={() => void handleCreateCustomer()}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg"
            >
              {isCreating ? 'Saving...' : 'Save Customer'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
