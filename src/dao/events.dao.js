import { Event } from '../models/Event.js';

export class EventsDAO {
  findAll() {
    return Event.find();
  }

  findById(id) {
    return Event.findById(id);
  }

  create(event) {
    return Event.create(event);
  }

  update(id, changes) {
    return Event.findByIdAndUpdate(id, changes, { new: true, runValidators: true });
  }

  delete(id) {
    return Event.findByIdAndDelete(id);
  }
}

export const eventsDao = new EventsDAO();
