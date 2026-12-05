import { eventsRepository } from '../repositories/events.repository.js';
import { HttpError } from '../utils/HttpError.js';
import { validateObjectId } from '../utils/objectId.js';

const EDITABLE_FIELDS = ['title', 'description', 'date', 'location', 'capacity', 'status'];

function pickEditableFields(body) {
  const changes = {};
  for (const field of EDITABLE_FIELDS) {
    if (Object.hasOwn(body ?? {}, field)) changes[field] = body[field];
  }
  if (Object.keys(changes).length === 0) {
    throw new HttpError(400, 'Envía al menos un campo editable del evento');
  }
  return changes;
}

export class EventsService {
  constructor(repository) {
    this.repository = repository;
  }

  list() {
    return this.repository.findAll();
  }

  async getById(id) {
    validateObjectId(id);
    const event = await this.repository.findById(id);
    if (!event) throw new HttpError(404, 'Evento no encontrado');
    return event;
  }

  create(body, organizerId) {
    return this.repository.create({ ...pickEditableFields(body), organizer: organizerId });
  }

  async update(id, body) {
    const event = await this.repository.update(id, pickEditableFields(body));
    if (!event) throw new HttpError(404, 'Evento no encontrado');
    return event;
  }

  async delete(id) {
    const event = await this.repository.delete(id);
    if (!event) throw new HttpError(404, 'Evento no encontrado');
  }
}

export const eventsService = new EventsService(eventsRepository);
