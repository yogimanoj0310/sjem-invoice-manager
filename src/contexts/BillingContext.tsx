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
  where 
} from 'firebase/firestore';
import { db, getFirebaseDiagnostics, auth } from '../lib/firebase';
import { useAuth } from './AuthContext';
import { Invoice, Customer, ServiceItem, CompanyDetails } from '../types';
import { defaultCompanyDetails } from '../config/companyDefaults';

interface BillingContextType {
  invoices: Invoice[];
  customers: Customer[];
  services: ServiceItem[];
  companyDetails: CompanyDetails;
  isLoading: boolean;
  isSettingsLoading: boolean;
  settingsError: string | null;
  addInvoice: (invoice: Omit<Invoice, 'id'>, operationId: string) => Promise<string>;
  updateInvoice: (id: string, data: Partial<Invoice>) => Promise<void>;
  deleteInvoice: (id: string) => Promise<void>;
  addCustomer: (customer: Omit<Customer, 'id'>, operationId: string) => Promise<string>;
  updateCustomer: (id: string, data: Partial<Customer>) => Promise<void>;
  deleteCustomer: (id: string) => Promise<void>;
  addService: (service: Omit<ServiceItem, 'id'>) => Promise<string>;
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

const BillingContext = createContext<BillingContextType | undefined>(undefined);

export const BillingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [companyDetails, setCompanyDetails] = useState<CompanyDetails>(defaultCompanyDetails);
  const [companyDocPath, setCompanyDocPath] = useState<string | null>(null);
  const [settingsDiagnostic, setSettingsDiagnostic] = useState<
    BillingContextType['settingsDiagnostic']
  >(null);
  const [isSettingsLoading, setIsSettingsLoading] = useState<boolean>(true);
  const [isServicesLoading, setIsServicesLoading] = useState<boolean>(true);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const invoiceCreateInFlight = useRef(new Map<string, Promise<string>>());
  const invoiceCreateCompleted = useRef(new Set<string>());
  const customerCreateInFlight = useRef(new Map<string, Promise<string>>());
  const customerCreateCompleted = useRef(new Set<string>());
  const isLoading = isSettingsLoading || isServicesLoading;

  // Firestore synchronization
  useEffect(() => {
    if (!user) {
      setIsSettingsLoading(false);
      setIsServicesLoading(false);
      return;
    }

    const uid = user.uid;
    const diag = getFirebaseDiagnostics();
    console.log('[Settings Debug] subscribing as auth user ' + uid, diag);

    // Track active unsubscribes for dynamic doc listeners
    let unsubCompanyProfile: (() => void) | null = null;
    let unsubSettings: (() => void) | null = null;

    // Helper to switch to listening to a companyProfiles/{id} doc
    const listenToCompanyProfile = (profileId: string) => {
      if (unsubCompanyProfile) unsubCompanyProfile();
      const profileRef = doc(db, 'companyProfiles', profileId);
      console.log('[Settings Debug] attempting to subscribe to companyProfiles/' + profileId, {
        projectId: diag.projectId,
        firestoreDatabaseId: diag.firestoreDatabaseId,
        authUid: user.uid,
        collection: 'companyProfiles',
        documentId: profileId,
        documentPath: `companyProfiles/${profileId}`,
      });
      unsubCompanyProfile = onSnapshot(
        profileRef,
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as Partial<CompanyDetails>;
            console.log('[Settings Debug] companyProfiles onSnapshot received data:', profileId, JSON.stringify(data));
            const merged: CompanyDetails = { ...defaultCompanyDetails };
            for (const key of Object.keys(data) as Array<keyof CompanyDetails>) {
              const val = data[key];
              if (val !== undefined) (merged as any)[key] = val;
            }
            setCompanyDetails(merged);
            setCompanyDocPath(`companyProfiles/${profileId}`);
          }
          setIsSettingsLoading(false);
        },
        (err) => {
          console.error('[Settings Debug] companyProfiles onSnapshot error:', err);
          console.error('[SETTINGS DIAGNOSTIC]', {
            projectId: diag.projectId,
            firestoreDatabaseId: diag.firestoreDatabaseId,
            authUid: user.uid,
            collection: 'companyProfiles',
            documentId: profileId,
            documentPath: `companyProfiles/${profileId}`,
            readErrorCode: err?.code || null,
            readErrorMessage: err?.message || String(err),
          });
          setSettingsError(err?.message || 'Failed to read companyProfiles from Firestore');
          setIsSettingsLoading(false);
        }
      );
    };

