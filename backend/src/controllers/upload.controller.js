import { successResponse, errorResponse } from '../utils/helpers.js';
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from '../config/constants.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { uploadToFirebase, deleteFromFirebase } from '../services/firebase-storage.service.js';

/**
 * Upload file
 * POST /api/upload
 */
export const uploadFile = asyncHandler(async (req, res) => {
  if (!req.file) {
    return res.status(400).json(
      errorResponse('No file provided')
    );
  }

  try {
    const folder = req.body.folder || 'uploads';
    const uploadResult = await uploadToFirebase(req.file, folder);

    res.json(
      successResponse(
        {
          url: uploadResult.url,
          key: uploadResult.key,
          fileName: uploadResult.fileName,
          mimeType: req.file.mimetype,
          size: req.file.size,
        },
        SUCCESS_MESSAGES.FILE_UPLOADED
      )
    );
  } catch (error) {
    console.error('Upload error:', error);
    return res.status(500).json(
      errorResponse('Failed to upload file')
    );
  }
});

/**
 * Upload multiple files
 * POST /api/upload/multiple
 */
export const uploadMultipleFiles = asyncHandler(async (req, res) => {
  if (!req.files || req.files.length === 0) {
    return res.status(400).json(
      errorResponse('No files provided')
    );
  }

  try {
    const folder = req.body.folder || 'uploads';
    const uploadPromises = req.files.map((file) => uploadToFirebase(file, folder));
    const uploadResults = await Promise.all(uploadPromises);

    const filesData = uploadResults.map((result, index) => ({
      url: result.url,
      key: result.key,
      fileName: result.fileName,
      mimeType: req.files[index].mimetype,
      size: req.files[index].size,
    }));

    res.json(
      successResponse(
        {
          files: filesData,
          count: filesData.length,
        },
        `${filesData.length} file(s) uploaded successfully`
      )
    );
  } catch (error) {
    console.error('Multiple upload error:', error);
    return res.status(500).json(
      errorResponse('Failed to upload files')
    );
  }
});

/**
 * Delete file
 * DELETE /api/upload/:key
 */
export const deleteFile = asyncHandler(async (req, res) => {
  const { key } = req.params;

  if (!key) {
    return res.status(400).json(
      errorResponse('File key is required')
    );
  }

  try {
    // Decode the key from URL encoding
    const decodedKey = decodeURIComponent(key);
    await deleteFromFirebase(decodedKey);

    res.json(
      successResponse(null, SUCCESS_MESSAGES.FILE_DELETED)
    );
  } catch (error) {
    console.error('Delete error:', error);
    return res.status(500).json(
      errorResponse('Failed to delete file')
    );
  }
});

export default {
  uploadFile,
  uploadMultipleFiles,
  deleteFile,
};
