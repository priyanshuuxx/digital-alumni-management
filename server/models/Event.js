import mongoose from 'mongoose';

const eventSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, trim: true, maxlength: 1200, default: '' },
  date: { type: Date, required: true },
  format: { type: String, enum: ['In person', 'Virtual', 'Hybrid'], default: 'In person' },
  category: { type: String, enum: ['community', 'workplace_visit'], default: 'community' },
  location: { type: String, trim: true, maxlength: 160, default: '' },
  capacity: { type: Number, min: 2, max: 10000, default: 100 },
  attendees: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  recordOrigin: { type: String, enum: ['manual', 'sample'], default: 'manual' },
}, { timestamps: true });

export default mongoose.model('Event', eventSchema);
