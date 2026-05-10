export const ok = (res, data = null, status = 200) => {
  res.status(status).json({ data, error: null });
};

export const fail = (res, status, message, code) => {
  res.status(status).json({
    data: null,
    error: { message, ...(code && { code }) }
  });
};

export const asyncHandler = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

export class AppError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

