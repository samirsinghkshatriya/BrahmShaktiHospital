import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  username: {
    type: String,
    lowercase: true,
    trim: true,
    sparse: true,
    unique: true
  },
  emailVerified: {
    type: Boolean,
    default: false
  },
  password: {
    type: String,
    required: true
  },
  role: {
    type: String,
    enum: [
      'superadmin',
      'admin',
      'doctor',
      'staff',
      'pharmacist',
      'supplier',
      'receptionist',
      'blood_bank_technician',
      'laboratory_technician',
      'patient'
    ],
    default: 'patient',
    index: true
  },
  permissions: {
    type: [String],
    default: []
  },
  staffCategory: {
    type: String,
    enum: ['', 'reception', 'pharmacy', 'blood_bank', 'laboratory', 'billing', 'support'],
    default: ''
  },
  employeeId: {
    type: String,
    default: '',
    index: true
  },
  departmentId: {
    type: String,
    default: '',
    index: true
  },
  designation: {
    type: String,
    default: ''
  },
  phone: {
    type: String,
    default: ''
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'suspended'],
    default: 'active'
  },
  doctorId: {
    type: String,
    default: null
  },
  patientId: {
    type: String,
    default: null
  },
  mustChangePassword: {
    type: Boolean,
    default: false
  },
  passwordChangedAt: {
    type: Date,
    default: null
  },
  lastLoginAt: {
    type: Date,
    default: null
  },
  temporaryCredentialExpiresAt: {
    type: Date,
    default: null
  },
  deactivatedAt: {
    type: Date,
    default: null
  },
  createdByUserId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
    index: true
  },
  doctorProfileId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Doctor',
    default: null,
    index: true
  },
  avatar: {
    type: String,
    default: ''
  },
  bloodGroup: {
    type: String,
    default: ''
  },
  gender: {
    type: String,
    default: ''
  },
  dateOfBirth: {
    type: String,
    default: ''
  },
  address: {
    type: String,
    default: ''
  },
  pinCode: {
    type: String,
    default: ''
  }
}, {
  timestamps: true
});

userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (err) {
    next(err);
  }
});

userSchema.methods.comparePassword = async function(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

export default mongoose.models.User || mongoose.model('User', userSchema);
