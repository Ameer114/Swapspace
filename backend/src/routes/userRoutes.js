import express from 'express';
import User from '../models/User.js';
import Product from '../models/Product.js';
import Exchange from '../models/Exchange.js';
import { protect } from '../middleware/auth.js';
import { ApiError, asyncHandler } from '../utils/apiError.js';
import { resolveDeadlineConfig } from '../utils/deadline.js';
import { deleteFromCloudinary } from '../config/cloudinary.js';

const router = express.Router();

router.put(
  '/me',
  protect,
  asyncHandler(async (req, res) => {
    const { name, bio, location, avatar, defaultResponseDeadline } = req.body;
    const user = await User.findById(req.user._id);

    if (!user) {
      throw new ApiError(404, 'User not found.', 'USER_NOT_FOUND');
    }

    if (name !== undefined) {
      if (!String(name).trim() || String(name).trim().length < 2) {
        throw new ApiError(400, 'Name must be at least 2 characters.', 'INVALID_NAME');
      }
      user.name = String(name).trim();
    }

    if (bio !== undefined) {
      user.bio = String(bio).trim();
    }

    if (location !== undefined) {
      user.location = String(location).trim();
    }

    if (avatar !== undefined && avatar !== null) {
      const oldPublicId = user.avatar?.publicId;
      user.avatar = {
        url: avatar.url || '',
        publicId: avatar.publicId || '',
      };
      if (oldPublicId && oldPublicId !== avatar.publicId) {
        await deleteFromCloudinary(oldPublicId);
      }
    }

    if (defaultResponseDeadline !== undefined) {
      const resolved = resolveDeadlineConfig(defaultResponseDeadline);
      user.defaultResponseDeadline = {
        preset: resolved.preset,
        durationMinutes: resolved.durationMinutes,
        customValue: resolved.customValue,
        customUnit: resolved.customUnit,
        label: resolved.label,
      };
    }

    await user.save();

    res.json({
      success: true,
      user: user.toPublicJSON(),
    });
  })
);

router.put(
  '/me/password',
  protect,
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      throw new ApiError(400, 'Current password and new password are required.', 'MISSING_FIELDS');
    }
    if (String(newPassword).length < 6) {
      throw new ApiError(400, 'New password must be at least 6 characters.', 'INVALID_PASSWORD');
    }

    const user = await User.findById(req.user._id).select('+password');
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      throw new ApiError(401, 'Current password is incorrect.', 'INVALID_CREDENTIALS');
    }

    user.password = newPassword;
    await user.save();

    res.json({
      success: true,
      message: 'Password updated successfully.',
    });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id).select('-email');
    if (!user) {
      throw new ApiError(404, 'User not found.', 'USER_NOT_FOUND');
    }

    const [listings, completedCount, activeListingsCount] = await Promise.all([
      Product.find({ owner: user._id, status: { $in: ['AVAILABLE', 'RESERVED'] } })
        .sort({ createdAt: -1 })
        .populate('owner', 'name avatar location completedSwapsCount'),
      Exchange.countDocuments({
        $or: [{ initiator: user._id }, { recipient: user._id }],
        status: 'COMPLETED',
      }),
      Product.countDocuments({ owner: user._id, status: 'AVAILABLE' }),
    ]);

    res.json({
      success: true,
      user: {
        _id: user._id,
        name: user.name,
        avatar: user.avatar,
        bio: user.bio,
        location: user.location,
        defaultResponseDeadline: user.defaultResponseDeadline,
        completedSwapsCount: Math.max(user.completedSwapsCount || 0, completedCount),
        activeListingsCount,
        createdAt: user.createdAt,
      },
      listings,
    });
  })
);

export default router;
