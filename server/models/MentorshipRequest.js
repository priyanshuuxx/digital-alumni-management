import mongoose from 'mongoose';

const mentorshipSchema = new mongoose.Schema({
  requester: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  mentor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  topic: { type: String, trim: true, required: true, maxlength: 120 },
  message: { type: String, trim: true, required: true, maxlength: 800 },
  status: { type: String, enum: ['Pending', 'Accepted', 'Declined', 'Scheduled', 'Cancelled', 'Completed'], default: 'Pending' },
  reservedAt: Date,
  goal: {type:String, maxlength:300, default:''},
  progress: {type:String, maxlength:1000, default:''},
  scheduledAt: { type: Date, default: null },
  meetingLink: { type: String, trim: true, maxlength: 500, default: '' },
}, { timestamps: true, optimisticConcurrency: true });

for (const participant of ['mentor', 'requester']) {
  mentorshipSchema.index({[participant]:1,reservedAt:1},{unique:true,partialFilterExpression:{reservedAt:{$type:'date'}}});
  mentorshipSchema.index({ [participant]: 1, scheduledAt: 1 }, { unique: true, partialFilterExpression: { status: 'Scheduled' } });
}

export default mongoose.model('MentorshipRequest', mentorshipSchema);
