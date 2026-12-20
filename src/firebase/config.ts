import { getApp, getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import {
  browserLocalPersistence,
  connectAuthEmulator,
  getAuth,
  setPersistence,
} from 'firebase/auth';
import {
  connectFirestoreEmulator,
  doc,
  getDocFromServer,
  getFirestore,
} from 'firebase/firestore';
import appletConfig from '../../firebase-applet-config.json';

// Firebase Web SDK bootstrap for Spike Girls (Spark plan — Auth Email/Password + Firestore).
// Preserves the provisioned Firestore database ID from firebase-applet-config.json.

const env = import.meta.env;

const resolvedConfig: FirebaseOptions & { firestoreDatabaseId?: string } = {
  apiKey: (env.VITE_FIREBASE_API_KEY as string | undefined) || appletConfig.apiKey,
  authDomain: (env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined) || appletConfig.authDomain,
  projectId: (env.VITE_FIREBASE_PROJECT_ID as string | undefined) || appletConfig.projectId,
  storageBucket: appletConfig.storageBucket,
  messagingSenderId: appletConfig.messagingSenderId,
  appId: (env.VITE_FIREBASE_APP_ID as string | undefined) || appletConfig.appId,
  firestoreDatabaseId:
    (env.VITE_FIREBASE_DATABASE_ID as string | undefined) || appletConfig.firestoreDatabaseId,
};

export const FIREBASE_PROJECT_ID = resolvedConfig.projectId ?? '';
export const FIRESTORE_DATABASE_ID = resolvedConfig.firestoreDatabaseId ?? '(default)';

const app = getApps().length > 0 ? getApp() : initializeApp(resolvedConfig);

export const db =
  resolvedConfig.firestoreDatabaseId && resolvedConfig.firestoreDatabaseId !== '(default)'
    ? getFirestore(app, resolvedConfig.firestoreDatabaseId)
    : getFirestore(app);

export const auth = getAuth(app);

if (typeof window !== 'undefined') {
  void setPersistence(auth, browserLocalPersistence).catch(() => {
    // Fallback to default Auth persistence if browser storage is restricted
  });
}

let emulatorsConnected = false;
if (env.VITE_FIREBASE_USE_EMULATORS === 'true' && !emulatorsConnected && typeof window !== 'undefined') {
  emulatorsConnected = true;
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

let connectionTested = false;

export async function testFirestoreConnection(): Promise<boolean> {
  if (connectionTested) return true;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration (Firestore client is offline).');
      return false;
    }
    // Permission-denied proves live connectivity to Firestore under default-deny rules
    return true;
  }
}

if (typeof window !== 'undefined') {
  void testFirestoreConnection();
}
