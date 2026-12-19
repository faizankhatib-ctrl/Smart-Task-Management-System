import jwt from 'jsonwebtoken';
import ApiError from './ApiError.js';

/**
 * Generates a signed JWT containing the user's MongoDB ID.
 */
const generateToken = (userId) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new ApiError(500, 'JWT_SECRET is not configured on the server');
  }

  const expiresIn =
    process.env.JWT_EXPIRES_IN || process.env.JWT_EXPIRE || '7d';

  return jwt.sign({ id: userId }, secret, { expiresIn });
};

export default generateToken;