    // Load Company Settings — prefer existing companyProfiles/* (authoritative) and only
    // subscribe to settings/{uid} when no companyProfiles document exists.
    (async () => {
      try {
        const profilesSnapshot = await getDocs(collection(db, 'companyProfiles'));
      if (!profilesSnapshot.empty) {
        const first = profilesSnapshot.docs[0];
        console.log('[Settings Debug] Found existing companyProfiles doc, using it:', first.id);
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
      } else {
        console.log('[Settings Debug] No companyProfiles found — falling back to settings/' + uid);
        const settingsRef = doc(db, 'settings', uid);
        setCompanyDocPath(`settings/${uid}`);
        unsubSettings = onSnapshot(
          settingsRef,
          (snapshot) => {
            if (snapshot.exists()) {
              const firestoreData = snapshot.data() as Partial<CompanyDetails>;
              console.log('[Settings Debug] settings onSnapshot received data:', JSON.stringify(firestoreData));
              const merged: CompanyDetails = { ...defaultCompanyDetails };
              for (const key of Object.keys(firestoreData) as Array<keyof CompanyDetails>) {
                const val = firestoreData[key];
                if (val !== undefined) (merged as any)[key] = val;
              }
              setCompanyDetails(merged);
              setCompanyDocPath(`settings/${uid}`);
              setSettingsDiagnostic({
                projectId: diag.projectId,
                firestoreDatabaseId: diag.firestoreDatabaseId,
                authUid: user.uid,
                collection: 'settings',
                documentId: uid,
                documentPath: `settings/${uid}`,
                readErrorCode: null,
                readErrorMessage: null,
              });
            } else {
              console.log('[Settings Debug] settings doc missing at settings/' + uid + ' — using defaults');
              setCompanyDetails(defaultCompanyDetails);
              setCompanyDocPath(null);
              setIsSettingsLoading(false);
            }
          },
          (err) => {
            console.error('[Settings Debug] settings onSnapshot error:', err);
            console.error('[SETTINGS DIAGNOSTIC]', {
              projectId: diag.projectId,
              firestoreDatabaseId: diag.firestoreDatabaseId,
              authUid: user.uid,
              collection: 'settings',
              documentId: uid,
              documentPath: `settings/${uid}`,
              readErrorCode: err?.code || null,
              readErrorMessage: err?.message || String(err),
            });
            setSettingsDiagnostic({
              projectId: diag.projectId,
              firestoreDatabaseId: diag.firestoreDatabaseId,
              authUid: user.uid,
              collection: 'settings',
              documentId: uid,
              documentPath: `settings/${uid}`,
              readErrorCode: err?.code || null,
              readErrorMessage: err?.message || String(err),
            });
            setSettingsError(err?.message || 'Failed to read settings from Firestore');
            setIsSettingsLoading(false);
          }
        );
        // unsubSettings will be closed over by the effect cleanup below
      }
      } catch (e: any) {
        console.error('[Settings Debug] Error checking companyProfiles:', e);
        console.error('[SETTINGS DIAGNOSTIC]', {
          projectId: diag.projectId,
          firestoreDatabaseId: diag.firestoreDatabaseId,
          authUid: user.uid,
          collection: 'companyProfiles',
          documentId: null,
          documentPath: 'companyProfiles',
          readErrorCode: e?.code || null,
          readErrorMessage: e?.message || String(e),
        });
        setCompanyDetails(defaultCompanyDetails);
        setCompanyDocPath(null);
        setSettingsDiagnostic({
          projectId: diag.projectId,
          firestoreDatabaseId: diag.firestoreDatabaseId,
          authUid: user.uid,
          collection: 'companyProfiles',
          documentId: null,
          documentPath: 'companyProfiles',
          readErrorCode: e?.code || null,
          readErrorMessage: e?.message || String(e),
        });
        setIsSettingsLoading(false);
      }
    })();

    // Load Invoices (shared across authenticated users)
    const invQuery = query(collection(db, 'invoices'));
    const unsubInvoices = onSnapshot(
      invQuery,
      (snapshot) => {
        const loadedInvoices: Invoice[] = [];
        snapshot.forEach((doc) => {
          loadedInvoices.push({ id: doc.id, ...(doc.data() as Omit<Invoice, 'id'>) });
        });
        setInvoices(loadedInvoices);
      },
      (err) => console.warn('Invoices sync error:', err)
    );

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

