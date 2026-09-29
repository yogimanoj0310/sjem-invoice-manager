import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getAuth, Auth } from 'firebase/auth';
import { getFirestore, Firestore } from 'firebase/firestore';
import firebaseConfigJson from '../../firebase-applet-config.json';

// Authoritative Firebase Configuration for SAI JYOTHI EARTH MOVERS (SJEM)
export const firebaseConfig = {
  apiKey: (firebaseConfigJson as any).apiKey || import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: (firebaseConfigJson as any).authDomain || import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'sjem-a7c5f.firebaseapp.com',
  projectId: (firebaseConfigJson as any).projectId || 'sjem-a7c5f',
  storageBucket: (firebaseConfigJson as any).storageBucket || import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'sjem-a7c5f.firebasestorage.app',
  messagingSenderId: (firebaseConfigJson as any).messagingSenderId || import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: (firebaseConfigJson as any).appId || import.meta.env.VITE_FIREBASE_APP_ID || '',
};

export const app: FirebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

let authInstance: Auth | null = null;
let authErrorInstance: Error | null = null;

try {
  if (firebaseConfig.apiKey && typeof firebaseConfig.apiKey === 'string' && firebaseConfig.apiKey.trim().length > 0) {
    authInstance = getAuth(app);
  } else {
    authErrorInstance = new Error("Firebase configuration error (auth/invalid-api-key): The 'apiKey' is missing from the sjem-a7c5f Firebase Web App configuration (firebase-applet-config.json / VITE_FIREBASE_API_KEY).");
  }
} catch (err: any) {
  console.warn('Firebase Auth failed to initialize:', err);
  authErrorInstance = err;
}

export const auth: Auth | null = authInstance;
export const getAuthError = (): Error | null => authErrorInstance;
// Named (non-default) Firestore database ID observed in this Firebase project.
// This was confirmed from the Firebase Console and must be used explicitly
// to avoid the "(default) database not found" runtime error.
export const firestoreDatabaseId = 'ai-studio-sjeminvoicemanag-e80c5492-2997-44d2-9374-d3339a40a3aa';

// Connect explicitly to the named database instance. Keep `projectId` and
// other Firebase Web App configuration unchanged.
export const db: Firestore = getFirestore(app, firestoreDatabaseId);

// Diagnostic helpers
export const getFirebaseDiagnostics = () => ({
  projectId: firebaseConfig.projectId,
  firestoreDatabaseId,
});
