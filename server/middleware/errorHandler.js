export const errorHandler = (err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  const message = status === 500 && process.env.NODE_ENV === 'production'
    ? 'Internal server error'
    : err.message || 'Internal server error';

  if (status >= 500) {
    console.error(err);
  }

  res.status(status).json({
    data: null,
    error: {
      message,
      ...(err.code && { code: err.code }),
      ...(process.env.NODE_ENV !== 'production' && err.stack && { stack: err.stack })
    }
  });
};

