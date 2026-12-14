const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const AppError = require('../utils/appError');
const asyncHandler = require('../utils/asyncHandler');

function signToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

const register = asyncHandler(async (req, res) => {
  const { name, email, password, role, organization } = req.body || {};

  if (!name || !email || !password) {
    throw new AppError('Name, email, and password are required', 400);
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new AppError('An account with this email already exists', 409);
  }

  const safeRole = role === 'responder' ? 'responder' : 'coordinator';

  const user = await User.create({
    name,
    email: normalizedEmail,
    password,
    role: safeRole,
    organization: organization || 'District Emergency Cell',
  });

  const token = signToken(user);

  res.status(201).json({
    success: true,
    token,
    user,
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};

  if (!email || !password) {
    throw new AppError('Email and password are required', 400);
  }

  const user = await User.findOne({ email: String(email).trim().toLowerCase() }).select(
    '+password'
  );

  if (!user || !(await user.comparePassword(String(password)))) {
    throw new AppError('Invalid email or password', 401);
  }

  const token = signToken(user);

  res.json({
    success: true,
    token,
    user: user.toJSON(),
  });
});

const getMe = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    user: req.user,
  });
});

module.exports = {
  register,
  login,
  getMe,
};
