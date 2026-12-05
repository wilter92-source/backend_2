import passport from 'passport';
import { HttpError } from '../utils/HttpError.js';

const missingFields = {
  register: 'Faltan campos obligatorios o no son texto',
  login: 'Email y contraseña son obligatorios'
};

export function passportCall(strategy) {
  return (req, res, next) => {
    passport.authenticate(strategy, { session: false }, (error, user, info, status) => {
      if (error) return next(error);
      if (!user) {
        const message = missingFields[strategy];
        if (status === 400 && message) return next(new HttpError(400, message));
        return next(new HttpError(401, 'No autenticado'));
      }
      req.user = user;
      next();
    })(req, res, next);
  };
}

export function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) return next(new HttpError(401, 'No autenticado'));
    if (!allowedRoles.includes(req.user.role)) {
      return next(new HttpError(403, 'No tienes permisos para realizar esta acción'));
    }
    next();
  };
}
