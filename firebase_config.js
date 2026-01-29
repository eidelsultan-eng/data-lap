const firebaseConfig = {
  apiKey: "AIzaSyAwP8zCJ9rPyd4MJ1UOF6LTDGAWxnMFVTw",
  authDomain: "hamadaaboalhaj-a636c.firebaseapp.com",
  databaseURL: "https://hamadaaboalhaj-a636c.firebaseio.com",
  projectId: "hamadaaboalhaj-a636c",
  storageBucket: "hamadaaboalhaj-a636c.firebasestorage.app",
  messagingSenderId: "643062774704",
  appId: "1:643062774704:web:bc6303a2627999fc967475",
  measurementId: "G-N2G1DY98JP"
};

// Initialize Firebase
if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}
const db = firebase.firestore();
const auth = firebase.auth();

// Ensure any call to firebase.auth() returns our mocked auth object
const originalAuthFunc = firebase.auth;
firebase.auth = function () {
  return auth;
};

const originalFirestoreFunc = firebase.firestore;
firebase.firestore = function () {
  return db;
};

// Personal Use Mode: Mock Authentication logic (Default to true for local use)
const isPersonal = () => {
  if (localStorage.getItem('isPersonalUse') === null) {
    localStorage.setItem('isPersonalUse', 'true');
  }
  return localStorage.getItem('isPersonalUse') === 'true';
};
const getMockUser = () => ({
  email: localStorage.getItem('personalEmail') || 'personal@datalab.ms',
  displayName: 'Personal User',
  uid: 'personal-user-id',
  isAnonymous: false,
  emailVerified: true
});

// Mock currentUser property
Object.defineProperty(auth, 'currentUser', {
  get: () => isPersonal() ? getMockUser() : null,
  configurable: true
});

const originalOnAuthStateChanged = auth.onAuthStateChanged.bind(auth);
auth.onAuthStateChanged = function (callback) {
  if (isPersonal()) {
    const user = getMockUser();
    // Handle both function and object callbacks
    if (typeof callback === 'function') {
      setTimeout(() => callback(user), 0);
    } else if (callback && typeof callback.next === 'function') {
      setTimeout(() => callback.next(user), 0);
    }
    return () => { }; // dummy unsubscribe
  }
  return originalOnAuthStateChanged(callback);
};

const originalSignOut = auth.signOut.bind(auth);
auth.signOut = async function () {
  localStorage.removeItem('isPersonalUse');
  localStorage.removeItem('personalEmail');
  return originalSignOut();
};

// Mock FieldValue for compatibility
if (!firebase.firestore.FieldValue) {
  firebase.firestore.FieldValue = {
    arrayUnion: (...args) => args[0],
    arrayRemove: (...args) => args[0],
    serverTimestamp: () => new Date().toISOString(),
    increment: (n) => n
  };
}

// DMS Bridge logic
const LOCAL_SERVER_URL = localStorage.getItem('dms-server-ip') || 'http://localhost:3000';

// We only mock AUTH now to allow the 123 login, but we use REAL Firestore if we have a config
if (isPersonal()) {
  // If the apiKey is still default, we must mock, else use real DB
  const isConfigured = firebaseConfig.apiKey !== "YOUR_API_KEY_HERE";

  if (!isConfigured) {
    console.log("Firebase not configured, using local mocks.");
  } else {
    console.log("DMS: Cloud Sync Active.");
    // Auto-initialize basic data if empty
    const initData = async () => {
      try {
        const branches = await db.collection('branches').get();
        if (branches.empty) {
          console.log("DMS: Initializing default lab data...");
          await db.collection('branches').doc('Main Branch').set({
            branchName: 'Main Branch',
            branchCode: 'MB001'
          });
          await db.collection('tests').doc('CBC').set({
            testName: 'Complete Blood Count (CBC)',
            price: 150
          });
          console.log("DMS: Initialization complete. Refreshing...");
          location.reload();
        }
      } catch (e) { console.error("Auto-init failed:", e); }
    };
    initData();
  }

  // Still mock some small things for the dashboard to not break
  const originalDatabase = firebase.database;
  firebase.database = function () {
    if (!originalDatabase) return { ref: () => ({ on: (e, c) => c({ val: () => ({}) }), once: async () => ({ val: () => ({ hosting_domain_subscription: { isSubscribed: true } }) }) }) };
    const rdb = originalDatabase();
    const originalRef = rdb.ref.bind(rdb);
    rdb.ref = function (path) {
      if (path === 'users' || path.includes('subscription')) {
        return {
          on: (evt, cb) => cb({ val: () => ({}) }),
          once: async () => ({ val: () => ({ hosting_domain_subscription: { isSubscribed: true } }) }),
          set: async () => ({}),
          update: async () => ({}),
          push: () => ({ set: async () => ({}), key: 'mock-key' })
        };
      }
      return originalRef(path);
    };
    return rdb;
  };
}

window.config = firebaseConfig;
window.db = db;
window.auth = auth;





