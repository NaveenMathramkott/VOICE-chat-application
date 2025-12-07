import admin from 'firebase-admin';

// Initialize Firebase Admin SDK
const initializeFirebase = () => {
  try {
    // Check if Firebase is already initialized
    if (admin.apps.length === 0) {
      // Initialize with service account credentials
      if (process.env.FIREBASE_PROJECT_ID && 
          process.env.FIREBASE_PRIVATE_KEY && 
          process.env.FIREBASE_CLIENT_EMAIL) {
        
        admin.initializeApp({
          credential: admin.credential.cert({
            projectId: process.env.FIREBASE_PROJECT_ID,
            privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
            clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
          }),
          storageBucket: process.env.FIREBASE_STORAGE_BUCKET || `${process.env.FIREBASE_PROJECT_ID}.appspot.com`,
        });

        console.log('✅ Firebase Admin initialized successfully');
        console.log('✅ Firebase Storage bucket configured');
      } else {
        console.warn('⚠️  Firebase credentials not found in environment variables');
      }
    }
  } catch (error) {
    console.error('❌ Error initializing Firebase:', error.message);
  }
};

initializeFirebase();

// Export Storage bucket - only if Firebase is initialized
let bucket = null;
try {
  if (admin.apps.length > 0) {
    bucket = admin.storage().bucket();
  }
} catch (error) {
  console.warn('⚠️  Firebase Storage bucket not available - Firebase may not be initialized');
}

export { bucket };
export default admin;

