import { eventsRepository } from '../repositories/events.repository.js';
import { EVENT_STATUS, eventStatuses } from '../config/event-status.js';
import { HttpError } from '../utils/HttpError.js';
import { validateObjectId } from '../utils/objectId.js';

const TEXT_FIELDS = ['title', 'description', 'category', 'location'];
const EDITABLE_FIELDS = [...TEXT_FIELDS, 'date', 'capacity', 'price'];
const SORT_FIELDS = ['date', 'title', 'price', 'createdAt'];
const MAX_LIMIT = 100;

const TRANSITIONS = {
  [EVENT_STATUS.DRAFT]: [EVENT_STATUS.PUBLISHED, EVENT_STATUS.CANCELLED],
  [EVENT_STATUS.PUBLISHED]: [EVENT_STATUS.CANCELLED, EVENT_STATUS.FINISHED],
  [EVENT_STATUS.CANCELLED]: [],
  [EVENT_STATUS.FINISHED]: []
};

function validateBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'El cuerpo debe ser un objeto JSON');
  }
}

function validateText(value, field) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new HttpError(400, `El campo ${field} es obligatorio y debe ser texto`);
  }
  return value.trim();
}

function parseDate(value, field, endOfDay = false) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new HttpError(400, `El campo ${field} debe contener una fecha válida`);
  }
  const isoFormat =
    /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2}))?$/;
  const date = new Date(value);
  const calendarDay = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  if (
    !isoFormat.test(value) ||
    !Number.isFinite(date.getTime()) ||
    !Number.isFinite(calendarDay.getTime()) ||
    calendarDay.toISOString().slice(0, 10) !== value.slice(0, 10)
  ) {
    throw new HttpError(
      400,
      `El campo ${field} debe contener una fecha válida en formato ISO 8601`
    );
  }
  if (value.length === 10 && endOfDay) date.setUTCHours(23, 59, 59, 999);
  return date;
}

function validateFutureDate(value) {
  const date = parseDate(value, 'date');
  if (date <= new Date()) throw new HttpError(400, 'La fecha del evento debe ser futura');
  return date;
}

function validateStatus(status) {
  if (!eventStatuses.includes(status)) {
    throw new HttpError(400, 'Estado de evento inválido');
  }
  return status;
}

function validateEventFields(body, required = false) {
  validateBody(body);
  const changes = {};
  for (const field of EDITABLE_FIELDS) {
    if (!required && !Object.hasOwn(body, field)) continue;
    const value = body[field];
    if (TEXT_FIELDS.includes(field)) {
      const text = validateText(value, field);
      changes[field] = field === 'category' ? text.toLowerCase() : text;
    } else if (field === 'date') {
      changes.date = validateFutureDate(value);
    } else if (field === 'capacity') {
      if (!Number.isSafeInteger(value) || value <= 0) {
        throw new HttpError(400, 'La capacidad debe ser un número entero mayor a cero');
      }
      changes.capacity = value;
    } else if (field === 'price') {
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        throw new HttpError(400, 'El precio debe ser un número mayor o igual a cero');
      }
      changes.price = value;
    }
  }
  if (!Object.keys(changes).length) {
    throw new HttpError(400, 'Envía al menos un campo editable del evento');
  }
  return changes;
}

function parsePositiveInteger(value, field, fallback, max = Number.MAX_SAFE_INTEGER) {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    throw new HttpError(400, `El parámetro ${field} debe ser un entero positivo`);
  }
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 1 || number > max) {
    throw new HttpError(400, `El parámetro ${field} está fuera del rango permitido`);
  }
  return number;
}

