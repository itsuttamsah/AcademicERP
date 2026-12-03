/**
 * Centralized Express Error Handling Middleware.
 * Captures all unhandled exceptions, SQL errors, and validation errors,
 * ensuring uniform error responses across the entire Medhavan API.
 */
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  // Log error for server-side diagnostics
  console.error(`[API Error] ${req.method} ${req.originalUrl}:`, err);

  // Handle known MySQL error codes
  if (err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({
      success: false,
      error: 'Duplicate entry: A record with this value already exists.',
      code: 'DUPLICATE_ENTRY',
    });
  }

  if (err.code === 'ER_ROW_IS_REFERENCED_2' || err.code === 'ER_NO_REFERENCED_ROW_2') {
    return res.status(400).json({
      success: false,
      error: 'Cannot complete operation due to existing related records.',
      code: 'FOREIGN_KEY_CONSTRAINT',
    });
  }

  // Handle Unauthorized / Token errors
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return res.status(401).json({
      success: false,
      error: 'Invalid or expired authentication token.',
      code: 'UNAUTHORIZED',
    });
  }

  // Default internal server error response
  const statusCode = err.status || err.statusCode || 500;
  const isProduction = process.env.NODE_ENV === 'production';

  res.status(statusCode).json({
    success: false,
    error: err.message || 'An unexpected internal server error occurred.',
    ...(isProduction ? {} : { stack: err.stack }),
  });
};

module.exports = errorHandler;
