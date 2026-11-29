/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * KhaanaHub — MenuItem Model
 * ═══════════════════════════════════════════════════════════════════════════════
 */

const mongoose = require('mongoose');
const { Schema } = mongoose;

const MenuItemSchema = new Schema(
  {
    restaurantId: {
      type: Schema.Types.ObjectId,
      ref: 'Restaurant',
      required: [true, 'Restaurant reference is required'],
      index: true,
    },

    name: {
      type: String,
      required: [true, 'Item name is required'],
      trim: true,
      maxlength: [150, 'Item name cannot exceed 150 characters'],
    },

    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },

    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [1, 'Price must be at least ₹1'],
    },

    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: {
        values: [
          'Recommended',
          'Starters',
          'Main Course',
          'Desserts',
          'Beverages',
          'Breads',
          'Rice & Biryani',
          'Combos',
          'Sides',
          'Snacks',
        ],
        message: '{VALUE} is not a valid category',
      },
    },

    isVeg: {
      type: Boolean,
      required: true,
      default: true,
    },

    inStock: {
      type: Boolean,
      default: true,
    },

    preparationTimeMinutes: {
      type: Number,
      default: 15,
      min: [1, 'Preparation time must be at least 1 minute'],
      max: [120, 'Preparation time cannot exceed 120 minutes'],
    },

    image: {
      type: String,
      default: '',
    },

    // ── Extras (for future expandability) ────────────────────────────────
    tags: {
      type: [String],
      default: [],
    },

    isBestseller: {
      type: Boolean,
      default: false,
    },

    displayOrder: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// ─── Indexes ─────────────────────────────────────────────────────────────────
MenuItemSchema.index({ restaurantId: 1, category: 1 });  // composite — menu page queries
MenuItemSchema.index({ restaurantId: 1, isVeg: 1 });      // veg filter queries
MenuItemSchema.index({ name: 'text', description: 'text' }); // full-text search

// ─── Virtuals ────────────────────────────────────────────────────────────────
MenuItemSchema.virtual('restaurant', {
  ref: 'Restaurant',
  localField: 'restaurantId',
  foreignField: '_id',
  justOne: true,
});

module.exports = mongoose.model('MenuItem', MenuItemSchema);
