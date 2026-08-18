import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';

const userSchema = new mongoose.Schema(
  {
    _id: { type: String, default: randomUUID },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 160 },
    // scrypt digest, never the PIN itself
    pinHash: { type: String, required: true, select: false },
    // averaged, L2-normalised 128-D face descriptor. Not an image, not reversible to one.
    faceTemplate: { type: [Number], default: null, select: false },
    faceEnrolledAt: { type: Date, default: null },
    faceSampleCount: { type: Number, default: 0 },
    // bumped to invalidate every issued token for this user
    tokenVersion: { type: Number, default: 0 },
    failedAttempts: { type: Number, default: 0 },
    lockedUntil: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false, _id: false },
);

userSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    faceEnrolled: Boolean(this.faceEnrolledAt),
    faceEnrolledAt: this.faceEnrolledAt,
    faceSampleCount: this.faceSampleCount,
    createdAt: this.createdAt,
  };
};

export const User = mongoose.model('User', userSchema);
