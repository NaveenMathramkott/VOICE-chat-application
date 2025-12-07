import express from 'express';
import {
  uploadFile,
  uploadMultipleFiles,
  deleteFile,
} from '../controllers/upload.controller.js';
import { authenticate } from '../middleware/auth.js';
import { uploadSingle, uploadMultiple } from '../middleware/upload.js';

const router = express.Router();

// All upload routes require authentication
router.use(authenticate);

// Upload single file
router.post('/', uploadSingle('file'), uploadFile);

// Upload multiple files
router.post('/multiple', uploadMultiple('files', 10), uploadMultipleFiles);

// Delete file
router.delete('/:key', deleteFile);

export default router;
