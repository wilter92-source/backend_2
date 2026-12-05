import { eventsDao } from '../dao/events.dao.js';

export class EventsRepository {
  constructor(dao) {
    this.dao = dao;
  }

  findAll() {
    return this.dao.findAll();
  }

  findById(id) {
    return this.dao.findById(id);
  }

  create(event) {
    return this.dao.create(event);
  }

  update(id, changes) {
    return this.dao.update(id, changes);
  }

  delete(id) {
    return this.dao.delete(id);
  }
}

export const eventsRepository = new EventsRepository(eventsDao);
