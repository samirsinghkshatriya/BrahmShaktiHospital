import mongoose from 'mongoose';

const guestSessionSchema = new mongoose.Schema(
  {
    identityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Identity',
      required: true,
      index: true
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    expiresAt: {
      type: Date,
      required: true
    },
    revokedAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

// MongoDB TTL index for automatic cleanup of expired guest sessions
guestSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const GuestSession =
  mongoose.models.GuestSession || mongoose.model('GuestSession', guestSessionSchema);
export default GuestSession;
