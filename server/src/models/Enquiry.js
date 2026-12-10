import mongoose from 'mongoose';

const enquirySchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: [
        'appointment_consultation',
        'general_enquiry',
        'international_patient',
        'callback_request',
        'pharmacy_order',
        'pharmacy_prescription',
        'blood_availability_enquiry'
      ],
      default: 'general_enquiry'
    },
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true },
    department: { type: String },
    doctorName: { type: String },
    preferredDate: { type: String },
    country: { type: String, default: 'India' },
    message: { type: String, trim: true },
    status: {
      type: String,
      enum: ['received', 'acknowledged', 'in_review', 'resolved'],
      default: 'received'
    },
    referenceNumber: {
      type: String,
      unique: true
    },
    identityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Identity',
      default: null,
      index: true
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true
    },
    isGuest: {
      type: Boolean,
      default: true
    },
    patientIdentityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Identity',
      default: null,
      index: true
    },
    familyMemberId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FamilyMember',
      default: null,
      index: true
    },
    requestedForName: {
      type: String,
      default: ''
    },
    requestedForRelationship: {
      type: String,
      default: ''
    }
  },
  { timestamps: true }
);

export const Enquiry = mongoose.model('Enquiry', enquirySchema);
