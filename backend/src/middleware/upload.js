import multer from 'multer';
import path from 'path';
import { FILE_SIZE_LIMITS, ALLOWED_FILE_TYPES, ERROR_MESSAGES } from '../config/constants.js';

// Configure multer storage (memory storage for S3 upload)
const storage = multer.memoryStorage();

// File filter function
const fileFilter = (req, file, cb) => {
  // Determine file category
  let fileCategory = 'DOCUMENT';
  
  if (ALLOWED_FILE_TYPES.IMAGE.includes(file.mimetype)) {
    fileCategory = 'IMAGE';
  } else if (ALLOWED_FILE_TYPES.VIDEO.includes(file.mimetype)) {
    fileCategory = 'VIDEO';
  } else if (ALLOWED_FILE_TYPES.AUDIO.includes(file.mimetype)) {
    fileCategory = 'AUDIO';
  } else if (ALLOWED_FILE_TYPES.DOCUMENT.includes(file.mimetype)) {
    fileCategory = 'DOCUMENT';
  } else {
    return cb(new Error(ERROR_MESSAGES.INVALID_FILE_TYPE), false);
  }

  // Store category in file object for later use
  file.fileCategory = fileCategory;
  cb(null, true);
};

// Create multer upload instance with default settings
const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: FILE_SIZE_LIMITS.DEFAULT,
  },
});

// Middleware for single file upload
export const uploadSingle = (fieldName = 'file') => {
  return (req, res, next) => {
    const uploadHandler = upload.single(fieldName);

    uploadHandler(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({
            success: false,
            message: ERROR_MESSAGES.FILE_TOO_LARGE,
          });
        }
        return res.status(400).json({
          success: false,
          message: `Upload error: ${err.message}`,
        });
      } else if (err) {
        return res.status(400).json({
          success: false,
          message: err.message || ERROR_MESSAGES.UPLOAD_FAILED,
        });
      }

      // Validate file size based on file type
      if (req.file) {
        const category = req.file.fileCategory;
        const maxSize = FILE_SIZE_LIMITS[category] || FILE_SIZE_LIMITS.DEFAULT;

        if (req.file.size > maxSize) {
          return res.status(400).json({
            success: false,
            message: `${category} file size exceeds ${maxSize / (1024 * 1024)}MB limit`,
          });
        }
      }

      next();
    });
  };
};

// Middleware for multiple file uploads
export const uploadMultiple = (fieldName = 'files', maxCount = 10) => {
  return (req, res, next) => {
    const uploadHandler = upload.array(fieldName, maxCount);

    uploadHandler(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({
            success: false,
            message: ERROR_MESSAGES.FILE_TOO_LARGE,
          });
        }
        if (err.code === 'LIMIT_UNEXPECTED_FILE') {
          return res.status(400).json({
            success: false,
            message: `Too many files. Maximum ${maxCount} files allowed`,
          });
        }
        return res.status(400).json({
          success: false,
          message: `Upload error: ${err.message}`,
        });
      } else if (err) {
        return res.status(400).json({
          success: false,
          message: err.message || ERROR_MESSAGES.UPLOAD_FAILED,
        });
      }

      // Validate each file size based on file type
      if (req.files && req.files.length > 0) {
        for (const file of req.files) {
          const category = file.fileCategory;
          const maxSize = FILE_SIZE_LIMITS[category] || FILE_SIZE_LIMITS.DEFAULT;

          if (file.size > maxSize) {
            return res.status(400).json({
              success: false,
              message: `${category} file size exceeds ${maxSize / (1024 * 1024)}MB limit`,
            });
          }
        }
      }

      next();
    });
  };
};

// Middleware for profile picture upload (image only)
export const uploadProfilePicture = (req, res, next) => {
  const uploadHandler = upload.single('profilePicture');

  uploadHandler(req, res, (err) => {
    if (err) {
      return res.status(400).json({
        success: false,
        message: err.message || ERROR_MESSAGES.UPLOAD_FAILED,
      });
    }

    if (req.file && !ALLOWED_FILE_TYPES.IMAGE.includes(req.file.mimetype)) {
      return res.status(400).json({
        success: false,
        message: 'Only image files are allowed for profile pictures',
      });
    }

    next();
  });
};

export default { uploadSingle, uploadMultiple, uploadProfilePicture };
