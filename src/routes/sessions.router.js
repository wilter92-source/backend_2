import { Router } from 'express';
import {
  current,
  getSessionsStatus,
  login,
  logout,
  register
} from '../controllers/sessions.controller.js';
import { passportCall } from '../middlewares/auth.middleware.js';

const router = Router();
router.get('/', getSessionsStatus);
router.post('/register', passportCall('register'), register);
router.post('/login', passportCall('login'), login);
router.get('/current', passportCall('current'), current);
router.post('/logout', logout);
export default router;
