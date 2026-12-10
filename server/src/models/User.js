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
      'pharmacist',
      'supplier',
      'receptionist',
      'blood_bank_technician',
      'laboratory_technician',
      'patient'
    ],
    default: 'patient'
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
