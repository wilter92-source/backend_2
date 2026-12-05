import passport from 'passport';
import { Strategy as LocalStrategy } from 'passport-local';
import { Strategy as JwtStrategy } from 'passport-jwt';
import { config } from './config.js';
import { sessionsService } from '../services/sessions.service.js';
import { SESSION_COOKIE } from '../utils/jwt.js';

const localOptions = {
  usernameField: 'email',
  passwordField: 'password',
  passReqToCallback: true
};

async function register(req, _email, _password, done) {
  try {
    const user = await sessionsService.register(req.body);
    return done(null, user);
  } catch (error) {
    return done(error);
  }
}

async function login(req, _email, _password, done) {
  try {
    const user = await sessionsService.login(req.body);
    return done(null, user);
  } catch (error) {
    return done(error);
  }
}

async function current(claims, done) {
  try {
    if (
      typeof claims?.id !== 'string' ||
      !/^[a-f0-9]{24}$/i.test(claims.id) ||
      !Number.isFinite(claims.exp)
    ) {
      return done(null, false);
    }
    const user = await sessionsService.getCurrentUser(claims.id);
    return done(null, user || false);
  } catch (error) {
    return done(error);
  }
}

export function startPassport() {
  passport.use('register', new LocalStrategy(localOptions, register));
  passport.use('login', new LocalStrategy(localOptions, login));
  passport.use(
    'current',
    new JwtStrategy(
      {
        jwtFromRequest: (req) => req.cookies?.[SESSION_COOKIE] || null,
        secretOrKey: config.jwtSecret,
        algorithms: ['HS256']
      },
      current
    )
  );
}
