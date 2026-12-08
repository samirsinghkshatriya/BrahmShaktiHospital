import mongoose from 'mongoose';

const transactionClaimSchema = new mongoose.Schema(
  {
    transactionId: {
      type: String,
      required: true,
      trim: true
    },
    serviceModule: {
      type: String,
      enum: ['blood_request', 'blood_donation', 'pharmacy_order', 'pharmacy_prescription'],
      required: true
    },
    claimedByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    sourceIdentityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Identity',
      default: null
    },
    verificationMethod: {
      type: String,
      enum: ['guest_session', 'email_otp', 'reference_and_contact'],
      required: true
    },
    status: {
      type: String,
      enum: ['pending', 'claimed', 'rejected'],
      default: 'claimed'
    },
    claimedAt: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: true }
);

// Prevent multiple claims on the same transaction
transactionClaimSchema.index(
  { transactionId: 1, serviceModule: 1 },
  { unique: true }
);

export const TransactionClaim =
  mongoose.models.TransactionClaim ||
  mongoose.model('TransactionClaim', transactionClaimSchema);
export default TransactionClaim;
