/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * KhaanaHub — Per-User KhaanaAI Chat History & Preference Profile Model
 * ═══════════════════════════════════════════════════════════════════════════════
 */

const mongoose = require('mongoose');
const { Schema } = mongoose;

const ChatMessageSchema = new Schema(
  {
    role: {
      type: String,
      enum: ['user', 'assistant'],
      required: true,
    },
    text: {
      type: String,
      required: true,
    },
    combos: {
      type: [Schema.Types.Mixed],
      default: [],
    },
    items: {
      type: [Schema.Types.Mixed],
      default: [],
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const ChatHistorySchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    messages: {
      type: [ChatMessageSchema],
      default: [],
    },
    dietaryPreference: {
      type: String,
      enum: ['any', 'veg', 'nonveg'],
      default: 'any',
    },
    savedBudget: {
      type: Number,
      default: null,
    },
    favoriteCuisines: {
      type: [String],
      default: [],
    },
    lastCity: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('ChatHistory', ChatHistorySchema);
