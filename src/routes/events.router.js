import { Router } from 'express';
import { ROLES } from '../config/roles.js';
import {
  createEvent,
  deleteEvent,
  getEventById,
  getEvents,
  updateEvent
} from '../controllers/events.controller.js';
import { authorizeRoles, passportCall } from '../middlewares/auth.middleware.js';
import { authorizeEventOwnerOrAdmin } from '../middlewares/authorization.middleware.js';

const router = Router();
const authenticate = passportCall('current');
const canManageEvents = authorizeRoles(ROLES.ORGANIZER, ROLES.ADMIN);

router.get('/', getEvents);
router.get('/:id', getEventById);
router.post('/', authenticate, canManageEvents, createEvent);
router.put('/:id', authenticate, canManageEvents, authorizeEventOwnerOrAdmin, updateEvent);
router.delete('/:id', authenticate, canManageEvents, authorizeEventOwnerOrAdmin, deleteEvent);
export default router;
