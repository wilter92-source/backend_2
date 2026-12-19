import { eventsService } from '../services/events.service.js';

export async function getEvents(req, res, next) {
  try {
    const events = await eventsService.list(req.query);
    res.status(200).json({ status: 'success', ...events });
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
    const event = await eventsService.update(req.event, req.body);
    res.status(200).json({ status: 'success', payload: event });
  } catch (error) {
    next(error);
  }
}

export async function updateEventStatus(req, res, next) {
  try {
    const event = await eventsService.updateStatus(req.event, req.body);
    res.status(200).json({ status: 'success', payload: event });
  } catch (error) {
    next(error);
  }
}
