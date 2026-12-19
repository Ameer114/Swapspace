import express from 'express';
import Product, { PRODUCT_CATEGORIES, PRODUCT_CONDITIONS } from '../models/Product.js';
import Exchange from '../models/Exchange.js';
import { protect, optionalAuth } from '../middleware/auth.js';
import { ApiError, asyncHandler } from '../utils/apiError.js';
import { DEADLINE_PRESETS } from '../utils/deadline.js';
import { deleteFromCloudinary } from '../config/cloudinary.js';

const router = express.Router();

router.get('/meta', (req, res) => {
  res.json({
    success: true,
    categories: PRODUCT_CATEGORIES,
    conditions: PRODUCT_CONDITIONS,
    deadlinePresets: Object.values(DEADLINE_PRESETS),
  });
});

router.get(
  '/mine',
  protect,
  asyncHandler(async (req, res) => {
    const { status } = req.query;
    const filter = { owner: req.user._id };
    if (status && status !== 'ALL') {
      filter.status = status;
    }

    const products = await Product.find(filter)
      .sort({ createdAt: -1 })
      .populate('owner', 'name avatar location completedSwapsCount');

    res.json({
      success: true,
      products,
    });
  })
);

router.get(
  '/',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const {
      search = '',
      category = '',
      condition = '',
      minValue,
      maxValue,
      location = '',
      status = 'AVAILABLE',
      owner = '',
      excludeMine = 'false',
      sort = 'newest',
      page = 1,
      limit = 12,
    } = req.query;

    const query = {};

    if (status && status !== 'ALL') {
      query.status = status;
    } else {
      query.status = { $ne: 'ARCHIVED' };
    }

    if (owner) {
      query.owner = owner;
    } else if (excludeMine === 'true' && req.user) {
      query.owner = { $ne: req.user._id };
    }

    if (category && category !== 'ALL') {
      query.category = category;
    }

    if (condition && condition !== 'ALL') {
      query.condition = condition;
    }

    if (location.trim()) {
      query.location = { $regex: location.trim(), $options: 'i' };
    }

    if (minValue !== undefined && minValue !== '') {
      query.estimatedValue = { ...(query.estimatedValue || {}), $gte: Number(minValue) };
    }
    if (maxValue !== undefined && maxValue !== '') {
      query.estimatedValue = { ...(query.estimatedValue || {}), $lte: Number(maxValue) };
    }

    if (search.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [
        { title: regex },
        { description: regex },
        { category: regex },
        { preferredSwapFor: regex },
        { location: regex },
      ];
    }

    const sortMap = {
      newest: { createdAt: -1 },
      oldest: { createdAt: 1 },
      value_asc: { estimatedValue: 1, createdAt: -1 },
      value_desc: { estimatedValue: -1, createdAt: -1 },
    };
    const sortOption = sortMap[sort] || sortMap.newest;

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(48, Math.max(1, Number(limit) || 12));
    const skip = (pageNum - 1) * limitNum;

    const [products, total] = await Promise.all([
      Product.find(query)
        .sort(sortOption)
        .skip(skip)
        .limit(limitNum)
        .populate('owner', 'name avatar location completedSwapsCount'),
      Product.countDocuments(query),
    ]);

    res.json({
      success: true,
      products,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    });
  })
);

router.get(
  '/:id',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id).populate(
      'owner',
      'name avatar bio location completedSwapsCount defaultResponseDeadline createdAt'
    );

    if (!product) {
      throw new ApiError(404, 'Product listing not found.', 'PRODUCT_NOT_FOUND');
    }

    let existingActiveExchange = null;
    if (req.user) {
      existingActiveExchange = await Exchange.findOne({
        initiator: req.user._id,
        targetProduct: product._id,
        status: { $in: ['PENDING', 'ACCEPTED'] },
      }).select('_id status');
    }

    res.json({
      success: true,
      product,
      existingActiveExchange,
    });
  })
);

router.post(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const {
      title,
      description,
      category,
      condition,
      estimatedValue,
      images,
      location,
      preferredSwapFor,
    } = req.body;

    if (!Array.isArray(images) || images.length === 0) {
      throw new ApiError(400, 'Please upload at least 1 product image.', 'IMAGES_REQUIRED');
    }

    const sanitizedImages = images
      .filter((img) => img && img.url)
      .map((img) => ({
        url: String(img.url).trim(),
        publicId: img.publicId ? String(img.publicId).trim() : '',
      }));

    if (sanitizedImages.length === 0) {
      throw new ApiError(400, 'At least one valid image URL is required.', 'IMAGES_REQUIRED');
    }

    const parsedValue =
      estimatedValue === '' || estimatedValue === null || estimatedValue === undefined
        ? null
        : Number(estimatedValue);

    if (parsedValue !== null && (!Number.isFinite(parsedValue) || parsedValue < 0)) {
      throw new ApiError(400, 'Estimated value must be a non-negative number.', 'INVALID_VALUE');
    }

    const product = await Product.create({
      owner: req.user._id,
      title: title?.trim(),
      description: description?.trim(),
      category,
      condition,
      estimatedValue: parsedValue,
      images: sanitizedImages,
      location: location?.trim() || req.user.location || '',
      preferredSwapFor: preferredSwapFor?.trim() || '',
      status: 'AVAILABLE',
    });

    const populated = await Product.findById(product._id).populate(
      'owner',
      'name avatar location completedSwapsCount'
    );

    res.status(201).json({
      success: true,
      product: populated,
    });
  })
);

