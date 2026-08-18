import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';

// Object-recognition history. Labels and scores only, never frames.
const detectionSchema = new mongoose.Schema(
  {
    _id: { type: String, default: randomUUID },
    userId: { type: String, required: true, index: true, ref: 'User' },
    objectName: { type: String, required: true, maxlength: 60 },
    confidence: { type: Number, required: true, min: 0, max: 1 },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false, _id: false },
);

export const Detection = mongoose.model('Detection', detectionSchema);
