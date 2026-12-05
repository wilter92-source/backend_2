import { ROLES } from '../config/roles.js';
import { eventsService } from '../services/events.service.js';
import { HttpError } from '../utils/HttpError.js';

export async function authorizeEventOwnerOrAdmin(req, res, next) {
  try {
    const event = await eventsService.getById(req.params.id);
    if (req.user.role !== ROLES.ADMIN && String(event.organizer) !== req.user.id) {
      return next(new HttpError(403, 'Solo puedes modificar o eliminar tus propios eventos'));
    }
    req.event = event;
    next();
  } catch (error) {
    next(error);
  }
}
