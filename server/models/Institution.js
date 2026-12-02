import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  _id: { type: String, default: 'institution' },
  name: { type: String, trim: true, maxlength: 160, default: '' },
  logo: { type: String, default: '' },
  contactEmail: { type: String, trim: true, maxlength: 254, default: '' },
  contactPhone: { type: String, trim: true, maxlength: 40, default: '' },
  departments: { type: [String], default: ['Computer Science', 'Information Technology', 'Electronics','Mechanical','Psychology','Arts & Humanities','Engineering', 'Business', 'Design', 'Other'] },
  programs: [String],
  batches: [Number],
  studentReview: { type: Boolean, default: false },
  alumniEnrollment: { type: Boolean, default: false },
}, { versionKey: false });
export const Institution = mongoose.model('Institution', schema);
export async function settings() {
  return await Institution.findById('institution').lean() || new Institution().toObject();
}