    // Load Services: shared across authenticated users
    const srvQuery = query(collection(db, 'services'));
    const unsubServices = onSnapshot(
      srvQuery,
      (snapshot) => {
        const loadedServices: ServiceItem[] = [];
        snapshot.forEach((doc) => {
          loadedServices.push({ id: doc.id, ...(doc.data() as Omit<ServiceItem, 'id'>) });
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
      if (typeof unsubSettings === 'function') unsubSettings();
      if (unsubCompanyProfile) unsubCompanyProfile();
      unsubInvoices();
      unsubCustomers();
      unsubServices();
    };
  }, [user]);

  // Actions
    const addInvoice = async (invoiceData: Omit<Invoice, 'id'>, operationId: string): Promise<string> => {
      const id = operationId;
      if (invoiceCreateCompleted.current.has(id)) return id;
      const existingOperation = invoiceCreateInFlight.current.get(id);
      if (existingOperation) return existingOperation;

      const writeOperation = (async () => {
        if (!user) throw new Error('Authentication required');
        const newInvoice: Invoice = {
          ...invoiceData,
          id,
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

  const deleteInvoice = async (id: string): Promise<void> => {
    if (!user) throw new Error('Authentication required');
    try {
      await deleteDoc(doc(db, 'invoices', id));
      setInvoices((prev) => prev.filter((inv) => inv.id !== id));
    } catch (err: any) {
      console.error('Failed to delete invoice from Firestore:', err?.code || '', err?.message || String(err));
      throw err;
    }
  };

    const addCustomer = async (customerData: Omit<Customer, 'id'>, operationId: string): Promise<string> => {
      const id = operationId;
      if (customerCreateCompleted.current.has(id)) return id;
      const existingOperation = customerCreateInFlight.current.get(id);
      if (existingOperation) return existingOperation;

      const writeOperation = (async () => {
        if (!user) throw new Error('Authentication required');
        const newCustomer: Customer = {
          ...customerData,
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
            });
          }
          await setDoc(doc(db, 'customers', id), newCustomer);
          if (import.meta.env.DEV) {
            console.log('[FIRESTORE SUCCESS DEBUG]', { operationId: id, documentPath: `customers/${id}` });
          }
          setCustomers((prev) => (
            prev.some((customer) => customer.id === id)
              ? prev.map((customer) => customer.id === id ? newCustomer : customer)
              : [...prev, newCustomer]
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
      await updateDoc(doc(db, 'customers', id), { ...data, userId: user.uid });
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

    const addService = async (serviceData: Omit<ServiceItem, 'id'>): Promise<string> => {
      if (!user) throw new Error('Authentication required');
      const id = 'srv-' + Date.now().toString(36) + Math.random().toString(36).substring(2, 5);
      const newService: ServiceItem = {
        ...serviceData,
        id,
        // Preserve creator metadata but services are shared across authenticated users.
        userId: user.uid,
        createdAt: new Date().toISOString(),
      };

      try {
        await setDoc(doc(db, 'services', id), newService);
        setServices((prev) => [...prev, newService]);
      } catch (err: any) {
        console.error('Failed to save service to Firestore:', err?.code || '', err?.message || String(err));
        throw err;
      }
      return id;
  };

  const updateService = async (id: string, data: Partial<ServiceItem>): Promise<void> => {
    if (!user) throw new Error('Authentication required');
    try {
      await setDoc(doc(db, 'services', id), { ...data, userId: user.uid }, { merge: true });
      setServices((prev) => prev.map((s) => (s.id === id ? { ...s, ...data } : s)));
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

    // Determine the authoritative document path to write to. Prefer existing companyProfiles doc if we are using it,
    // otherwise write to settings/{uid}.
    const targetPath = companyDocPath ?? `settings/${user.uid}`;
    const [targetCollection, targetId] = targetPath.split('/');
    const settingsRef = doc(db, targetCollection, targetId);
    const docPath = targetPath;
    const diag = getFirebaseDiagnostics();
    console.log('[Settings Debug] updateCompanyDetails: start', {
      projectId: diag.projectId,
      firestoreDatabaseId: diag.firestoreDatabaseId,
      authUid: user.uid,
      documentPath: docPath,
      writePayload: sanitized,
      writeStarted: new Date().toISOString(),
    });

    // Step 1: Write to Firestore
    try {
      // If writing to companyProfiles, ensure ownerUid is set to the authenticated user
      if (targetCollection === 'companyProfiles') {
        sanitized.ownerUid = user.uid;
      }
      await setDoc(settingsRef, sanitized);
      console.log('[Settings Debug] Firestore setDoc SUCCESS to', docPath, { writeCompleted: new Date().toISOString() });
      console.log('[SETTINGS DIAGNOSTIC]', {
        projectId: diag.projectId,
        firestoreDatabaseId: diag.firestoreDatabaseId,
        authUid: user.uid,
        documentPath: docPath,
        writeStarted: new Date().toISOString(),
        writeCompleted: new Date().toISOString(),
      });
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
      console.log('[Settings Debug] Post-write getDoc verification SUCCESS:', {
        documentPath: docPath,
        verifiedName: verifiedData.name,
        verifiedPrefix: verifiedData.invoicePrefix,
        verifiedHsn: verifiedData.defaultHsnSac,
        verifiedGst: verifiedData.defaultGstRate,
        verificationResult: 'success',
      });
    } catch (err: any) {
      console.error('[Settings Debug] Post-write getDoc FAILED:', err);
      throw new Error(`Settings verification failed: ${err?.code || err?.message || String(err)}`);
    }

    // Step 3: Update React state from verified Firestore data
    const mergedVerified: CompanyDetails = { ...defaultCompanyDetails };
    for (const key of Object.keys(verifiedData) as Array<keyof CompanyDetails>) {
      const val = (verifiedData as any)[key];
      if (val !== undefined) {
        (mergedVerified as any)[key] = val;
      }
    }
    setCompanyDetails(mergedVerified);
    setSettingsError(null);

    return mergedVerified;
  };

  const getCustomerById = (id: string) => customers.find((c) => c.id === id);
  const getInvoiceById = (id: string) => invoices.find((inv) => inv.id === id);
  const getServiceById = (id: string) => services.find((s) => s.id === id);

  return (
    <BillingContext.Provider
      value={{
        invoices,
        customers,
        services,
        companyDetails,
        isLoading,
        isSettingsLoading,
        settingsError,
        settingsDiagnostic,
        addInvoice,
        updateInvoice,
        deleteInvoice,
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
