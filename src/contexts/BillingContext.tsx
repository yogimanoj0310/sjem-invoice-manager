import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { 
  collection, 
  onSnapshot, 
  doc, 
  setDoc, 
  updateDoc,
  getDoc,
  getDocs,
  deleteDoc, 
  query, 
  where,
  runTransaction,
  writeBatch,
} from 'firebase/firestore';
import { db, getFirebaseDiagnostics, auth } from '../lib/firebase';
import { useAuth } from './AuthContext';
import { Invoice, Customer, ServiceItem, CompanyDetails, Quotation, NewQuotationData, Company, Payment, InvoicePaymentSummary, PaymentMethod, InvoiceDeletionPreview } from '../types';
import {
  defaultCompanyDetails,
  defaultSjemCompany,
  defaultMntsCompany,
  isCompanySetupComplete,
} from '../config/companyDefaults';
import { getTodayDateString } from '../utils/date';
import { numberToWords } from '../utils/numberToWords';
import { sanitizeFirestoreData } from '../utils/sanitizeFirestoreData';
import { canTransitionQuotationStatus } from '../utils/quotationStatus';
import {
  QuotationRuleValidationError,
  validateQuotationCreatePayload,
  filterCompanySnapshot,
  filterQuotationCustomer,
  filterQuotationItem,
} from '../utils/quotationCreateRuleValidation';
import {
  formatCompanyInvoiceNumber,
  formatCompanyQuotationNumber,
  getFallbackNextSequence,
} from '../utils/companyNumbering';
import { getFinancialYearString } from '../utils/invoiceNumber';
import { calculatePaymentSummary, validatePaymentInput } from '../utils/paymentTracking';
import { createDocumentId } from '../utils/createDocumentId';
import { getDefaultBankAccount, createBankAccountSnapshot, getCompanyBankAccounts } from '../utils/bankAccounts';
import {
  computeInvoiceDeletionPreview,
  chunkArray,
  prepareInvoiceVoidPayloads,
} from '../utils/invoiceDeletion';

export interface BillingContextType {
  activeCompanyId: string;
  activeCompany: Company;
  availableCompanies: Company[];
  switchCompany: (companyId: string) => void;
  isCompanySetupComplete: (company?: Partial<CompanyDetails> | null) => boolean;
  allocateDocumentNumber: (docType: 'invoice' | 'quotation', targetCompanyId?: string, issueDate?: string | Date) => Promise<string>;
  invoices: Invoice[];
  quotations: Quotation[];
  payments: Payment[];
  customers: Customer[];
  services: ServiceItem[];
  companyDetails: CompanyDetails;
  companyDocPath: string | null;
  isLoading: boolean;
  isInvoicesLoading: boolean;
  isSettingsLoading: boolean;
  isQuotationsLoading: boolean;
  isPaymentsLoading: boolean;
  quotationsError: string | null;
  settingsError: string | null;
  addInvoice: (invoice: Omit<Invoice, 'id'>, operationId?: string) => Promise<string>;
  updateInvoice: (id: string, data: Partial<Invoice>) => Promise<void>;
  deleteInvoice: (id: string) => Promise<{ deletedInvoiceId: string; deletedVoidedPaymentIds: string[] }>;
  getInvoiceDeletionPreview: (invoiceId: string) => InvoiceDeletionPreview;
  voidInvoice: (invoiceId: string, reason?: string) => Promise<void>;
  addQuotation: (quotation: NewQuotationData, operationId?: string) => Promise<string>;
  updateQuotation: (id: string, data: Partial<Quotation>) => Promise<void>;
  deleteQuotation: (id: string) => Promise<void>;
  convertQuotationToInvoice: (id: string, operationId?: string, invoiceNumber?: string) => Promise<Invoice & { invoiceId?: string }>;
  recordPayment: (paymentInput: {
    invoiceId: string;
    amount: number;
    paymentDate: string;
    paymentMethod: PaymentMethod;
    referenceNumber?: string;
    notes?: string;
  }) => Promise<Payment>;
  voidPayment: (paymentId: string, reason: string) => Promise<void>;
  deleteVoidPayment: (paymentId: string) => Promise<{ deletedPaymentId: string; invoiceId: string; receiptNumber: string }>;
  getPaymentsForInvoice: (invoiceId: string, includeVoided?: boolean) => Payment[];
  getInvoicePaymentSummary: (invoiceOrId: string | Invoice) => InvoicePaymentSummary;
  addCustomer: (customer: Omit<Customer, 'id'>, operationId?: string) => Promise<string>;
  updateCustomer: (id: string, data: Partial<Customer>) => Promise<void>;
  deleteCustomer: (id: string) => Promise<void>;
  addService: (service: Omit<ServiceItem, 'id'>, operationId?: string) => Promise<string>;
  updateService: (id: string, data: Partial<ServiceItem>) => Promise<void>;
  deleteService: (id: string) => Promise<void>;
  updateCompanyDetails: (details: Partial<CompanyDetails>) => Promise<CompanyDetails>;
  settingsDiagnostic: {
    projectId?: string | null;
    firestoreDatabaseId?: string | null;
    authUid?: string | null;
    collection?: string | null;
    documentId?: string | null;
    documentPath?: string | null;
    readErrorCode?: string | null;
    readErrorMessage?: string | null;
  } | null;
  getCustomerById: (id: string) => Customer | undefined;
  getInvoiceById: (id: string) => Invoice | undefined;
  getServiceById: (id: string) => ServiceItem | undefined;
}

export const BillingContext = createContext<BillingContextType | undefined>(undefined);

