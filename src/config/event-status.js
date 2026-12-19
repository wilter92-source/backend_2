export const EVENT_STATUS = Object.freeze({
  DRAFT: 'draft',
  PUBLISHED: 'published',
  CANCELLED: 'cancelled',
  FINISHED: 'finished'
});

export const eventStatuses = Object.freeze(Object.values(EVENT_STATUS));
