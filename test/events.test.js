import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import mongoose from 'mongoose';

process.env.JWT_SECRET = 'escena-guayaquil-test-only';
process.env.NODE_ENV = 'test';

const { default: app } = await import('../src/app.js');
const { Event } = await import('../src/models/Event.js');
const { eventsRepository } = await import('../src/repositories/events.repository.js');
const { sessionsService } = await import('../src/services/sessions.service.js');
const { generateToken } = await import('../src/utils/jwt.js');

const ids = {
  user: '000000000000000000000001',
  owner: '000000000000000000000002',
  other: '000000000000000000000003',
  admin: '000000000000000000000004',
  event: '000000000000000000000005'
};

const accounts = {
  [ids.user]: { id: ids.user, role: 'user' },
  [ids.owner]: { id: ids.owner, role: 'organizer' },
  [ids.other]: { id: ids.other, role: 'organizer' },
  [ids.admin]: { id: ids.admin, role: 'admin' }
};

const futureDate = () => new Date(Date.now() + 86400000 * 30).toISOString();
const pastDate = () => new Date(Date.now() - 86400000).toISOString();

function validEvent(overrides = {}) {
  return {
    title: 'Taller de fotografía',
    description: 'Recorrido por el centro de Guayaquil',
    category: 'workshop',
    date: futureDate(),
    location: 'Malecón 2000',
    capacity: 40,
    price: 0,
    ...overrides
  };
}

class MemoryEventsDAO {
  constructor() {
    this.events = new Map();
    this.enrollments = 0;
  }

  async findAll(filter, { page, limit, sort }) {
    const data = [...this.events.values()].filter((event) => {
      if (filter.status && event.status !== filter.status) return false;
      if (filter.category && event.category !== filter.category) return false;
      if (
        filter.location &&
        !new RegExp(filter.location.$regex, filter.location.$options).test(event.location)
      ) {
        return false;
      }
      if (filter.date?.$gte && new Date(event.date) < filter.date.$gte) return false;
      if (filter.date?.$lte && new Date(event.date) > filter.date.$lte) return false;
      return true;
    });
    const [field, direction] = Object.entries(sort)[0];
    data.sort((a, b) => (a[field] > b[field] ? 1 : a[field] < b[field] ? -1 : 0) * direction);
    return { data: data.slice((page - 1) * limit, page * limit), total: data.length };
  }

  async findById(id) {
    return this.events.get(String(id)) ?? null;
  }

  async create(event) {
    const document = new Event(event);
    await document.validate();
    const item = { ...document.toObject(), _id: String(document._id), updatedAt: new Date() };
    this.events.set(item._id, item);
    return item;
  }

  async update(event, changes) {
    const current = this.events.get(event._id);
    if (!current || current.status !== event.status || current.updatedAt !== event.updatedAt)
      return null;
    const item = { ...current, ...changes, updatedAt: new Date() };
    await new Event(item).validate();
    this.events.set(item._id, item);
    return item;
  }

  async countConfirmedEnrollments() {
    return this.enrollments;
  }
}

let server;
let baseUrl;
let dao;
const originalDAO = eventsRepository.dao;
const originalGetCurrentUser = sessionsService.getCurrentUser;

