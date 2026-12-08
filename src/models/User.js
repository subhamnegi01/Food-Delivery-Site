/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * KhaanaHub — User Model
 * ═══════════════════════════════════════════════════════════════════════════════
 */

const mongoose = require('mongoose');
const { Schema } = mongoose;

// ─── Sub-schemas ─────────────────────────────────────────────────────────────

const AddressSchema = new Schema(
  {
    label: {
      type: String,
      enum: ['Home', 'Work', 'Other'],
      default: 'Home',
    },
    street: { type: String, required: true, trim: true },
    landmark: { type: String, trim: true, default: '' },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    postalCode: {
      type: String,
      required: true,
      match: [/^\d{6}$/, 'Postal code must be a 6-digit number'],
    },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: true,
        validate: {
          validator: (v) => v.length === 2,
          message: 'Coordinates must be [longitude, latitude]',
        },
      },
    },
    isDefault: { type: Boolean, default: false },
  },
  { _id: true }
);

const UserCartItemSchema = new Schema(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    isVeg: { type: Boolean, default: true },
    quantity: { type: Number, required: true, min: 1, max: 50 },
  },
  { _id: false }
);

const UserCartSchema = new Schema(
  {
    restaurantId: { type: String, default: '' },
    restaurantName: { type: String, default: '' },
    restaurantSlug: { type: String, default: '' },
    items: { type: [UserCartItemSchema], default: [] },
  },
  { _id: false }
);

// ─── Main Schema ─────────────────────────────────────────────────────────────

const UserSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },

    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      validate: {
        validator: (v) =>
          /^[a-z0-9._%+-]+@gmail\.com$/i.test(v) ||
          v === 'user@khaanahub.com' ||
          v === 'admin@khaanahub.com' ||
          v === 'delivery@khaanahub.com',
        message: 'Email address must end with @gmail.com',
      },
    },

    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      match: [/^\d{10}$/, 'Phone number must be a valid 10-digit mobile number'],
    },

    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false, // exclude from queries by default
    },

    role: {
      type: String,
      enum: {
        values: ['customer', 'restaurant_owner', 'delivery_partner', 'delivery', 'admin'],
        message: '{VALUE} is not a valid role',
      },
      default: 'customer',
    },

    avatar: { type: String, default: '' },

    addresses: {
      type: [AddressSchema],
      validate: {
        validator: (arr) => arr.length <= 10,
        message: 'A user cannot have more than 10 saved addresses',
      },
    },

    cart: {
      type: UserCartSchema,
      default: () => ({ restaurantId: '', restaurantName: '', restaurantSlug: '', items: [] }),
    },

    usedPromoCodes: {
      type: [String],
      default: [],
    },

    isGoldVip: { type: Boolean, default: false },
    goldVipExpiresAt: { type: Date, default: null },
    goldVipPayment: {
      amount: { type: Number, default: 0 },
      paymentMethod: { type: String, default: '' },
      transactionId: { type: String, default: '' },
      paidAt: { type: Date, default: null },
    },

    isActive: { type: Boolean, default: true },
    accountStatus: {
      type: String,
      enum: ['approved', 'pending', 'rejected'],
      default: 'approved',
      index: true,
    },
    approvalReviewedAt: { type: Date, default: null },
    approvalReviewedBy: { type: String, default: '' },
    lastLoginAt: { type: Date },

    deliveryProfile: {
      partnerId: { type: String, default: '' },
      isOnline: { type: Boolean, default: false },
      isOnDuty: { type: Boolean, default: false },
      vehicleType: { type: String, default: 'Honda Activa EV' },
      vehicleNumber: { type: String, default: 'DL-01-EV-4821' },
      assignedCity: { type: String, trim: true, default: 'Delhi NCR' },
      assignedZone: { type: String, default: 'Delhi NCR (Connaught Place & Central)' },
      requestedCityTransfer: {
        city: { type: String, default: '' },
        status: { type: String, enum: ['none', 'pending', 'approved', 'rejected'], default: 'none' },
        requestedAt: { type: Date, default: null },
      },
      rating: { type: Number, default: 4.9 },
      walletBalance: { type: Number, default: 1480 },
      codCashOnHand: { type: Number, default: 450 },
      kyc: {
        aadhaar: { type: String, default: 'verified' },
        drivingLicense: { type: String, default: 'verified' },
        rc: { type: String, default: 'verified' },
      },
    },
  },
  {
    timestamps: true, // createdAt, updatedAt
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// ─── Indexes ─────────────────────────────────────────────────────────────────
UserSchema.index({ phone: 1 });
UserSchema.index({ role: 1 });
UserSchema.index({ 'addresses.location': '2dsphere' });

// ─── Virtuals ────────────────────────────────────────────────────────────────
UserSchema.virtual('defaultAddress').get(function () {
  if (!this.addresses || this.addresses.length === 0) return null;
  return this.addresses.find((a) => a.isDefault) || this.addresses[0];
});

// ─── Pre-save Middleware ─────────────────────────────────────────────────────
// Ensure only one address is marked as default
UserSchema.pre('save', async function () {
  if (this.addresses && this.addresses.length > 0) {
    const defaults = this.addresses.filter((a) => a.isDefault);
    if (defaults.length === 0) {
      this.addresses[0].isDefault = true;
    } else if (defaults.length > 1) {
      // Keep only the last one as default
      defaults.slice(0, -1).forEach((a) => { a.isDefault = false; });
    }
  }
});

module.exports = mongoose.model('User', UserSchema);
