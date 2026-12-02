import mongoose from 'mongoose';

const participant = { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true };

const connectionSchema = new mongoose.Schema({
  key: { type: String, unique: true, required: true },
  from: participant,
  to: participant,
  status: { type: String, enum: ['pending', 'accepted'], default: 'pending' },
}, { timestamps: true });

export default mongoose.model('Connection', connectionSchema);
