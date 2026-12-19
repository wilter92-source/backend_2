import { eventsDao } from '../dao/events.dao.js';

export class EventsRepository {
  constructor(dao) {
    this.dao = dao;
  }

  findAll(filter, options) {
    return this.dao.findAll(filter, options);
  }

  findById(id) {
    return this.dao.findById(id);
  }

  create(event) {
    return this.dao.create(event);
  }

  update(event, changes) {
    return this.dao.update(event, changes);
  }

  countConfirmedEnrollments(eventId) {
    return this.dao.countConfirmedEnrollments(eventId);
  }
}

export const eventsRepository = new EventsRepository(eventsDao);
