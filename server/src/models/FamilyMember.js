import mongoose from 'mongoose';

const familyMemberSchema = new mongoose.Schema(
  {
    ownerUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    ownerIdentityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Identity',
      default: null
    },
    // Centralized Identity created for this family member so transactions
    // made on their behalf can be securely linked when they create their own account.
    memberIdentityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Identity',
      default: null,
      index: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    relationship: {
      type: String,
      enum: ['Spouse', 'Father', 'Mother', 'Child', 'Sibling', 'Parent', 'Relative', 'Other'],
      required: true,
      default: 'Other'
    },
    phone: {
      type: String,
      default: '',
      trim: true,
      index: true
    },
    email: {
      type: String,
      default: '',
      lowercase: true,
      trim: true,
      index: true
    },
    bloodGroup: {
      type: String,
      enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', ''],
      default: ''
    },
    age: {
      type: Number,
      default: null
    },
    gender: {
      type: String,
      enum: ['Male', 'Female', 'Other', ''],
      default: ''
    },
    // Populated once the family member registers or links their own individual account
    linkedUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true
    },
    linkedAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

export default mongoose.models.FamilyMember || mongoose.model('FamilyMember', familyMemberSchema);
