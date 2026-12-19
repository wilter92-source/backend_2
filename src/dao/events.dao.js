import { Event } from '../models/Event.js';
import { Enrollment } from '../models/Enrollment.js';

export class EventsDAO {
  async findAll(filter, { page, limit, sort }) {
    const [data, total] = await Promise.all([
      Event.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit),
      Event.countDocuments(filter)
    ]);
    return { data, total };
  }

  findById(id) {
    return Event.findById(id);
  }

  create(event) {
    return Event.create(event);
  }

  update(event, changes) {
    return Event.findOneAndUpdate(
      { _id: event._id, status: event.status, updatedAt: event.updatedAt },
      { $set: changes },
      { new: true, runValidators: true }
    );
  }

  countConfirmedEnrollments(eventId) {
    return Enrollment.countDocuments({ event: eventId, status: 'confirmed' });
  }
}

export const eventsDao = new EventsDAO();
