import mongoose from 'mongoose';
import { EVENT_STATUS, eventStatuses } from '../config/event-status.js';

const eventSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true, lowercase: true },
    date: { type: Date, required: true },
    location: { type: String, required: true, trim: true },
    capacity: { type: Number, required: true, min: 1, validate: Number.isInteger },
    price: { type: Number, required: true, min: 0, validate: Number.isFinite },
    organizer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      immutable: true
    },
    status: { type: String, enum: eventStatuses, default: EVENT_STATUS.DRAFT, required: true }
  },
  { timestamps: true }
);

eventSchema.index({ date: 1 });
eventSchema.index({ status: 1, category: 1, date: 1 });

export const Event = mongoose.model('Event', eventSchema);
