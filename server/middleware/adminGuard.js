import { authGuard } from './authGuard.js';
import { fail } from '../utils/http.js';

export const adminGuard = (req, res, next) => {
  authGuard(req, res, () => {
    if (req.profile?.role !== 'admin') {
      return fail(res, 403, 'Admin access required');
    }
    next();
  });
};

