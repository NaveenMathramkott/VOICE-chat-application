import { bucket } from '../config/firebase.config.js';
import { generateUniqueFileName, sanitizeFileName } from '../utils/helpers.js';

/**
 * Upload file to Firebase Storage
 */
export const uploadToFirebase = async (file, folder = 'uploads') => {
  try {
    const fileName = generateUniqueFileName(sanitizeFileName(file.originalname));
    const filePath = `${folder}/${fileName}`;
    const fileUpload = bucket.file(filePath);

    // Upload file buffer
    await fileUpload.save(file.buffer, {
      metadata: {
        contentType: file.mimetype,
        metadata: {
          originalName: file.originalname,
          uploadedAt: new Date().toISOString(),
        },
      },
      public: true, // Make file publicly accessible
    });

    // Generate public URL
    const publicUrl = `https://storage.googleapis.com/${bucket.name}/${filePath}`;

    return {
      url: publicUrl,
      key: filePath,
      bucket: bucket.name,
      fileName: fileName,
    };
  } catch (error) {
    console.error('Firebase Storage upload error:', error);
    throw new Error('Failed to upload file to Firebase Storage');
  }
};

/**
 * Delete file from Firebase Storage
 */
export const deleteFromFirebase = async (filePath) => {
  try {
    await bucket.file(filePath).delete();

    return { success: true, message: 'File deleted successfully' };
  } catch (error) {
    console.error('Firebase Storage delete error:', error);
    throw new Error('Failed to delete file from Firebase Storage');
  }
};

/**
 * Generate signed URL for temporary access (optional, for private files)
 */
export const generateSignedUrl = async (filePath, expiresIn = 3600) => {
  try {
    const options = {
      version: 'v4',
      action: 'read',
      expires: Date.now() + expiresIn * 1000, // Convert to milliseconds
    };

    const [url] = await bucket.file(filePath).getSignedUrl(options);

    return url;
  } catch (error) {
    console.error('Firebase Storage signed URL error:', error);
    throw new Error('Failed to generate signed URL');
  }
};

/**
 * Get file metadata from Firebase Storage
 */
export const getFileMetadata = async (filePath) => {
  try {
    const [metadata] = await bucket.file(filePath).getMetadata();

    return {
      contentType: metadata.contentType,
      size: metadata.size,
      created: metadata.timeCreated,
      updated: metadata.updated,
    };
  } catch (error) {
    console.error('Firebase Storage metadata error:', error);
    throw new Error('Failed to get file metadata');
  }
};

/**
 * Upload multiple files to Firebase Storage
 */
export const uploadMultipleToFirebase = async (files, folder = 'uploads') => {
  try {
    const uploadPromises = files.map((file) => uploadToFirebase(file, folder));
    const results = await Promise.all(uploadPromises);
    return results;
  } catch (error) {
    console.error('Firebase Storage multiple upload error:', error);
    throw new Error('Failed to upload files to Firebase Storage');
  }
};

/**
 * Check if file exists in Firebase Storage
 */
export const fileExistsInFirebase = async (filePath) => {
  try {
    const [exists] = await bucket.file(filePath).exists();
    return exists;
  } catch (error) {
    console.error('Firebase Storage file check error:', error);
    return false;
  }
};

export default {
  uploadToFirebase,
  deleteFromFirebase,
  generateSignedUrl,
  getFileMetadata,
  uploadMultipleToFirebase,
  fileExistsInFirebase,
};
