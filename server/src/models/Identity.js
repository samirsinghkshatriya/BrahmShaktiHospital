import mongoose from 'mongoose';

const identitySchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['GUEST', 'REGISTERED', 'LINKED'],
      required: true,
      default: 'GUEST',
      index: true
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    mobile: {
      type: String,
      default: '',
      trim: true
    },
    mobileVerifiedAt: {
      type: Date,
      default: null
    },
    email: {
      type: String,
      default: '',
      lowercase: true,
      trim: true
    },
    emailVerifiedAt: {
      type: Date,
      default: null
    },
    linkedAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

// Ensure at most one canonical REGISTERED identity per user
identitySchema.index(
  { userId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      type: 'REGISTERED',
      userId: { $type: 'objectId' }
    }
  }
);

identitySchema.index({ email: 1 });
identitySchema.index({ mobile: 1 });

export const Identity =
  mongoose.models.Identity || mongoose.model('Identity', identitySchema);
export default Identity;
