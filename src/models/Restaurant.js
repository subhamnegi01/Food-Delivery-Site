/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * KhaanaHub — Restaurant Model
 * ═══════════════════════════════════════════════════════════════════════════════
 */

const mongoose = require('mongoose');
const { Schema } = mongoose;

// ─── Supported Cities (must match frontend) ─────────────────────────────────
const SUPPORTED_CITIES = [
  'Delhi NCR',
  'Mumbai',
  'Bengaluru',
  'Hyderabad',
  'Kolkata',
  'Chennai',
  'Pune',
  'Jaipur',
  'Ahmedabad',
  'Chandigarh',
  'Lucknow',
  'Kochi',
  'Goa',
];

// ─── Sub-schemas ─────────────────────────────────────────────────────────────

const MenuCategorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    displayOrder: { type: Number, default: 0 },
  },
  { _id: true }
);

// ─── Main Schema ─────────────────────────────────────────────────────────────

const RestaurantSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, 'Restaurant name is required'],
      trim: true,
      maxlength: [150, 'Name cannot exceed 150 characters'],
    },

    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be URL-safe'],
    },

    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },

    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true,
      index: true,
    },

    state: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },

    address: {
      type: String,
      required: [true, 'Address is required'],
      trim: true,
    },

    landmark: { type: String, trim: true, default: '' },

    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: true,
      },
    },

    // ── Ratings & Delivery ─────────────────────────────────────────────────
    rating: {
      type: Number,
      default: 4.0,
      min: [0, 'Rating cannot be negative'],
      max: [5, 'Rating cannot exceed 5'],
    },
    ratingCount: { type: Number, default: 0, min: 0 },

    deliveryTimeMinutes: {
      type: String,
      default: '25-35',
      match: [/^\d+-\d+$/, 'Use format "min-max", e.g. "25-35"'],
    },

    costForTwo: {
      type: Number,
      required: [true, 'Cost for two is required'],
      min: [50, 'Cost for two must be at least ₹50'],
    },

    // ── Tags & Flags ───────────────────────────────────────────────────────
    cuisineTags: {
      type: [String],
      validate: {
        validator: (arr) => arr.length >= 1,
        message: 'At least one cuisine tag is required',
      },
    },

    isVegOnly: { type: Boolean, default: false },
    isAcceptingOrders: { type: Boolean, default: true },
    hasPromotions: { type: Boolean, default: false },
    isFeatured: { type: Boolean, default: false },

    // ── Media ──────────────────────────────────────────────────────────────
    images: {
      cover: { type: String, default: '' },
      logo: { type: String, default: '' },
      gallery: { type: [String], default: [] },
    },

    // ── Menu Structure ─────────────────────────────────────────────────────
    menuCategories: {
      type: [MenuCategorySchema],
      default: [
        { name: 'Recommended', displayOrder: 0 },
        { name: 'Starters', displayOrder: 1 },
        { name: 'Main Course', displayOrder: 2 },
        { name: 'Desserts', displayOrder: 3 },
        { name: 'Beverages', displayOrder: 4 },
      ],
    },

    // ── Operating Hours (optional future use) ──────────────────────────────
    openingTime: { type: String, default: '09:00' },
    closingTime: { type: String, default: '23:00' },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// ─── Indexes ─────────────────────────────────────────────────────────────────
RestaurantSchema.index({ location: '2dsphere' });
RestaurantSchema.index({ city: 1, rating: -1 });
RestaurantSchema.index({ cuisineTags: 1 });
RestaurantSchema.index({ isAcceptingOrders: 1, city: 1 });

// ─── Virtuals ────────────────────────────────────────────────────────────────
RestaurantSchema.virtual('menuItems', {
  ref: 'MenuItem',
  localField: '_id',
  foreignField: 'restaurantId',
});

// ─── Pre-save: auto-generate slug if missing ─────────────────────────────────
RestaurantSchema.pre('validate', async function () {
  if (!this.slug && this.name) {
    this.slug = this.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  }
});

module.exports = mongoose.model('Restaurant', RestaurantSchema);
module.exports.SUPPORTED_CITIES = SUPPORTED_CITIES;
