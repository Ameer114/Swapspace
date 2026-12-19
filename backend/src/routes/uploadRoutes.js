import express from 'express';
import { protect } from '../middleware/auth.js';
import { uploadImages } from '../middleware/upload.js';
import { isCloudinaryConfigured, uploadBufferToCloudinary } from '../config/cloudinary.js';
import { ApiError, asyncHandler } from '../utils/apiError.js';

const router = express.Router();

router.post(
  '/images',
  protect,
  uploadImages.array('images', 8),
  asyncHandler(async (req, res) => {
    if (!isCloudinaryConfigured()) {
      throw new ApiError(
        503,
        'Cloudinary is not configured on the server. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.',
        'CLOUDINARY_NOT_CONFIGURED'
      );
    }

    if (!req.files || req.files.length === 0) {
      throw new ApiError(400, 'Please attach at least one image file.', 'NO_FILES');
    }

    const folder = req.query.folder === 'avatars' ? 'swapspace/avatars' : 'swapspace/products';

    const uploaded = await Promise.all(
      req.files.map((file) => uploadBufferToCloudinary(file.buffer, folder))
    );

    res.status(201).json({
      success: true,
      images: uploaded,
    });
  })
);

export default router;