before(async () => {
  sessionsService.getCurrentUser = async (id) => accounts[id] ?? null;
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}/api/events`;
});

beforeEach(() => {
  dao = new MemoryEventsDAO();
  eventsRepository.dao = dao;
  dao.events.set(ids.event, {
    ...validEvent(),
    _id: ids.event,
    organizer: ids.owner,
    status: 'published',
    updatedAt: new Date()
  });
});

after(async () => {
  eventsRepository.dao = originalDAO;
  sessionsService.getCurrentUser = originalGetCurrentUser;
  await new Promise((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve()))
  );
});

async function request(path = '', { method = 'GET', actor, body } = {}) {
  const headers = {};
  if (actor) headers.Cookie = `currentUser=${generateToken(accounts[actor])}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(baseUrl + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { code: response.status, body: await response.json() };
}

test('un usuario sin sesión recibe 401 y un user recibe 403 al crear', async () => {
  assert.equal((await request('', { method: 'POST', body: validEvent() })).code, 401);
  assert.equal(
    (await request('', { method: 'POST', actor: ids.user, body: validEvent() })).code,
    403
  );
});

test('rechaza fechas pasadas, capacidad cero, precio negativo y campos obligatorios vacíos', async () => {
  for (const body of [
    validEvent({ date: pastDate() }),
    validEvent({ capacity: 0 }),
    validEvent({ capacity: 1.5 }),
    validEvent({ price: -1 }),
    validEvent({ description: '' }),
    validEvent({ category: null }),
    validEvent({ status: 'active' }),
    validEvent({ status: 'finished' })
  ]) {
    const response = await request('', { method: 'POST', actor: ids.owner, body });
    assert.equal(response.code, 400, JSON.stringify(body));
  }
});

test('crea un borrador y asigna el organizador desde la sesión', async () => {
  const response = await request('', {
    method: 'POST',
    actor: ids.owner,
    body: validEvent({ organizer: ids.other })
  });
  assert.equal(response.code, 201);
  assert.equal(String(response.body.payload.organizer), ids.owner);
  assert.equal(response.body.payload.status, 'draft');
  assert.equal(response.body.payload.price, 0);
});

test('el organizador propietario y admin actualizan; otro organizador recibe 403', async () => {
  const path = '/' + ids.event;
  const body = { title: 'Nuevo título', organizer: ids.other };
  assert.equal((await request(path, { method: 'PUT', actor: ids.other, body })).code, 403);
  const owner = await request(path, { method: 'PUT', actor: ids.owner, body });
  assert.equal(owner.code, 200);
  assert.equal(owner.body.payload.title, body.title);
  assert.equal(owner.body.payload.organizer, ids.owner);
  assert.equal(
    (await request(path, { method: 'PUT', actor: ids.admin, body: { price: 10 } })).code,
    200
  );
});

test('cancela sin eliminar y bloquea modificaciones posteriores, incluso para admin', async () => {
  const path = '/' + ids.event;
  const statusPath = path + '/status';
  assert.equal(
    (
      await request(statusPath, {
        method: 'PATCH',
        actor: ids.other,
        body: { status: 'cancelled' }
      })
    ).code,
    403
  );
  const cancelled = await request(statusPath, {
    method: 'PATCH',
    actor: ids.owner,
    body: { status: 'cancelled' }
  });
  assert.equal(cancelled.code, 200);
  assert.equal(cancelled.body.payload.status, 'cancelled');
  assert.equal((await request(path)).body.payload.status, 'cancelled');
  assert.equal(
    (
      await request(statusPath, {
        method: 'PATCH',
        actor: ids.admin,
        body: { status: 'published' }
      })
    ).code,
    400
  );
  assert.equal(
    (await request(path, { method: 'PUT', actor: ids.admin, body: { title: 'Otro' } })).code,
    400
  );
  assert.equal((await request(path, { method: 'DELETE', actor: ids.admin })).code, 404);
});

test('publica borradores futuros y finaliza eventos publicados de fecha pasada', async () => {
  const path = '/' + ids.event + '/status';
  const event = dao.events.get(ids.event);
  event.status = 'draft';
  assert.equal(
    (await request(path, { method: 'PATCH', actor: ids.owner, body: { status: 'published' } }))
      .code,
    200
  );
  assert.equal(
    (await request(path, { method: 'PATCH', actor: ids.owner, body: { status: 'finished' } })).code,
    400
  );
  dao.events.get(ids.event).date = pastDate();
  assert.equal(
    (await request(path, { method: 'PATCH', actor: ids.owner, body: { status: 'cancelled' } }))
      .code,
    400
  );
  assert.equal(
    (await request(path, { method: 'PATCH', actor: ids.owner, body: { status: 'finished' } })).code,
    200
  );
});

test('rechaza editar con fecha pasada, precio inválido, estado en PUT o cupo inferior a inscripciones', async () => {
  dao.enrollments = 20;
  for (const body of [
    { date: pastDate() },
    { capacity: 19 },
    { price: -1 },
    { status: 'cancelled' }
  ]) {
    assert.equal(
      (await request('/' + ids.event, { method: 'PUT', actor: ids.owner, body })).code,
      400
    );
  }
});

test('lista eventos con filtros, paginación, orden y metadatos', async () => {
  for (let i = 1; i <= 9; i++) {
    await dao.create({ ...validEvent({ price: i }), organizer: ids.owner, status: 'published' });
  }
  await dao.create({
    ...validEvent({ category: 'concert' }),
    organizer: ids.owner,
    status: 'published'
  });
  const result = await request(
    '?status=published&category=workshop&location=malec%C3%B3n&dateFrom=' +
      encodeURIComponent(new Date(Date.now() + 86400000).toISOString()) +
      '&page=2&limit=5&sort=-price'
  );
  assert.equal(result.code, 200);
  assert.equal(result.body.page, 2);
  assert.equal(result.body.limit, 5);
  assert.equal(result.body.total, 10);
  assert.equal(result.body.totalPages, 2);
  assert.deepEqual(
    result.body.data.map((event) => event.price),
    [4, 3, 2, 1, 0]
  );
  assert.equal((await request('?location=%2E%2A')).body.total, 0);
});

test('valida parámetros de listado e identificadores', async () => {
  for (const query of [
    '?page=0',
    '?limit=101',
    '?sort=password',
    '?status=active',
    '?dateFrom=invalid',
    '?dateFrom=2028-01-02&dateTo=2028-01-01',
    '?category[$ne]=workshop'
  ]) {
    assert.equal((await request(query)).code, 400, query);
  }
  assert.equal((await request('/invalid')).code, 400);
  assert.equal((await request('/000000000000000000000099')).code, 404);
});

test('el modelo exige los campos y restringe tipos, estados y relación con User', async () => {
  const valid = new Event({ ...validEvent(), organizer: new mongoose.Types.ObjectId(ids.owner) });
  await valid.validate();
  assert.equal(Event.schema.path('organizer').options.ref, 'User');
  for (const changes of [
    { category: undefined },
    { description: '' },
    { price: -1 },
    { capacity: 0 },
    { status: 'active' }
  ]) {
    await assert.rejects(new Event({ ...validEvent(changes), organizer: ids.owner }).validate());
  }
});
