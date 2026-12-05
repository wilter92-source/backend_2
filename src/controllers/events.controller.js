import { eventsService } from '../services/events.service.js';

export async function getEvents(req, res, next) {
  try {
    const events = await eventsService.list();
    res.status(200).json({ status: 'success', payload: events });
  } catch (error) {
    next(error);
  }
}

export async function getEventById(req, res, next) {
  try {
    const event = await eventsService.getById(req.params.id);
    res.status(200).json({ status: 'success', payload: event });
  } catch (error) {
    next(error);
  }
}

export async function createEvent(req, res, next) {
  try {
    const event = await eventsService.create(req.body, req.user.id);
    res.status(201).json({ status: 'success', payload: event });
  } catch (error) {
    next(error);
  }
}

export async function updateEvent(req, res, next) {
  try {
    const event = await eventsService.update(req.event.id, req.body);
    res.status(200).json({ status: 'success', payload: event });
  } catch (error) {
    next(error);
  }
}

export async function deleteEvent(req, res, next) {
  try {
    await eventsService.delete(req.event.id);
    res.status(200).json({ status: 'success', message: 'Evento eliminado' });
  } catch (error) {
    next(error);
  }
}