export const BillingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [activeCompanyId, setActiveCompanyId] = useState<string>(() => {
    try {
      const stored = localStorage.getItem('sjem_active_company_id');
      if (stored === 'mnts' || stored === 'sjem') return stored;
    } catch {
      // ignore
    }
    return 'sjem';
  });
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [isInvoicesLoading, setIsInvoicesLoading] = useState<boolean>(true);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [isQuotationsLoading, setIsQuotationsLoading] = useState<boolean>(true);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [isPaymentsLoading, setIsPaymentsLoading] = useState<boolean>(true);
  const [quotationsError, setQuotationsError] = useState<string | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [companyDetails, setCompanyDetails] = useState<CompanyDetails>(defaultSjemCompany);
  const [companyDocPath, setCompanyDocPath] = useState<string | null>(null);
  const [settingsDiagnostic, setSettingsDiagnostic] = useState<
    BillingContextType['settingsDiagnostic']
  >(null);
  const [isSettingsLoading, setIsSettingsLoading] = useState<boolean>(true);
  const [isServicesLoading, setIsServicesLoading] = useState<boolean>(true);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const invoiceCreateInFlight = useRef(new Map<string, Promise<string>>());
  const invoiceCreateCompleted = useRef(new Set<string>());
  const invoiceDeleteInFlight = useRef<Set<string>>(new Set());
  const paymentDeleteInFlight = useRef<Set<string>>(new Set());
  const customerCreateInFlight = useRef(new Map<string, Promise<string>>());
  const customerCreateCompleted = useRef(new Set<string>());
  const quotationCreateInFlight = useRef(new Map<string, Promise<string>>());
  const quotationCreateCompleted = useRef(new Set<string>());
  const quotationCreateInvocationCounts = useRef(new Map<string, number>());
  const quotationConversionInFlight = useRef(new Map<string, Promise<Invoice>>());
  const quotationConversionCompleted = useRef(new Map<string, Invoice>());
  const quotationConversionInvocationCounts = useRef(new Map<string, number>());
  const serviceCreateInFlight = useRef(new Map<string, Promise<string>>());
  const serviceCreateCompleted = useRef(new Set<string>());
  const isLoading = isSettingsLoading || isServicesLoading;

  // Safe company switcher with immediate state and listener cleanup
  const switchCompany = (companyId: string) => {
    const normalized = (companyId || 'sjem').toLowerCase().trim();
    if (normalized === activeCompanyId) return;

    try {
      localStorage.setItem('sjem_active_company_id', normalized);
    } catch {
      // ignore
    }

    // Immediately clear company-specific records to prevent cross-company data leakage
    setInvoices([]);
    setQuotations([]);
    setPayments([]);
    setIsInvoicesLoading(true);
    setIsQuotationsLoading(true);
    setIsPaymentsLoading(true);
    setQuotationsError(null);
    setIsSettingsLoading(true);
    setCompanyDocPath(null);
    setCompanyDetails(normalized === 'mnts' ? defaultMntsCompany : defaultSjemCompany);
    setActiveCompanyId(normalized);
  };

  const availableCompanies: Company[] = [
    {
      ...defaultSjemCompany,
      ...(activeCompanyId === 'sjem' ? companyDetails : {}),
      id: 'sjem',
      shortName: 'SJEM',
    },
    {
      ...defaultMntsCompany,
      ...(activeCompanyId === 'mnts' ? companyDetails : {}),
      id: 'mnts',
      shortName: 'MNTS',
    },
  ];

  const activeCompany: Company =
    availableCompanies.find((c) => c.id === activeCompanyId) || availableCompanies[0];

  // Shared Data Listeners: Customers & Services remain shared across companies
  useEffect(() => {
    if (!user) {
      setIsServicesLoading(false);
      return;
    }

    // Load Customers - shared across authenticated users
    const custQuery = query(collection(db, 'customers'));
    const unsubCustomers = onSnapshot(
      custQuery,
      (snapshot) => {
        const loadedCustomers: Customer[] = [];
        snapshot.forEach((doc) => {
          loadedCustomers.push({ id: doc.id, ...(doc.data() as Omit<Customer, 'id'>) });
        });
        setCustomers(loadedCustomers);
      },
      (err) => console.warn('Customers sync error:', err)
    );

    // Load Services - shared across authenticated users
    const srvQuery = query(collection(db, 'services'));
    const unsubServices = onSnapshot(
      srvQuery,
      (snapshot) => {
        const seenIds = new Set<string>();
        const loadedServices: ServiceItem[] = [];
        snapshot.forEach((doc) => {
          if (!seenIds.has(doc.id)) {
            seenIds.add(doc.id);
            loadedServices.push({ ...(doc.data() as Omit<ServiceItem, 'id'>), id: doc.id });
          }
        });
        setServices(loadedServices);
        setIsServicesLoading(false);
      },
      (err) => {
        console.warn('Services sync error:', err);
        setIsServicesLoading(false);
      }
    );

    return () => {
      unsubCustomers();
      unsubServices();
    };
  }, [user]);

  // Company-Scoped Listeners: Invoices, Quotations, and Company Profile
  useEffect(() => {
    if (!user) {
      setIsSettingsLoading(false);
      setIsInvoicesLoading(false);
      setIsQuotationsLoading(false);
      setIsPaymentsLoading(false);
      setQuotationsError(null);
      return;
    }

    const uid = user.uid;
    const diag = getFirebaseDiagnostics();
    const currentTargetCompany = activeCompanyId;

    // Track active unsubscribes for dynamic doc listeners
    let unsubCompanyProfile: (() => void) | null = null;
    let unsubCompanyDoc: (() => void) | null = null;
    let unsubSettings: (() => void) | null = null;

    const listenToCompanyProfile = (profileId: string) => {
      if (unsubCompanyProfile) unsubCompanyProfile();
      const profileRef = doc(db, 'companyProfiles', profileId);
      unsubCompanyProfile = onSnapshot(
        profileRef,
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as Partial<CompanyDetails>;
            const fallback = currentTargetCompany === 'mnts' ? defaultMntsCompany : defaultSjemCompany;
            const merged: CompanyDetails = { ...fallback };
            for (const key of Object.keys(fallback) as Array<keyof CompanyDetails>) {
              const val = data[key];
              if (val !== undefined) (merged as any)[key] = val;
            }
            if (Array.isArray(data.bankAccounts) && data.bankAccounts.length > 0) {
              merged.bankAccounts = data.bankAccounts;
            } else if (data.bankName || data.accountNumber || data.ifscCode) {
              merged.bankAccounts = getCompanyBankAccounts(data);
            }
            setCompanyDetails(merged);
            setCompanyDocPath(`companyProfiles/${profileId}`);
          }
          setIsSettingsLoading(false);
        },
        (err) => {
          console.error('[Settings Debug] companyProfiles onSnapshot error:', err);
          setSettingsError(err?.message || 'Failed to read companyProfiles from Firestore');
          setIsSettingsLoading(false);
        }
      );
    };

    const listenToCompanyDoc = (companyId: string) => {
      if (unsubCompanyDoc) unsubCompanyDoc();
      const compRef = doc(db, 'companies', companyId);
      unsubCompanyDoc = onSnapshot(
        compRef,
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as Partial<CompanyDetails>;
            const fallback = companyId === 'mnts' ? defaultMntsCompany : defaultSjemCompany;
            const merged: CompanyDetails = { ...fallback };
            for (const key of Object.keys(fallback) as Array<keyof CompanyDetails>) {
              const val = data[key];
              if (val !== undefined) (merged as any)[key] = val;
            }
            if (Array.isArray(data.bankAccounts) && data.bankAccounts.length > 0) {
              merged.bankAccounts = data.bankAccounts;
            } else if (data.bankName || data.accountNumber || data.ifscCode) {
              merged.bankAccounts = getCompanyBankAccounts(data);
            }
            setCompanyDetails(merged);
            setCompanyDocPath(`companies/${companyId}`);
          }
          setIsSettingsLoading(false);
        },
        (err) => {
          console.error('[Settings Debug] companies onSnapshot error:', err);
          setIsSettingsLoading(false);
        }
      );
    };

    // Load Company Settings for active company
    (async () => {
      try {
        if (currentTargetCompany === 'mnts') {
          // 1. Check companies/mnts doc
          try {
            const mntsRef = doc(db, 'companies', 'mnts');
            const mntsSnap = await getDoc(mntsRef);
            if (mntsSnap.exists()) {
              listenToCompanyDoc('mnts');
              return;
            }
          } catch (compErr) {
            console.warn('[Settings Debug] Error checking companies/mnts:', compErr);
          }

          // 2. Check companyProfiles/mnts doc
          try {
            const mntsProfileRef = doc(db, 'companyProfiles', 'mnts');
            const mntsProfileSnap = await getDoc(mntsProfileRef);
            if (mntsProfileSnap.exists()) {
              listenToCompanyProfile('mnts');
              return;
            }
          } catch (profErr) {
            console.warn('[Settings Debug] Error checking companyProfiles/mnts:', profErr);
          }

          // 3. Fallback to default MNTS company
          setCompanyDetails(defaultMntsCompany);
          setCompanyDocPath('companies/mnts');
          setSettingsDiagnostic({
            projectId: diag.projectId,
            firestoreDatabaseId: diag.firestoreDatabaseId,
            authUid: user.uid,
            collection: 'companies',
            documentId: 'mnts',
            documentPath: 'companies/mnts',
            readErrorCode: null,
            readErrorMessage: null,
          });
          setIsSettingsLoading(false);
          return;
        }

        // Active company is SJEM
        // 1. Check companies/sjem doc
        try {
          const sjemCompanyRef = doc(db, 'companies', 'sjem');
          const sjemSnap = await getDoc(sjemCompanyRef);
          if (sjemSnap.exists()) {
            listenToCompanyDoc('sjem');
            return;
          }
        } catch (sjemCompErr) {
          console.warn('[Settings Debug] Error checking companies/sjem:', sjemCompErr);
        }

        // 2. Check authoritative companyProfiles collection for SJEM
        try {
          const profilesSnapshot = await getDocs(collection(db, 'companyProfiles'));
          if (!profilesSnapshot.empty) {
            const first = profilesSnapshot.docs[0];
            setSettingsDiagnostic({
              projectId: diag.projectId,
              firestoreDatabaseId: diag.firestoreDatabaseId,
              authUid: user.uid,
              collection: 'companyProfiles',
              documentId: first.id,
              documentPath: `companyProfiles/${first.id}`,
              readErrorCode: null,
              readErrorMessage: null,
            });
            listenToCompanyProfile(first.id);
            return;
          }
        } catch (profErr) {
          console.warn('[Settings Debug] Error checking companyProfiles for SJEM:', profErr);
        }

        // 3. Fallback to legacy settings/{uid} for SJEM
        const settingsRef = doc(db, 'settings', uid);
        setCompanyDocPath(`settings/${uid}`);
        unsubSettings = onSnapshot(
          settingsRef,
          (snapshot) => {
            if (snapshot.exists()) {
              const firestoreData = snapshot.data() as Partial<CompanyDetails>;
              const merged: CompanyDetails = { ...defaultSjemCompany };
              for (const key of Object.keys(defaultSjemCompany) as Array<keyof CompanyDetails>) {
                const val = firestoreData[key];
                if (val !== undefined) (merged as any)[key] = val;
              }
              if (Array.isArray(firestoreData.bankAccounts) && firestoreData.bankAccounts.length > 0) {
                merged.bankAccounts = firestoreData.bankAccounts;
              } else if (firestoreData.bankName || firestoreData.accountNumber || firestoreData.ifscCode) {
                merged.bankAccounts = getCompanyBankAccounts(firestoreData);
              }
              setCompanyDetails(merged);
              setCompanyDocPath(`settings/${uid}`);
            } else {
              setCompanyDetails(defaultSjemCompany);
              setCompanyDocPath(null);
              setIsSettingsLoading(false);
            }
          },
          (err) => {
            console.error('[Settings Debug] settings onSnapshot error:', err);
            setSettingsError(err?.message || 'Failed to read settings from Firestore');
            setIsSettingsLoading(false);
          }
        );
      } catch (e: any) {
        console.error('[Settings Debug] Error in company settings loader:', e);
        setCompanyDetails(currentTargetCompany === 'mnts' ? defaultMntsCompany : defaultSjemCompany);
        setCompanyDocPath(currentTargetCompany === 'mnts' ? 'companies/mnts' : 'companies/sjem');
        setIsSettingsLoading(false);
      }
    })();

    // Load Invoices scoped strictly to active companyId
    const invQuery = query(
      collection(db, 'invoices'),
      where('companyId', '==', currentTargetCompany)
    );
    const unsubInvoices = onSnapshot(
      invQuery,
      (snapshot) => {
        const loadedInvoices: Invoice[] = [];
        snapshot.forEach((doc) => {
          loadedInvoices.push({ id: doc.id, ...(doc.data() as Omit<Invoice, 'id'>) });
        });

        // For SJEM: safely merge unmigrated legacy invoice if not already returned by scoped query
        if (currentTargetCompany === 'sjem') {
          const legacyInvId = 'inv-mvm36scw-a5e3b008-26ca-425a-b93e-b50880df39a6';
          if (!loadedInvoices.some((inv) => inv.id === legacyInvId)) {
            getDoc(doc(db, 'invoices', legacyInvId)).then((snap) => {
              if (snap.exists()) {
                const data = snap.data() as Invoice;
                if (!data.companyId || data.companyId === 'sjem') {
                  setInvoices((prev) => {
                    if (prev.some((inv) => inv.id === legacyInvId)) return prev;
                    return [...prev, { ...data, id: snap.id, companyId: 'sjem' }];
                  });
                }
              }
            }).catch(() => {});
          }
        }

        setInvoices(loadedInvoices);
        setIsInvoicesLoading(false);
      },
      (err) => {
        console.warn('Invoices sync error:', err);
        setIsInvoicesLoading(false);
      }
    );

    // Load Quotations scoped strictly to active companyId and user
    const quotationQuery = query(
      collection(db, 'quotations'),
      where('companyId', '==', currentTargetCompany),
      where('userId', '==', uid)
    );
    const unsubQuotations = onSnapshot(
      quotationQuery,
      (snapshot) => {
        const loadedQuotations: Quotation[] = [];
        snapshot.forEach((quotationDoc) => {
          loadedQuotations.push({ id: quotationDoc.id, ...(quotationDoc.data() as Omit<Quotation, 'id'>) });
        });

        // For SJEM: safely merge unmigrated legacy quotation if not already returned by scoped query
        if (currentTargetCompany === 'sjem') {
          const legacyQtnId = 'qtn-mvm6ocu7-5811cb56-af5b-4f0d-9370-c54651585d1f';
          if (!loadedQuotations.some((q) => q.id === legacyQtnId)) {
            getDoc(doc(db, 'quotations', legacyQtnId)).then((snap) => {
              if (snap.exists()) {
                const data = snap.data() as Quotation;
                if (!data.companyId || data.companyId === 'sjem') {
                  setQuotations((prev) => {
                    if (prev.some((q) => q.id === legacyQtnId)) return prev;
                    return [...prev, { ...data, id: snap.id, companyId: 'sjem' }];
                  });
                }
              }
            }).catch(() => {});
          }
        }

        setQuotations(loadedQuotations);
        setQuotationsError(null);
        setIsQuotationsLoading(false);
      },
      (err) => {
        console.warn('Quotations sync error:', err);
        setQuotationsError('Unable to load quotations. Please try again.');
        setIsQuotationsLoading(false);
      }
    );

    // Load Payments scoped strictly to active companyId
    const paymentsQuery = query(
      collection(db, 'payments'),
      where('companyId', '==', currentTargetCompany)
    );
    const unsubPayments = onSnapshot(
      paymentsQuery,
      (snapshot) => {
        const loadedPayments: Payment[] = [];
        snapshot.forEach((pDoc) => {
          loadedPayments.push({ id: pDoc.id, ...(pDoc.data() as Omit<Payment, 'id'>) });
        });
        setPayments(loadedPayments);
        setIsPaymentsLoading(false);
      },
      (err) => {
        console.warn('Payments sync error:', err);
        setIsPaymentsLoading(false);
      }
    );

    return () => {
      if (typeof unsubSettings === 'function') unsubSettings();
      if (unsubCompanyProfile) unsubCompanyProfile();
      if (unsubCompanyDoc) unsubCompanyDoc();
      unsubInvoices();
      unsubQuotations();
      unsubPayments();
    };
  }, [user, activeCompanyId]);


  // Actions
    const addInvoice = async (invoiceData: Omit<Invoice, 'id'>, operationId?: string): Promise<string> => {
      const id = operationId || createDocumentId('inv');
      if (invoiceCreateCompleted.current.has(id)) return id;
      const existingOperation = invoiceCreateInFlight.current.get(id);
      if (existingOperation) return existingOperation;

      const writeOperation = (async () => {
        if (!user) throw new Error('Authentication required');
        const snapshot = { ...(invoiceData.companySnapshot || filterCompanySnapshot(companyDetails)) };
        if (invoiceData.bankAccountSnapshot) {
          snapshot.bankName = invoiceData.bankAccountSnapshot.bankName || snapshot.bankName;
          snapshot.accountNumber = invoiceData.bankAccountSnapshot.accountNumber || snapshot.accountNumber;
          snapshot.ifscCode = invoiceData.bankAccountSnapshot.ifscCode || snapshot.ifscCode;
          snapshot.branch = invoiceData.bankAccountSnapshot.branch || snapshot.branch;
          if (invoiceData.bankAccountSnapshot.upiId) {
            snapshot.upiId = invoiceData.bankAccountSnapshot.upiId;
          }
        }
        const newInvoice: Invoice = {
          ...invoiceData,
          id,
          companyId: invoiceData.companyId || activeCompanyId,
          companySnapshot: snapshot,
          // Keep existing userId metadata but do not use it for scoping shared data.
          userId: user.uid,
          createdAt: new Date().toISOString(),
        };

        const sanitize = (obj: any): any => {
          if (obj === undefined || obj === null) return null;
          if (Array.isArray(obj)) return obj.map(sanitize);
          if (typeof obj === 'object') {
            return Object.fromEntries(Object.entries(obj).map(([key, value]) => [key, sanitize(value)]));
          }
          return obj;
        };

        try {
          if (import.meta.env.DEV) {
            console.log('[FIRESTORE WRITE DEBUG]', {
              operationId: id,
              collection: 'invoices',
              documentPath: `invoices/${id}`,
              documentId: id,
            });
          }
          await setDoc(doc(db, 'invoices', id), sanitize(newInvoice));
          if (import.meta.env.DEV) {
            console.log('[FIRESTORE SUCCESS DEBUG]', { operationId: id, documentPath: `invoices/${id}` });
          }
          setInvoices((prev) => (
            prev.some((invoice) => invoice.id === id)
              ? prev.map((invoice) => invoice.id === id ? newInvoice : invoice)
              : [newInvoice, ...prev]
          ));
          return id;
        } catch (err: any) {
          console.error('[FIRESTORE ERROR DEBUG]', {
            operationId: id,
            documentPath: `invoices/${id}`,
            firebaseErrorCode: err?.code || null,
            firebaseErrorMessage: err?.message || String(err),
          });
          throw err;
        }
      })();

      invoiceCreateInFlight.current.set(id, writeOperation);
      try {
        const createdId = await writeOperation;
        invoiceCreateCompleted.current.add(id);
        return createdId;
      } finally {
        invoiceCreateInFlight.current.delete(id);
      }
    };

  const updateInvoice = async (id: string, data: Partial<Invoice>): Promise<void> => {
    if (!user) throw new Error('Authentication required');
    const existingInvoice = invoices.find((invoice) => invoice.id === id);
    const { id: _documentId, invoiceNumber: _invoiceNumber, createdAt: _createdAt, userId: _userId, ...editableData } = data;
    const updatedAt = new Date().toISOString();

    if (data.bankAccountSnapshot) {
      const snap = { ...(data.companySnapshot || existingInvoice?.companySnapshot || {}) };
      snap.bankName = data.bankAccountSnapshot.bankName || snap.bankName;
      snap.accountNumber = data.bankAccountSnapshot.accountNumber || snap.accountNumber;
      snap.ifscCode = data.bankAccountSnapshot.ifscCode || snap.ifscCode;
      snap.branch = data.bankAccountSnapshot.branch || snap.branch;
      if (data.bankAccountSnapshot.upiId) {
        snap.upiId = data.bankAccountSnapshot.upiId;
      }
      (editableData as any).companySnapshot = snap;
    }
    const sanitize = (value: any): any => {
      if (value === undefined || value === null) return null;
      if (Array.isArray(value)) return value.map(sanitize);
      if (typeof value === 'object') {
        return Object.fromEntries(Object.entries(value).map(([key, nestedValue]) => [key, sanitize(nestedValue)]));
      }
      return value;
    };
    const sanitizedData = sanitize({ ...editableData, updatedAt });
    try {
      await updateDoc(doc(db, 'invoices', id), sanitizedData);
      setInvoices((prev) => prev.map((inv) => (inv.id === id ? { ...inv, ...sanitizedData } : inv)));
    } catch (err: any) {
      if (import.meta.env.DEV) {
        console.error('Failed to update invoice in Firestore:', {
          invoiceId: id,
          invoiceNumber: existingInvoice?.invoiceNumber || data.invoiceNumber || null,
          code: err?.code || null,
          message: err?.message || String(err),
        });
      }
      throw err;
    }
  };

  const getInvoiceDeletionPreview = (invoiceId: string): InvoiceDeletionPreview => {
    const targetInvoice = invoices.find((inv) => inv.id === invoiceId);
    return computeInvoiceDeletionPreview({
      invoiceId,
      invoice: targetInvoice,
      payments,
    });
  };

  const voidInvoice = async (invoiceId: string, reason?: string): Promise<void> => {
    if (!user) throw new Error('Authentication required');
    const targetInvoice = invoices.find((inv) => inv.id === invoiceId);
    const invoiceRef = doc(db, 'invoices', invoiceId);
    const companyId = targetInvoice?.companyId;

    // Retrieve active payments linked to this invoice
    const activeLinkedPayments = payments.filter(
      (p) => p.invoiceId === invoiceId && (!companyId || p.companyId === companyId) && p.status !== 'voided' && !p.voidedAt
    );

    const { invoicePayload, paymentPayload } = prepareInvoiceVoidPayloads({
      userUid: user.uid,
      reason,
    });

    const batch = writeBatch(db);
    batch.update(invoiceRef, invoicePayload);
    for (const payment of activeLinkedPayments) {
      batch.update(doc(db, 'payments', payment.id), paymentPayload);
    }
    await batch.commit();

    setInvoices((prev) =>
      prev.map((inv) => (inv.id === invoiceId ? { ...inv, ...invoicePayload } : inv))
    );
    if (activeLinkedPayments.length > 0) {
      const activeIds = new Set(activeLinkedPayments.map((p) => p.id));
      setPayments((prev) =>
        prev.map((p) => (activeIds.has(p.id) ? { ...p, ...paymentPayload } : p))
      );
    }
  };

  const deleteInvoice = async (
    id: string
  ): Promise<{ deletedInvoiceId: string; deletedVoidedPaymentIds: string[] }> => {
    if (!user) throw new Error('Authentication required');
    if (invoiceDeleteInFlight.current.has(id)) {
      throw new Error(`Invoice deletion already in progress for invoice "${id}".`);
    }
    invoiceDeleteInFlight.current.add(id);

    try {
      const targetInvoice = invoices.find((inv) => inv.id === id);
      const invoiceRef = doc(db, 'invoices', id);

      // Collect authoritative payment documents from Firestore and local cache
      const paymentMap = new Map<string, Payment>();
      try {
        const paymentsRef = collection(db, 'payments');
        const paymentsQuery = query(paymentsRef, where('invoiceId', '==', id));
        const querySnap = await getDocs(paymentsQuery);
        for (const docSnap of querySnap.docs) {
          paymentMap.set(docSnap.id, { id: docSnap.id, ...(docSnap.data() as any) });
        }
      } catch (queryErr) {
        if (import.meta.env.DEV) {
          console.warn('[deleteInvoice] Firestore payments query fallback to local cache:', queryErr);
        }
      }

      for (const p of payments) {
        if (p.invoiceId === id && !paymentMap.has(p.id)) {
          paymentMap.set(p.id, p);
        }
      }

      const companyId = targetInvoice?.companyId;
      // Filter linked payments with company separation
      const linkedPayments = Array.from(paymentMap.values()).filter(
        (p) => p.invoiceId === id && (!companyId || p.companyId === companyId)
      );

      // Check for active payments - block deletion strictly if any active payment exists
      const activePayments = linkedPayments.filter((p) => p.status !== 'voided' && !p.voidedAt);
      if (activePayments.length > 0) {
        throw new Error(
          `Cannot delete invoice "${id}": It has ${activePayments.length} ACTIVE payment record(s) linked to it. Invoices with active payments cannot be deleted. Please resolve or void those payments first.`
        );
      }

      // Collect VOID payment records to delete
      const voidedPayments = linkedPayments.filter((p) => p.status === 'voided' || Boolean(p.voidedAt));
      const voidedPaymentIds = voidedPayments.map((p) => p.id);

      // Batch delete voided payments in chunks of <= 400 operations, deleting the invoice document in the final batch
      if (voidedPaymentIds.length === 0) {
        await deleteDoc(invoiceRef);
      } else {
        const chunks = chunkArray(voidedPaymentIds, 400);
        for (let i = 0; i < chunks.length; i++) {
          const chunk = chunks[i];
          const isLastChunk = i === chunks.length - 1;
          const batch = writeBatch(db);
          for (const pId of chunk) {
            batch.delete(doc(db, 'payments', pId));
          }
          if (isLastChunk) {
            batch.delete(invoiceRef);
          }
          await batch.commit();
        }
      }

      // Clean up local BillingContext state
      const deletedPaymentIdSet = new Set(voidedPaymentIds);
      setInvoices((prev) => prev.filter((inv) => inv.id !== id));
      setPayments((prev) => prev.filter((p) => !deletedPaymentIdSet.has(p.id)));

      if (import.meta.env.DEV) {
        console.info('[Invoice Deletion with Linked VOID Cleanup]', {
          invoiceId: id,
          invoiceNumber: targetInvoice?.invoiceNumber || id,
          companyId,
          deletedVoidedPaymentsCount: voidedPaymentIds.length,
          deletedVoidedPaymentIds: voidedPaymentIds,
          deletedBy: user.uid,
          timestamp: new Date().toISOString(),
        });
      }

      return {
        deletedInvoiceId: id,
        deletedVoidedPaymentIds: voidedPaymentIds,
      };
    } catch (err: any) {
      console.error('Failed to delete invoice and linked VOID payments:', err?.code || '', err?.message || String(err));
      throw err;
    } finally {
      invoiceDeleteInFlight.current.delete(id);
    }
  };

  const addQuotation = async (quotationData: NewQuotationData, operationIdParam?: string): Promise<string> => {
    if (!user) throw new Error('Authentication required');
    const operationId = operationIdParam || createDocumentId('qtn');
    const invocationCount = (quotationCreateInvocationCounts.current.get(operationId) || 0) + 1;
    quotationCreateInvocationCounts.current.set(operationId, invocationCount);
    if (import.meta.env.DEV) {
      console.log('[Quotation Create]', {
        collection: 'quotations',
        contextInvocationCount: invocationCount,
        inFlight: quotationCreateInFlight.current.has(operationId),
        alreadyCompleted: quotationCreateCompleted.current.has(operationId),
      });
    }
    if (quotationCreateCompleted.current.has(operationId)) return operationId;
    const pendingOperation = quotationCreateInFlight.current.get(operationId);
    if (pendingOperation) return pendingOperation;

    const sanitizedCustomer = filterQuotationCustomer(quotationData.customer);
    const sanitizedCompanySnapshot = filterCompanySnapshot(
      quotationData.companySnapshot || companyDetails
    );
    const sanitizedItems = Array.isArray(quotationData.items)
      ? quotationData.items.map((item) => filterQuotationItem(item))
      : quotationData.items;

    const newQuotation: Quotation = {
      ...quotationData,
      companyId: quotationData.companyId || activeCompanyId,
      customer: sanitizedCustomer,
      companySnapshot: sanitizedCompanySnapshot,
      items: sanitizedItems,
      id: operationId,
      userId: user.uid,
      createdBy: user.uid,
      updatedBy: user.uid,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const documentPath = `quotations/${operationId}`;

    const writeOperation = (async () => {
      try {
        const sanitizedQuotation = sanitizeFirestoreData(newQuotation);
        if (import.meta.env.DEV) {
          const authenticatedUid = auth?.currentUser?.uid ?? null;
          const failedConditions = validateQuotationCreatePayload(
            sanitizedQuotation,
            operationId,
            authenticatedUid,
          );
          const customerPayload = sanitizedQuotation.customer;
          const companySnapshotPayload = sanitizedQuotation.companySnapshot;
          const itemsPayload = sanitizedQuotation.items;
          console.info('[Quotation Create] Firestore rule preflight', {
            documentPath: 'quotations/{quotationId}',
            payloadFieldCount: Object.keys(sanitizedQuotation).length,
            customerFieldCount: customerPayload && typeof customerPayload === 'object'
              ? Object.keys(customerPayload).length
              : 0,
            companySnapshotFieldCount: companySnapshotPayload && typeof companySnapshotPayload === 'object'
              ? Object.keys(companySnapshotPayload).length
              : 0,
            itemCount: Array.isArray(itemsPayload) ? itemsPayload.length : null,
            ownershipMatches: {
              userId: authenticatedUid !== null && sanitizedQuotation.userId === authenticatedUid,
              createdBy: authenticatedUid !== null && sanitizedQuotation.createdBy === authenticatedUid,
              updatedBy: authenticatedUid !== null && sanitizedQuotation.updatedBy === authenticatedUid,
            },
            passed: failedConditions.length === 0,
            failedConditions,
          });
          if (failedConditions.length > 0) {
            throw new QuotationRuleValidationError(failedConditions);
          }
        }
        if (import.meta.env.DEV) {
          console.info('[Quotation Firestore WRITE]', {
            collection: 'quotations',
            documentPath: 'quotations/{quotationId}',
          });
        }
        await setDoc(doc(db, 'quotations', operationId), sanitizedQuotation);
        if (import.meta.env.DEV) console.log('[Quotation Success]', { operationId, documentPath });
        setQuotations((prev) => (
          prev.some((quotation) => quotation.id === operationId)
            ? prev.map((quotation) => quotation.id === operationId ? newQuotation : quotation)
            : [...prev, newQuotation]
        ));
        return operationId;
      } catch (err: unknown) {
        const firebaseError = err as { code?: string; message?: string };
        if (import.meta.env.DEV) {
          console.error('[Quotation Create] Firebase error code', firebaseError?.code || null);
          console.error('[Quotation Create] Firebase error message', firebaseError?.message || String(err));
        }
        console.error('[Quotation Error]', {
          operationId,
          documentPath,
          code: firebaseError?.code || null,
          message: firebaseError?.message || String(err),
        });
        throw err;
      }
    })();

    quotationCreateInFlight.current.set(operationId, writeOperation);
    try {
      const createdId = await writeOperation;
      quotationCreateCompleted.current.add(operationId);
      return createdId;
    } finally {
      quotationCreateInFlight.current.delete(operationId);
    }
  };

  const updateQuotation = async (id: string, data: Partial<Quotation>): Promise<void> => {
    if (!user) throw new Error('Authentication required');
    const existingQuotation = quotations.find((quotation) => quotation.id === id);
    if (existingQuotation?.status === 'CONVERTED') {
      throw new Error('Converted quotations cannot be edited');
    }
    if (data.status && data.status !== 'CONVERTED' && existingQuotation &&
      !canTransitionQuotationStatus(existingQuotation.status, data.status)) {
      throw new Error(`Invalid quotation status transition: ${existingQuotation.status} -> ${data.status}`);
    }
    if (data.status === 'CONVERTED') {
      throw new Error('Use the conversion transaction to mark a quotation as converted');
    }
    const {
      id: _id,
      userId: _userId,
      createdBy: _createdBy,
      createdAt: _createdAt,
      quotationNumber: _quotationNumber,
      ...editableData
    } = data;
    const sanitizedUpdateData: Partial<Quotation> = { ...editableData };
    if (sanitizedUpdateData.customer) {
      sanitizedUpdateData.customer = filterQuotationCustomer(sanitizedUpdateData.customer);
    }
    if (sanitizedUpdateData.companySnapshot) {
      sanitizedUpdateData.companySnapshot = filterCompanySnapshot(sanitizedUpdateData.companySnapshot);
    }
    if (Array.isArray(sanitizedUpdateData.items)) {
      sanitizedUpdateData.items = sanitizedUpdateData.items.map((item) => filterQuotationItem(item));
    }
    const sanitizedData = sanitizeFirestoreData({
      ...sanitizedUpdateData,
      updatedAt: new Date().toISOString(),
      updatedBy: user.uid,
    });

    try {
      await updateDoc(doc(db, 'quotations', id), sanitizedData);
      setQuotations((prev) => prev.map((quotation) => (
        quotation.id === id ? { ...quotation, ...sanitizedData } : quotation
      )));
    } catch (err: unknown) {
      const firebaseError = err as { code?: string; message?: string };
      console.error('Failed to update quotation:', firebaseError.code || '', firebaseError.message || String(err));
      throw err;
    }
  };

  const deleteQuotation = async (id: string): Promise<void> => {
    if (!user) throw new Error('Authentication required');
    try {
      await deleteDoc(doc(db, 'quotations', id));
      setQuotations((prev) => prev.filter((quotation) => quotation.id !== id));
    } catch (err: unknown) {
      const firebaseError = err as { code?: string; message?: string };
      console.error('Failed to delete quotation:', firebaseError.code || '', firebaseError.message || String(err));
      throw err;
    }
  };

  const convertQuotationToInvoice = async (
    quotationId: string,
    operationIdParam?: string,
    invoiceNumberParam?: string
  ): Promise<Invoice & { invoiceId?: string }> => {
    if (!user) throw new Error('Authentication required');
    const operationId = operationIdParam || createDocumentId('inv');
    const invoiceNumber = invoiceNumberParam || await allocateDocumentNumber('invoice', activeCompanyId, getTodayDateString());
    const invocationCount = (quotationConversionInvocationCounts.current.get(quotationId) || 0) + 1;
    quotationConversionInvocationCounts.current.set(quotationId, invocationCount);
    if (import.meta.env.DEV) {
      console.log('[Quotation Convert]', {
        quotationId,
        operationId,
        invoiceNumber,
        timestamp: new Date().toISOString(),
        invocationCount,
        inFlight: quotationConversionInFlight.current.has(quotationId),
        alreadyCompleted: quotationConversionCompleted.current.has(quotationId),
      });
    }
    const completedConversion = quotationConversionCompleted.current.get(quotationId);
    if (completedConversion) return completedConversion;
    const pendingConversion = quotationConversionInFlight.current.get(quotationId);
    if (pendingConversion) return pendingConversion;

    const conversionOperation = (async () => {
      const quotationRef = doc(db, 'quotations', quotationId);
      const invoiceRef = doc(db, 'invoices', operationId);
      const convertedAt = new Date().toISOString();

      if (import.meta.env.DEV) {
        console.log('[Quotation Firestore WRITE]', {
          operationId,
          quotationPath: `quotations/${quotationId}`,
          invoicePath: `invoices/${operationId}`,
          invoiceNumber,
        });
      }
      try {
      const invoice = await runTransaction(db, async (transaction) => {
        const quotationSnapshot = await transaction.get(quotationRef);
        if (!quotationSnapshot.exists()) throw new Error('Quotation not found');
        const quotation = { id: quotationSnapshot.id, ...quotationSnapshot.data() } as Quotation;
        const quotationCompany = quotation.companyId || 'sjem';
        const isOwnerOrCompanyMember = quotation.userId === user.uid || quotationCompany === activeCompanyId;
        if (!isOwnerOrCompanyMember) throw new Error('Not authorized to convert this quotation: User/company mismatch.');

        const existingConvertedInvoiceId = quotation.convertedToInvoiceId || quotation.convertedInvoiceId;
        if (quotation.status === 'CONVERTED' || existingConvertedInvoiceId) {
          if (!existingConvertedInvoiceId) throw new Error('Converted quotation is missing its invoice reference');
          const existingInvoiceSnapshot = await transaction.get(doc(db, 'invoices', existingConvertedInvoiceId));
          if (!existingInvoiceSnapshot.exists()) throw new Error('The converted invoice could not be found');
          return { id: existingInvoiceSnapshot.id, ...existingInvoiceSnapshot.data() } as Invoice;
        }

        const dueDays = companyDetails.defaultDueDays ?? 15;
        const dueDateValue = new Date();
        dueDateValue.setDate(dueDateValue.getDate() + dueDays);
        const dueDate = dueDays
          ? `${dueDateValue.getFullYear()}-${String(dueDateValue.getMonth() + 1).padStart(2, '0')}-${String(dueDateValue.getDate()).padStart(2, '0')}`
          : undefined;
        const taxableAmount = quotation.totalTaxableAmount;
        const createdCompanySnapshot = quotation.companySnapshot || filterCompanySnapshot(companyDetails);
        const defaultBank = getDefaultBankAccount(companyDetails);
        const bankAccountSnapshot = createBankAccountSnapshot(defaultBank, createdCompanySnapshot || companyDetails);

        if (bankAccountSnapshot) {
          createdCompanySnapshot.bankName = bankAccountSnapshot.bankName || createdCompanySnapshot.bankName;
          createdCompanySnapshot.accountNumber = bankAccountSnapshot.accountNumber || createdCompanySnapshot.accountNumber;
          createdCompanySnapshot.ifscCode = bankAccountSnapshot.ifscCode || createdCompanySnapshot.ifscCode;
          createdCompanySnapshot.branch = bankAccountSnapshot.branch || createdCompanySnapshot.branch;
          if (bankAccountSnapshot.upiId) {
            createdCompanySnapshot.upiId = bankAccountSnapshot.upiId;
          }
        }

        const createdInvoice: Invoice = {
          id: operationId,
          userId: user.uid,
          createdBy: user.uid,
          companyId: quotation.companyId || activeCompanyId,
          companySnapshot: createdCompanySnapshot,
          bankAccountId: defaultBank?.id,
          bankAccountSnapshot,
          sourceQuotationId: quotation.id,
          invoiceNumber,
          invoiceDate: getTodayDateString(),
          dueDate,
          customerId: quotation.customerId || quotation.customer?.id || '',
          customer: quotation.customer,
          placeOfSupply: quotation.placeOfSupply,
          placeOfSupplyCode: quotation.placeOfSupplyCode,
          isInterState: quotation.placeOfSupplyCode !== (createdCompanySnapshot?.stateCode || companyDetails.stateCode),
          vehicleNumber: quotation.vehicleNumber,
          siteLocation: quotation.siteLocation,
          workOrderNumber: quotation.workOrderNumber,
          items: quotation.items,
          taxableAmount,
          cgstAmount: quotation.cgst,
          sgstAmount: quotation.sgst,
          igstAmount: quotation.igst,
          totalGstAmount: quotation.totalGst,
          roundOff: quotation.roundOff,
          grandTotal: quotation.grandTotal,
          amountInWords: numberToWords(quotation.grandTotal),
          status: 'pending',
          notes: quotation.notes,
          terms: companyDetails.invoiceTerms || quotation.termsAndConditions || companyDetails.termsAndConditions,
          createdAt: convertedAt,
        };

        transaction.set(invoiceRef, sanitizeFirestoreData(createdInvoice));
        transaction.update(quotationRef, sanitizeFirestoreData({
          status: 'CONVERTED',
          convertedToInvoiceId: operationId,
          convertedToInvoiceNumber: invoiceNumber,
          convertedAt,
          updatedAt: convertedAt,
          updatedBy: user.uid,
        }));
        return createdInvoice;
      });

      if (import.meta.env.DEV) {
        console.log('[Quotation Success]', {
          operationId,
          quotationPath: `quotations/${quotationId}`,
          invoicePath: `invoices/${invoice.id}`,
          invoiceNumber: invoice.invoiceNumber,
        });
      }

      setInvoices((prev) => (
        prev.some((existingInvoice) => existingInvoice.id === invoice.id)
          ? prev.map((existingInvoice) => existingInvoice.id === invoice.id ? invoice : existingInvoice)
          : [invoice, ...prev]
      ));
      setQuotations((prev) => prev.map((quotation) => (
        quotation.id === quotationId
          ? {
              ...quotation,
              status: 'CONVERTED',
              convertedToInvoiceId: invoice.id,
              convertedToInvoiceNumber: invoice.invoiceNumber,
              convertedAt: quotation.convertedAt || convertedAt,
              updatedAt: quotation.updatedAt || convertedAt,
              updatedBy: user.uid,
            }
          : quotation
      )));
      return invoice;
      } catch (error: unknown) {
        const firebaseError = error as { code?: string; message?: string };
        console.error('[Quotation Error]', {
          operationId,
          quotationPath: `quotations/${quotationId}`,
          invoicePath: `invoices/${operationId}`,
          code: firebaseError.code || null,
          message: firebaseError.message || String(error),
        });
        throw error;
      }
    })();

    quotationConversionInFlight.current.set(quotationId, conversionOperation);
    try {
      const invoice = await conversionOperation;
      quotationConversionCompleted.current.set(quotationId, invoice);
      return invoice;
    } finally {
      quotationConversionInFlight.current.delete(quotationId);
    }
  };

    const addCustomer = async (customerData: Omit<Customer, 'id'>, operationId?: string): Promise<string> => {
      const id = operationId || createDocumentId('cust');
      if (customerCreateCompleted.current.has(id)) return id;
      const existingOperation = customerCreateInFlight.current.get(id);
      if (existingOperation) return existingOperation;

      const writeOperation = (async () => {
        if (!user) throw new Error('Authentication required');
        const targetCompanyId = customerData.companyId || activeCompanyId || 'mnts';
        const newCustomer: Customer = {
          ...customerData,
          companyId: targetCompanyId,
          id,
          // Preserve creator metadata but customers are shared across authenticated users.
          userId: user.uid,
          createdAt: new Date().toISOString(),
        };

        try {
          if (import.meta.env.DEV) {
            console.log('[FIRESTORE WRITE DEBUG]', {
              operationId: id,
              collection: 'customers',
              documentPath: `customers/${id}`,
              documentId: id,
              companyId: targetCompanyId,
            });
          }
          const sanitizedCustomer = sanitizeFirestoreData(newCustomer);
          await setDoc(doc(db, 'customers', id), sanitizedCustomer);
          if (import.meta.env.DEV) {
            console.log('[FIRESTORE SUCCESS DEBUG]', { operationId: id, documentPath: `customers/${id}` });
          }
          setCustomers((prev) => (
            prev.some((customer) => customer.id === id)
              ? prev.map((customer) => customer.id === id ? newCustomer : customer)
              : [newCustomer, ...prev]
          ));
          return id;
        } catch (err: any) {
          console.error('[FIRESTORE ERROR DEBUG]', {
            operationId: id,
            documentPath: `customers/${id}`,
            firebaseErrorCode: err?.code || null,
            firebaseErrorMessage: err?.message || String(err),
          });
          throw err;
        }
      })();

      customerCreateInFlight.current.set(id, writeOperation);
      try {
        const createdId = await writeOperation;
        customerCreateCompleted.current.add(id);
        return createdId;
      } finally {
        customerCreateInFlight.current.delete(id);
      }
    };

  const updateCustomer = async (id: string, data: Partial<Customer>): Promise<void> => {
    if (!user) throw new Error('Authentication required');
    try {
      const sanitized = sanitizeFirestoreData({ ...data, userId: user.uid });
      await updateDoc(doc(db, 'customers', id), sanitized);
      setCustomers((prev) => prev.map((c) => (c.id === id ? { ...c, ...data } : c)));
    } catch (err: any) {
      console.error('Failed to update customer in Firestore:', err?.code || '', err?.message || String(err));
      throw err;
    }
  };

  const deleteCustomer = async (id: string): Promise<void> => {
    if (!user) throw new Error('Authentication required');
    try {
      await deleteDoc(doc(db, 'customers', id));
      setCustomers((prev) => prev.filter((c) => c.id !== id));
    } catch (err: any) {
      console.error('Failed to delete customer from Firestore:', err?.code || '', err?.message || String(err));
      throw err;
    }
  };

  const addService = async (
    serviceData: Omit<ServiceItem, 'id'>,
    operationId?: string
  ): Promise<string> => {
    const id = operationId || createDocumentId('srv');
    if (serviceCreateCompleted.current.has(id)) return id;
    const existingOperation = serviceCreateInFlight.current.get(id);
    if (existingOperation) return existingOperation;

    const writeOperation = (async () => {
      if (!user) throw new Error('Authentication required');
      const newService: ServiceItem = {
        ...serviceData,
        description: serviceData.description ? String(serviceData.description).trim() : '',
        id,
        // Preserve creator metadata but services are shared across authenticated users.
        userId: user.uid,
        createdAt: new Date().toISOString(),
      };

      try {
        const sanitizedService = sanitizeFirestoreData(newService);
        await setDoc(doc(db, 'services', id), sanitizedService);
        setServices((prev) => {
          const filtered = prev.filter((s) => s.id !== id);
          return [...filtered, newService];
        });
        return id;
      } catch (err: any) {
        console.error('Failed to save service to Firestore:', err?.code || '', err?.message || String(err));
        throw err;
      }
    })();

    serviceCreateInFlight.current.set(id, writeOperation);
    try {
      const resultId = await writeOperation;
      serviceCreateCompleted.current.add(id);
      return resultId;
    } finally {
      serviceCreateInFlight.current.delete(id);
    }
  };

  const updateService = async (id: string, data: Partial<ServiceItem>): Promise<void> => {
    if (!user) throw new Error('Authentication required');
    try {
      const sanitized = sanitizeFirestoreData({
        ...data,
        description: data.description !== undefined ? (data.description ? String(data.description).trim() : '') : undefined,
        userId: user.uid,
        updatedAt: new Date().toISOString(),
      });
      const cleanedData: Record<string, any> = {};
      for (const [k, v] of Object.entries(sanitized)) {
        if (v !== undefined) cleanedData[k] = v;
      }
      await setDoc(doc(db, 'services', id), cleanedData, { merge: true });
      setServices((prev) => prev.map((s) => (s.id === id ? { ...s, ...cleanedData } : s)));
    } catch (err: any) {
      console.error('Failed to update service in Firestore:', err?.code || '', err?.message || String(err));
      throw err;
    }
  };

  const deleteService = async (id: string): Promise<void> => {
    if (!user) throw new Error('Authentication required');
    try {
      await deleteDoc(doc(db, 'services', id));
      setServices((prev) => prev.filter((s) => s.id !== id));
    } catch (err: any) {
      console.error('Failed to delete service from Firestore:', err?.code || '', err?.message || String(err));
      throw err;
    }
  };

  const allocateDocumentNumber = async (
    docType: 'invoice' | 'quotation',
    targetCompanyId?: string,
    issueDate?: string | Date
  ): Promise<string> => {
    const companyId = targetCompanyId || activeCompanyId;
    const financialYear = getFinancialYearString(issueDate);
    const prefix = docType === 'invoice'
      ? (companyDetails.invoicePrefix || (companyId === 'mnts' ? 'MNTS' : 'SJEM'))
      : (companyDetails.quotationPrefix || (companyId === 'mnts' ? 'MNTS' : 'SJEM'));

    try {
      const counterRef = doc(db, 'companies', companyId, 'counters', financialYear);
      const nextSeq = await runTransaction(db, async (transaction) => {
        const snap = await transaction.get(counterRef);
        let currentInv = 0;
        let currentQtn = 0;
        if (snap.exists()) {
          const data = snap.data();
          currentInv = typeof data.invoiceSequence === 'number' ? data.invoiceSequence : 0;
          currentQtn = typeof data.quotationSequence === 'number' ? data.quotationSequence : 0;
        } else {
          const fallbackInv = getFallbackNextSequence(invoices, companyId, 'invoice', financialYear) - 1;
          const fallbackQtn = getFallbackNextSequence(quotations, companyId, 'quotation', financialYear) - 1;
          currentInv = Math.max(0, fallbackInv);
          currentQtn = Math.max(0, fallbackQtn);
        }

        const seq = docType === 'invoice' ? currentInv + 1 : currentQtn + 1;
        transaction.set(counterRef, {
          id: `${companyId}_${financialYear}`,
          companyId,
          financialYear,
          invoiceSequence: docType === 'invoice' ? seq : currentInv,
          quotationSequence: docType === 'quotation' ? seq : currentQtn,
          updatedAt: new Date().toISOString(),
        }, { merge: true });
        return seq;
      });

      return docType === 'invoice'
        ? formatCompanyInvoiceNumber(prefix, nextSeq, financialYear)
        : formatCompanyQuotationNumber(prefix, nextSeq, financialYear);
    } catch (err) {
      console.warn('[Counter Allocation Fallback]', err);
      const fallbackSeq = docType === 'invoice'
        ? getFallbackNextSequence(invoices, companyId, 'invoice', financialYear)
        : getFallbackNextSequence(quotations, companyId, 'quotation', financialYear);

      return docType === 'invoice'
        ? formatCompanyInvoiceNumber(prefix, fallbackSeq, financialYear)
        : formatCompanyQuotationNumber(prefix, fallbackSeq, financialYear);
    }
  };

  const updateCompanyDetails = async (details: Partial<CompanyDetails>): Promise<CompanyDetails> => {
    if (!user) throw new Error('Authentication required');
    // Build the complete updated object: existing state < latest user edits
    const updated: CompanyDetails = { ...companyDetails, ...details };

    // Strip undefined values — Firestore setDoc rejects undefined field values
    const sanitized: Record<string, any> = {};
    for (const [key, value] of Object.entries(updated)) {
      if (value !== undefined) {
        sanitized[key] = value;
      } else {
        sanitized[key] = '';
      }
    }

    sanitized.id = activeCompanyId;
    sanitized.ownerUid = user.uid;

    // Synchronize legacy bank fields from active default account
    if (Array.isArray(updated.bankAccounts)) {
      sanitized.bankAccounts = updated.bankAccounts.map((acc) => {
        const cleanAcc: Record<string, any> = {};
        for (const [k, v] of Object.entries(acc)) {
          if (v !== undefined) {
            cleanAcc[k] = v;
          }
        }
        return cleanAcc;
      });
      const defAcc = updated.bankAccounts.find((a) => a.isDefault && a.isActive !== false) || updated.bankAccounts.find((a) => a.isActive !== false);
      if (defAcc) {
        sanitized.bankName = defAcc.bankName || sanitized.bankName;
        sanitized.accountNumber = defAcc.accountNumber || sanitized.accountNumber;
        sanitized.ifscCode = defAcc.ifscCode || sanitized.ifscCode;
        sanitized.branch = defAcc.branch || sanitized.branch;
        if (defAcc.upiId !== undefined) sanitized.upiId = defAcc.upiId;
      }
    }

    // Synchronize terms & conditions
    if (updated.invoiceTerms !== undefined) {
      sanitized.invoiceTerms = updated.invoiceTerms;
      sanitized.termsAndConditions = updated.invoiceTerms || sanitized.termsAndConditions;
    }
    if (updated.quotationTerms !== undefined) {
      sanitized.quotationTerms = updated.quotationTerms;
    }

    // Determine the authoritative document path to write to for active company
    // Ensure companyDocPath cannot cross company boundaries:
    const isDocPathValidForActiveCompany = Boolean(
      companyDocPath && (
        (activeCompanyId === 'mnts' && (companyDocPath === 'companies/mnts' || companyDocPath === 'companyProfiles/mnts')) ||
        (activeCompanyId === 'sjem' && (companyDocPath.startsWith('companyProfiles/') || companyDocPath === 'companies/sjem' || companyDocPath.startsWith('settings/')))
      )
    );
    const targetPath = isDocPathValidForActiveCompany
      ? companyDocPath!
      : (activeCompanyId === 'sjem' ? 'companies/sjem' : 'companies/mnts');
    const [targetCollection, targetId] = targetPath.split('/');
    const settingsRef = doc(db, targetCollection, targetId);
    const docPath = targetPath;
    const diag = getFirebaseDiagnostics();
    console.log('[Settings Debug] updateCompanyDetails: start', {
      projectId: diag.projectId,
      firestoreDatabaseId: diag.firestoreDatabaseId,
      documentPath: docPath,
      writePayloadFieldCount: Object.keys(sanitized).length,
      writeStarted: new Date().toISOString(),
    });

    // Step 1: Write to Firestore
    try {
      if (targetCollection === 'companyProfiles' || targetCollection === 'companies') {
        sanitized.ownerUid = user.uid;
      }
      await setDoc(settingsRef, sanitized, { merge: true });
      console.log('[Settings Debug] Firestore setDoc SUCCESS to', docPath, { writeCompleted: new Date().toISOString() });
    } catch (err: any) {
      console.error('[Settings Debug] Firestore setDoc FAILED:', err);
      throw new Error(`Firestore write failed: ${err?.code || err?.message || String(err)}`);
    }

    // Step 2: Read back from Firestore to verify the write persisted
    let verifiedData: CompanyDetails;
    try {
      const verifiedSnapshot = await getDoc(settingsRef);
      if (!verifiedSnapshot.exists()) {
        throw new Error('Settings document not found after save — check Firestore security rules');
      }
      verifiedData = verifiedSnapshot.data() as CompanyDetails;
    } catch (err: any) {
      console.error('[Settings Debug] Post-write getDoc FAILED:', err);
      throw new Error(`Settings verification failed: ${err?.code || err?.message || String(err)}`);
    }

    // Step 3: Update React state from verified Firestore data
    const fallback = activeCompanyId === 'mnts' ? defaultMntsCompany : defaultSjemCompany;
    const mergedVerified: CompanyDetails = { ...fallback };
    for (const key of Object.keys(fallback) as Array<keyof CompanyDetails>) {
      const val = (verifiedData as any)[key];
      if (val !== undefined) {
        (mergedVerified as any)[key] = val;
      }
    }
    if (Array.isArray(verifiedData.bankAccounts)) {
      mergedVerified.bankAccounts = verifiedData.bankAccounts;
    }
    setCompanyDetails(mergedVerified);
    setSettingsError(null);

    return mergedVerified;
  };

  const recordPayment = async (paymentInput: {
    invoiceId: string;
    amount: number;
    paymentDate: string;
    paymentMethod: PaymentMethod;
    referenceNumber?: string;
    notes?: string;
  }): Promise<Payment> => {
    if (!user) throw new Error('Authentication required');

    const invoice = invoices.find((inv) => inv.id === paymentInput.invoiceId);
    if (!invoice) throw new Error(`Invoice with ID "${paymentInput.invoiceId}" not found.`);

    const validation = validatePaymentInput({
      invoice,
      amount: paymentInput.amount,
      paymentDate: paymentInput.paymentDate,
      paymentMethod: paymentInput.paymentMethod,
      existingPayments: payments,
      referenceNumber: paymentInput.referenceNumber,
    });

    if (!validation.isValid) {
      throw new Error(validation.error || 'Invalid payment parameters.');
    }

    const paymentId = createDocumentId('pmt');
    const paymentRecord: Payment = {
      id: paymentId,
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      companyId: invoice.companyId || activeCompanyId,
      customerId: invoice.customerId,
      customerName: invoice.customer?.companyName || invoice.customer?.name,
      amount: paymentInput.amount,
      paymentDate: paymentInput.paymentDate,
      paymentMethod: paymentInput.paymentMethod,
      referenceNumber: paymentInput.referenceNumber?.trim() || undefined,
      notes: paymentInput.notes?.trim() || undefined,
      createdAt: new Date().toISOString(),
      createdBy: user.uid,
      status: 'active',
    };

    const paymentRef = doc(db, 'payments', paymentId);
    const invoiceRef = doc(db, 'invoices', invoice.id);

    let finalTotalPaid = 0;
    let finalStatus: Invoice['status'] = invoice.status;

    try {
      await runTransaction(db, async (transaction) => {
        const invSnap = await transaction.get(invoiceRef);
        if (!invSnap.exists()) {
          throw new Error(`Invoice "${invoice.id}" does not exist in database.`);
        }
        const invData = invSnap.data() as Invoice & { totalPaid?: number };

        const targetComp = invData.companyId || 'sjem';
        if (targetComp !== paymentRecord.companyId) {
          throw new Error('Company association mismatch on invoice.');
        }

        // Concurrency-safe calculation:
        // Use authoritative totalPaid on the locked invoice document if present;
        // fallback to active payments sum for legacy documents.
        const invoicePayments = payments.filter((p) => p.invoiceId === invoice.id && p.status !== 'voided');
        const calculatedPaidBefore = invoicePayments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
        const totalPaidBefore = (typeof invData.totalPaid === 'number' && Number.isFinite(invData.totalPaid))
          ? invData.totalPaid
          : calculatedPaidBefore;

        const grandTotal = Number(invData.grandTotal) || 0;
        const remainingBefore = Math.max(0, Math.round((grandTotal - totalPaidBefore) * 100) / 100);

        if (paymentRecord.amount > remainingBefore + 0.01) {
          throw new Error(`Payment of ₹${paymentRecord.amount.toLocaleString('en-IN')} exceeds latest outstanding balance of ₹${remainingBefore.toLocaleString('en-IN')}.`);
        }

        const newTotalPaid = Math.round((totalPaidBefore + paymentRecord.amount) * 100) / 100;
        const isNowPaid = newTotalPaid >= (grandTotal - 0.01);
        finalTotalPaid = newTotalPaid;
        finalStatus = isNowPaid ? 'paid' : invData.status;

        const sanitizedPayment: Record<string, any> = {};
        for (const [k, v] of Object.entries(paymentRecord)) {
          if (v !== undefined) sanitizedPayment[k] = v;
        }

        transaction.set(paymentRef, sanitizedPayment);

        // Update totalPaid and optionally status while preserving all original financial fields
        const invoiceUpdate: Record<string, any> = {
          totalPaid: newTotalPaid,
          updatedAt: new Date().toISOString(),
        };
        if (isNowPaid && invData.status !== 'paid') {
          invoiceUpdate.status = 'paid';
        }

        transaction.update(invoiceRef, invoiceUpdate);
      });
    } catch (err: any) {
      console.error('[Payment Record Error]', err);
      const isPermissionDenied = err?.code === 'permission-denied' || String(err?.message || '').toLowerCase().includes('permission');
      if (isPermissionDenied) {
        throw new Error('Missing or insufficient permissions: Firestore security rules rejected recording this payment. Please ensure the latest firestore:rules are deployed.');
      }
      throw err;
    }

    setPayments((prev) => {
      if (prev.some((p) => p.id === paymentId)) return prev;
      return [...prev, paymentRecord];
    });

    setInvoices((prev) =>
      prev.map((inv) =>
        inv.id === invoice.id
          ? {
              ...inv,
              status: finalStatus,
              totalPaid: finalTotalPaid,
            }
          : inv
      )
    );

    return paymentRecord;
  };

  const voidPayment = async (paymentId: string, reason: string): Promise<void> => {
    if (!user) throw new Error('Authentication required');
    const targetPayment = payments.find((p) => p.id === paymentId);
    if (!targetPayment) throw new Error(`Payment "${paymentId}" not found.`);

    const paymentRef = doc(db, 'payments', paymentId);
    const invoiceRef = doc(db, 'invoices', targetPayment.invoiceId);
    let finalRemainingPaid = 0;
    let finalStatus: Invoice['status'] = 'pending';

    try {
      await runTransaction(db, async (transaction) => {
        const pSnap = await transaction.get(paymentRef);
        if (!pSnap.exists()) throw new Error('Payment document not found');

        const invSnap = await transaction.get(invoiceRef);

        const updatePayload = {
          status: 'voided',
          voidedAt: new Date().toISOString(),
          voidedBy: user.uid,
          voidReason: reason || 'Voided by authorized user',
          updatedAt: new Date().toISOString(),
          updatedBy: user.uid,
        };

        transaction.update(paymentRef, updatePayload);

        if (invSnap.exists()) {
          const invData = invSnap.data() as Invoice;
          const otherActive = payments.filter((p) => p.invoiceId === targetPayment.invoiceId && p.id !== paymentId && p.status !== 'voided');
          const remainingPaid = Math.round(otherActive.reduce((s, p) => s + (Number(p.amount) || 0), 0) * 100) / 100;
          const grandTotal = Number(invData.grandTotal) || 0;
          const isStillPaid = remainingPaid >= (grandTotal - 0.01);
          finalRemainingPaid = remainingPaid;
          finalStatus = isStillPaid ? 'paid' : 'pending';

          const invoiceUpdate: Record<string, any> = {
            totalPaid: remainingPaid,
            updatedAt: new Date().toISOString(),
          };
          if (!isStillPaid && invData.status === 'paid') {
            invoiceUpdate.status = 'pending';
          }
          transaction.update(invoiceRef, invoiceUpdate);
        }
      });
    } catch (err: any) {
      console.error('[Payment Void Error]', err);
      const isPermissionDenied = err?.code === 'permission-denied' || String(err?.message || '').toLowerCase().includes('permission');
      if (isPermissionDenied) {
        throw new Error('Missing or insufficient permissions: Firestore security rules rejected voiding this payment.');
      }
      throw err;
    }

    setPayments((prev) =>
      prev.map((p) => (p.id === paymentId ? { ...p, status: 'voided', voidReason: reason } : p))
    );

    setInvoices((prev) =>
      prev.map((inv) =>
        inv.id === targetPayment.invoiceId
          ? {
              ...inv,
              status: finalStatus,
              totalPaid: finalRemainingPaid,
            }
          : inv
      )
    );
  };

  const deleteVoidPayment = async (
    paymentId: string
  ): Promise<{ deletedPaymentId: string; invoiceId: string; receiptNumber: string }> => {
    if (!user) throw new Error('Authentication required');
    if (paymentDeleteInFlight.current.has(paymentId)) {
      throw new Error(`Payment deletion already in progress for payment "${paymentId}".`);
    }
    paymentDeleteInFlight.current.add(paymentId);

    try {
      let targetPayment = payments.find((p) => p.id === paymentId);
      if (!targetPayment) {
        try {
          const snap = await getDoc(doc(db, 'payments', paymentId));
          if (snap.exists()) {
            targetPayment = { id: snap.id, ...(snap.data() as any) };
          }
        } catch (fetchErr) {
          if (import.meta.env.DEV) {
            console.warn('[deleteVoidPayment] Firestore fetch fallback:', fetchErr);
          }
        }
      }

      if (!targetPayment) {
        throw new Error(`Payment document "${paymentId}" not found.`);
      }

      // 1. Strict status check: NEVER allow active payments or non-voided payments
      const isVoid =
        targetPayment.status === 'voided' ||
        (targetPayment.status as string) === 'void' ||
        Boolean(targetPayment.voidedAt);

      if (!isVoid || targetPayment.status === 'active') {
        throw new Error(
          `Cannot delete payment "${targetPayment.receiptNumber || paymentId}": Only permanently VOID payments can be deleted. Active payments cannot be deleted.`
        );
      }

      // 2. Strict company isolation check
      if (targetPayment.companyId && targetPayment.companyId !== activeCompanyId) {
        throw new Error(
          `Cannot delete payment belonging to company "${targetPayment.companyId}". Current active company is "${activeCompanyId}".`
        );
      }

      // 3. Delete only this exact payment document in Firestore
      const paymentRef = doc(db, 'payments', paymentId);
      await deleteDoc(paymentRef);

      // 4. Update BillingContext state
      setPayments((prev) => prev.filter((p) => p.id !== paymentId));

      if (import.meta.env.DEV) {
        console.info('[Payment Deletion]', {
          deletedPaymentId: paymentId,
          receiptNumber: targetPayment.receiptNumber,
          invoiceId: targetPayment.invoiceId,
          companyId: targetPayment.companyId || activeCompanyId,
          deletedBy: user.uid,
          timestamp: new Date().toISOString(),
        });
      }

      return {
        deletedPaymentId: paymentId,
        invoiceId: targetPayment.invoiceId,
        receiptNumber: targetPayment.receiptNumber || paymentId,
      };
    } catch (err: any) {
      console.error('Failed to delete VOID payment:', err?.code || '', err?.message || String(err));
      const isPermissionDenied =
        err?.code === 'permission-denied' ||
        String(err?.message || '').toLowerCase().includes('permission-denied') ||
        String(err?.message || '').toLowerCase().includes('missing or insufficient permissions');

      if (isPermissionDenied) {
        throw new Error(
          'Missing or insufficient permissions: Firestore security rules rejected deleting this payment. Only authorized company owners and administrators can permanently delete voided payment records.'
        );
      }
      throw err;
    } finally {
      paymentDeleteInFlight.current.delete(paymentId);
    }
  };

  const getPaymentsForInvoice = (invoiceId: string, includeVoided = true): Payment[] => {
    return payments.filter((p) => p.invoiceId === invoiceId && (includeVoided || p.status !== 'voided'));
  };

  const getInvoicePaymentSummary = (invoiceOrId: string | Invoice): InvoicePaymentSummary => {
    const inv = typeof invoiceOrId === 'string'
      ? invoices.find((i) => i.id === invoiceOrId)
      : invoiceOrId;
    if (!inv) {
      return {
        totalPaid: 0,
        outstandingBalance: 0,
        paymentStatus: 'unpaid',
        isOverdue: false,
        displayStatus: 'unpaid',
        payments: [],
      };
    }
    return calculatePaymentSummary(inv, payments);
  };

  const getCustomerById = (id: string) => customers.find((c) => c.id === id);
  const getInvoiceById = (id: string) => invoices.find((inv) => inv.id === id);
  const getServiceById = (id: string) => services.find((s) => s.id === id);

  return (
    <BillingContext.Provider
      value={{
        activeCompanyId,
        activeCompany,
        availableCompanies,
        switchCompany,
        isCompanySetupComplete,
        allocateDocumentNumber,
        invoices,
        quotations,
        payments,
        customers,
        services,
        companyDetails,
        companyDocPath,
        isLoading,
        isInvoicesLoading,
        isSettingsLoading,
        isQuotationsLoading,
        isPaymentsLoading,
        quotationsError,
        settingsError,
        settingsDiagnostic,
        addInvoice,
        updateInvoice,
        deleteInvoice,
        getInvoiceDeletionPreview,
        voidInvoice,
        addQuotation,
        updateQuotation,
        deleteQuotation,
        convertQuotationToInvoice,
        recordPayment,
        voidPayment,
        deleteVoidPayment,
        getPaymentsForInvoice,
        getInvoicePaymentSummary,
        addCustomer,
        updateCustomer,
        deleteCustomer,
        addService,
        updateService,
        deleteService,
        updateCompanyDetails,
        getCustomerById,
        getInvoiceById,
        getServiceById,
      }}
    >
      {children}
    </BillingContext.Provider>
  );
};

export const useBilling = () => {
  const context = useContext(BillingContext);
  if (!context) {
    throw new Error('useBilling must be used within a BillingProvider');
  }
  return context;
};