function buildListOptions(query) {
  const filter = {};
  if (query.status !== undefined) filter.status = validateStatus(query.status);
  if (query.category !== undefined) {
    filter.category = validateText(query.category, 'category').toLowerCase();
  }
  if (query.location !== undefined) {
    const location = validateText(query.location, 'location');
    const escaped = location.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.location = { $regex: escaped, $options: 'i' };
  }
  if (query.dateFrom !== undefined || query.dateTo !== undefined) {
    filter.date = {};
    if (query.dateFrom !== undefined) filter.date.$gte = parseDate(query.dateFrom, 'dateFrom');
    if (query.dateTo !== undefined) filter.date.$lte = parseDate(query.dateTo, 'dateTo', true);
    if (filter.date.$gte && filter.date.$lte && filter.date.$gte > filter.date.$lte) {
      throw new HttpError(400, 'dateFrom no puede ser posterior a dateTo');
    }
  }
  const page = parsePositiveInteger(query.page, 'page', 1);
  const limit = parsePositiveInteger(query.limit, 'limit', 10, MAX_LIMIT);
  if (!Number.isSafeInteger((page - 1) * limit)) {
    throw new HttpError(400, 'La página solicitada está fuera del rango permitido');
  }
  const sortValue = query.sort === undefined ? 'date' : query.sort;
  if (typeof sortValue !== 'string') throw new HttpError(400, 'Ordenamiento inválido');
  const descending = sortValue.startsWith('-');
  const sortField = descending ? sortValue.slice(1) : sortValue;
  if (!SORT_FIELDS.includes(sortField)) throw new HttpError(400, 'Ordenamiento inválido');
  return { filter, page, limit, sort: { [sortField]: descending ? -1 : 1, _id: 1 } };
}

function ensureEditable(event) {
  if (event.status === EVENT_STATUS.CANCELLED || event.status === EVENT_STATUS.FINISHED) {
    throw new HttpError(400, 'No se puede modificar un evento cancelado o finalizado');
  }
}

export class EventsService {
  constructor(repository) {
    this.repository = repository;
  }

  async list(query = {}) {
    const { filter, ...options } = buildListOptions(query);
    const { data, total } = await this.repository.findAll(filter, options);
    const { page, limit } = options;
    return { data, page, limit, total, totalPages: Math.ceil(total / limit) };
  }

  async getById(id) {
    validateObjectId(id);
    const event = await this.repository.findById(id);
    if (!event) throw new HttpError(404, 'Evento no encontrado');
    return event;
  }

  async create(body, organizerId) {
    const event = validateEventFields(body, true);
    const status = Object.hasOwn(body, 'status') ? validateStatus(body.status) : EVENT_STATUS.DRAFT;
    if (![EVENT_STATUS.DRAFT, EVENT_STATUS.PUBLISHED].includes(status)) {
      throw new HttpError(400, 'Un evento nuevo debe estar en draft o published');
    }
    return this.repository.create({ ...event, status, organizer: organizerId });
  }

  async saveChanges(event, changes) {
    const updated = await this.repository.update(event, changes);
    if (!updated)
      throw new HttpError(409, 'El evento cambió durante la solicitud; vuelve a consultarlo');
    return updated;
  }

  async update(event, body) {
    ensureEditable(event);
    if (new Date(event.date) <= new Date()) {
      throw new HttpError(400, 'No se puede editar un evento cuya fecha ya pasó');
    }
    validateBody(body);
    if (Object.hasOwn(body, 'status')) {
      throw new HttpError(400, 'El estado se modifica mediante PATCH /api/events/:id/status');
    }
    const changes = validateEventFields(body);
    if (changes.capacity !== undefined && changes.capacity < event.capacity) {
      const confirmed = await this.repository.countConfirmedEnrollments(event._id);
      if (changes.capacity < confirmed) {
        throw new HttpError(400, 'La capacidad no puede ser menor a las inscripciones confirmadas');
      }
    }
    return this.saveChanges(event, changes);
  }

  async updateStatus(event, body) {
    ensureEditable(event);
    validateBody(body);
    const status = validateStatus(body.status);
    if (status === event.status) return event;
    if (!TRANSITIONS[event.status]?.includes(status)) {
      throw new HttpError(400, 'Transición de estado no permitida');
    }
    const elapsed = new Date(event.date) <= new Date();
    if (elapsed && [EVENT_STATUS.PUBLISHED, EVENT_STATUS.CANCELLED].includes(status)) {
      throw new HttpError(400, 'No se puede publicar o cancelar un evento cuya fecha ya pasó');
    }
    if (!elapsed && status === EVENT_STATUS.FINISHED) {
      throw new HttpError(400, 'No se puede finalizar un evento cuya fecha aún no ha llegado');
    }
    return this.saveChanges(event, { status });
  }
}

export const eventsService = new EventsService(eventsRepository);
