import { Router } from 'express';
import { ROLES } from '../config/roles.js';
import { getUsers, updateUserRole } from '../controllers/users.controller.js';
import { authorizeRoles, passportCall } from '../middlewares/auth.middleware.js';

const router = Router();
router.use(passportCall('current'), authorizeRoles(ROLES.ADMIN));
router.get('/', getUsers);
router.patch('/:id/role', updateUserRole);
export default router;