router.put(
  '/:id',
  protect,
  asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id);
    if (!product) {
      throw new ApiError(404, 'Product listing not found.', 'PRODUCT_NOT_FOUND');
    }

    if (String(product.owner) !== String(req.user._id)) {
      throw new ApiError(403, 'You can only edit your own listings.', 'FORBIDDEN');
    }

    if (product.status === 'EXCHANGED') {
      throw new ApiError(409, 'Exchanged products cannot be edited.', 'PRODUCT_EXCHANGED');
    }

    if (product.status === 'RESERVED') {
      throw new ApiError(
        409,
        'This product is currently reserved in an accepted exchange and cannot be edited until the exchange completes or is cancelled.',
        'PRODUCT_RESERVED'
      );
    }

    const {
      title,
      description,
      category,
      condition,
      estimatedValue,
      images,
      location,
      preferredSwapFor,
      status,
    } = req.body;

    if (title !== undefined) product.title = String(title).trim();
    if (description !== undefined) product.description = String(description).trim();
    if (category !== undefined) product.category = category;
    if (condition !== undefined) product.condition = condition;
    if (location !== undefined) product.location = String(location).trim();
    if (preferredSwapFor !== undefined) product.preferredSwapFor = String(preferredSwapFor).trim();

    if (estimatedValue !== undefined) {
      const parsedValue =
        estimatedValue === '' || estimatedValue === null ? null : Number(estimatedValue);
      if (parsedValue !== null && (!Number.isFinite(parsedValue) || parsedValue < 0)) {
        throw new ApiError(400, 'Estimated value must be a non-negative number.', 'INVALID_VALUE');
      }
      product.estimatedValue = parsedValue;
    }

    if (images !== undefined) {
      if (!Array.isArray(images) || images.length === 0) {
        throw new ApiError(400, 'At least 1 image is required.', 'IMAGES_REQUIRED');
      }
      const nextImages = images
        .filter((img) => img && img.url)
        .map((img) => ({
          url: String(img.url).trim(),
          publicId: img.publicId ? String(img.publicId).trim() : '',
        }));

      const nextPublicIds = new Set(nextImages.map((i) => i.publicId).filter(Boolean));
      const removedImages = product.images.filter(
        (oldImg) => oldImg.publicId && !nextPublicIds.has(oldImg.publicId)
      );
      await Promise.all(removedImages.map((img) => deleteFromCloudinary(img.publicId)));

      product.images = nextImages;
    }

    if (status !== undefined) {
      if (!['AVAILABLE', 'ARCHIVED'].includes(status)) {
        throw new ApiError(400, 'Status can only be toggled between AVAILABLE and ARCHIVED.', 'INVALID_STATUS');
      }
      product.status = status;
    }

    await product.save();
    const populated = await Product.findById(product._id).populate(
      'owner',
      'name avatar location completedSwapsCount'
    );

    res.json({
      success: true,
      product: populated,
    });
  })
);

router.delete(
  '/:id',
  protect,
  asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id);
    if (!product) {
      throw new ApiError(404, 'Product listing not found.', 'PRODUCT_NOT_FOUND');
    }

    if (String(product.owner) !== String(req.user._id)) {
      throw new ApiError(403, 'You can only delete your own listings.', 'FORBIDDEN');
    }

    if (product.status === 'RESERVED') {
      throw new ApiError(
        409,
        'Cannot delete a product currently reserved in an accepted exchange.',
        'PRODUCT_RESERVED'
      );
    }

    if (product.status === 'EXCHANGED') {
      throw new ApiError(409, 'Exchanged listings are kept for history and cannot be deleted.', 'PRODUCT_EXCHANGED');
    }

    // Check if referenced in historical exchanges; if so archive instead of hard delete to preserve exchange history
    const referencedInExchange = await Exchange.exists({
      $or: [{ targetProduct: product._id }, { offeredProduct: product._id }],
    });

    if (referencedInExchange) {
      product.status = 'ARCHIVED';
      await product.save();
      return res.json({
        success: true,
        archived: true,
        message: 'Listing archived to preserve exchange history.',
      });
    }

    await Promise.all(
      (product.images || []).map((img) => deleteFromCloudinary(img.publicId))
    );
    await product.deleteOne();

    res.json({
      success: true,
      archived: false,
      message: 'Listing deleted successfully.',
    });
  })
);

export default router;
