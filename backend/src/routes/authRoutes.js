import express from 'express';
import User from '../models/User.js';
import { generateToken, protect } from '../middleware/auth.js';
import { ApiError, asyncHandler } from '../utils/apiError.js';
import { resolveDeadlineConfig } from '../utils/deadline.js';

const router = express.Router();

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { name, email, password, location, defaultResponseDeadline } = req.body;

    if (!name || !email || !password) {
      throw new ApiError(400, 'Name, email, and password are required.', 'MISSING_FIELDS');
    }

    const existing = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (existing) {
      throw new ApiError(409, 'An account with this email already exists.', 'EMAIL_EXISTS');
    }

    const resolvedDeadline = resolveDeadlineConfig(defaultResponseDeadline || { preset: 'NO_LIMIT' });

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      location: location?.trim() || '',
      defaultResponseDeadline: {
        preset: resolvedDeadline.preset,
        durationMinutes: resolvedDeadline.durationMinutes,
        customValue: resolvedDeadline.customValue,
        customUnit: resolvedDeadline.customUnit,
        label: resolvedDeadline.label,
      },
    });

    const token = generateToken(user._id);

    res.status(201).json({
      success: true,
      token,
      user: user.toPublicJSON(),
    });
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
      throw new ApiError(400, 'Email and password are required.', 'MISSING_FIELDS');
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+password');
    if (!user) {
      throw new ApiError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      throw new ApiError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
    }

    const token = generateToken(user._id);

    res.json({
      success: true,
      token,
      user: user.toPublicJSON(),
    });
  })
);

router.get(
  '/me',
  protect,
  asyncHandler(async (req, res) => {
    res.json({
      success: true,
      user: req.user.toPublicJSON(),
    });
  })
);

export default router;
