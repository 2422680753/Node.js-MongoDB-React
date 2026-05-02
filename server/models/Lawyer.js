const mongoose = require('mongoose');

const lawyerSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  licenseNumber: {
    type: String,
    required: true,
    unique: true
  },
  specialization: [{
    type: String,
    required: true
  }],
  experienceYears: {
    type: Number,
    required: true
  },
  education: [{
    degree: String,
    university: String,
    year: Number
  }],
  certifications: [{
    name: String,
    issuingAuthority: String,
    date: Date
  }],
  hourlyRate: {
    type: Number,
    required: true
  },
  bio: {
    type: String
  },
  languages: [{
    type: String
  }],
  location: {
    type: String
  },
  rating: {
    type: Number,
    default: 0,
    min: 0,
    max: 5
  },
  reviewCount: {
    type: Number,
    default: 0
  },
  isAvailable: {
    type: Boolean,
    default: true
  },
  isVerified: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Lawyer', lawyerSchema);
