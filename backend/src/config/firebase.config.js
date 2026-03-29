import admin from 'firebase-admin';
import dotenv from 'dotenv';

dotenv.config();
// Initialize Firebase Admin SDK
const initializeFirebase = () => {
 const project_id = process.env.FIREBASE_PROJECT_ID;
 const private_key = process.env.FIREBASE_PRIVATE_KEY;
 const client_email = process.env.FIREBASE_CLIENT_EMAIL;
 const storageBucket = process.env.FIREBASE_STORAGE_BUCKET;
 try {
  // Check if Firebase is already initialized
  if (admin.apps.length === 0) {
   // Initialize with service account credentials
   if (project_id &&
    private_key &&
    client_email && storageBucket) {

    admin.initializeApp({
     credential: admin.credential.cert({
      projectId: project_id,
      privateKey: private_key.replace(/\\n/g, '\n'),
      clientEmail: client_email,
     }),
     storageBucket: storageBucket || `${project_id}.appspot.com`,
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

