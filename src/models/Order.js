/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * KhaanaHub — Order Model
 * ═══════════════════════════════════════════════════════════════════════════════
 */

const mongoose = require('mongoose');
const { Schema } = mongoose;
const crypto = require('crypto');

// ─── Sub-schemas ─────────────────────────────────────────────────────────────

const OrderItemSchema = new Schema(
  {
    menuItemId: {
      type: Schema.Types.ObjectId,
      ref: 'MenuItem',
      required: true,
    },
    name: { type: String, required: true },
    unitPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1, max: 50 },
    subtotal: { type: Number, required: true, min: 0 },
    isVeg: { type: Boolean, default: true },
  },
  { _id: false }
);

const PricingSchema = new Schema(
  {
    itemTotal: { type: Number, required: true, min: 0 },
    deliveryFee: { type: Number, default: 0, min: 0 },
    platformFee: { type: Number, default: 0, min: 0 },
    taxes: { type: Number, default: 0, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    grandTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const PaymentSchema = new Schema(
  {
    method: {
      type: String,
      enum: {
        values: ['COD', 'UPI', 'CARD', 'NETBANKING'],
        message: '{VALUE} is not a supported payment method',
      },
      required: true,
    },
    transactionId: { type: String, default: '' },
    status: {
      type: String,
      enum: {
        values: ['pending', 'completed', 'failed', 'refunded'],
        message: '{VALUE} is not a valid payment status',
      },
      default: 'pending',
    },
  },
  { _id: false }
);

const DeliveryLocationSchema = new Schema(
  {
    addressText: { type: String, required: true },
    pincode: { type: String, trim: true, default: '' },
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: true,
      validate: {
        validator: (v) => v.length === 2,
        message: 'Coordinates must be [longitude, latitude]',
      },
    },
  },
  { _id: false }
);

const StatusTimestampsSchema = new Schema(
  {
    placedAt: { type: Date, default: Date.now },
    confirmedAt: { type: Date },
    preparingAt: { type: Date },
    readyForPickupAt: { type: Date },
    acceptedAt: { type: Date },
    pickedUpAt: { type: Date },
    shippedAt: { type: Date },
    outForDeliveryAt: { type: Date },
    deliveryIssueAt: { type: Date },
    deliveredAt: { type: Date },
    cancelledAt: { type: Date },
  },
  { _id: false }
);

// ─── Main Schema ─────────────────────────────────────────────────────────────

const ORDER_STATUSES = [
  'placed',
  'confirmed',
  'preparing',
  'ready_for_pickup',
  'accepted',
  'picked_up',
  'shipped',
  'out_for_delivery',
  'delivery_issue',
  'delivered',
  'cancelled',
];

const DELIVERY_STATUSES = [
  'Pending Rider',
  'Accepted',
  'Picked Up',
  'Out for Delivery',
  'Delivered',
  'Delivery Issue',
  'Cancelled',
];

const OrderSchema = new Schema(
  {
    orderId: {
      type: String,
      unique: true,
      index: true,
    },

    customerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Customer reference is required'],
      index: true,
    },

    customerName: {
      type: String,
      trim: true,
      default: '',
    },

    customerPhone: {
      type: String,
      trim: true,
      default: '',
    },

    restaurantId: {
      type: Schema.Types.ObjectId,
      ref: 'Restaurant',
      required: [true, 'Restaurant reference is required'],
      index: true,
    },

    restaurantName: {
      type: String,
      trim: true,
      default: '',
    },

    restaurantCity: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },

    city: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },

    deliveryPartnerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    assignedRiderName: {
      type: String,
      trim: true,
      default: '',
    },

    assignedRiderPhone: {
      type: String,
      trim: true,
      default: '',
    },

    assignedRiderRating: {
      type: Number,
      default: 4.9,
    },

    assignedRiderVehicle: {
      type: String,
      trim: true,
      default: '',
    },

    deliveryPin: {
      type: String,
      trim: true,
      default: '',
    },

    idempotencyKey: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },

    deliveryAddress: {
      type: String,
      trim: true,
      default: '',
    },

    totalAmount: {
      type: Number,
      default: 0,
      min: 0,
    },

    paymentMethod: {
      type: String,
      enum: ['COD', 'Prepaid', 'UPI', 'CARD', 'NETBANKING'],
      default: 'Prepaid',
    },

    deliveryStatus: {
      type: String,
      enum: {
        values: DELIVERY_STATUSES,
        message: '{VALUE} is not a valid delivery status',
      },
      default: 'Pending Rider',
      index: true,
    },

    items: {
      type: [OrderItemSchema],
      validate: {
        validator: (arr) => arr.length >= 1,
        message: 'Order must contain at least one item',
      },
    },

    pricing: {
      type: PricingSchema,
      required: true,
    },

    paymentDetails: {
      type: PaymentSchema,
      required: true,
    },

    orderStatus: {
      type: String,
      enum: {
        values: ORDER_STATUSES,
        message: '{VALUE} is not a valid order status',
      },
      default: 'placed',
      index: true,
    },

    deliveryLocation: {
      type: DeliveryLocationSchema,
      required: true,
    },

    statusTimestamps: {
      type: StatusTimestampsSchema,
      default: () => ({ placedAt: new Date() }),
    },

    specialInstructions: {
      type: String,
      trim: true,
      maxlength: [500, 'Instructions cannot exceed 500 characters'],
      default: '',
    },

    promoCode: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
      index: true,
    },

    cancellationReason: {
      type: String,
      trim: true,
      default: '',
    },

    cancelledBy: {
      type: String,
      enum: ['', 'customer', 'admin', 'restaurant'],
      default: '',
    },

    refundStatus: {
      type: String,
      enum: ['None', 'No Charge', 'Refund Initiated', 'Refunded'],
      default: 'None',
    },

    deliveryNote: {
      type: String,
      trim: true,
      maxlength: [300, 'Delivery note cannot exceed 300 characters'],
      default: '',
    },

    deliveryHistory: [
      {
        status: { type: String, required: true },
        note: { type: String, default: '' },
        updatedBy: { type: String, default: '' },
        updatedAt: { type: Date, default: Date.now },
      },
    ],

    estimatedDeliveryTime: {
      type: Number,
      default: 35,
      min: 5,
      max: 180,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// ─── Indexes ─────────────────────────────────────────────────────────────────
OrderSchema.index({ customerId: 1, createdAt: -1 });       // order history
OrderSchema.index({ restaurantId: 1, createdAt: -1 });     // restaurant dashboard
OrderSchema.index({ deliveryPartnerId: 1, orderStatus: 1 }); // driver assignment
OrderSchema.index({ orderStatus: 1, createdAt: -1 });       // admin panel

// ─── Auto-generate orderId ──────────────────────────────────────────────────
OrderSchema.pre('validate', async function () {
  if (!this.orderId) {
    // Format: KH-<YYMMDD>-<6 random hex>  e.g. KH-261021-a3f9b2
    const now = new Date();
    const datePart = [
      String(now.getFullYear()).slice(2),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0'),
    ].join('');
    const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
    this.orderId = `KH-${datePart}-${randomPart}`;
  }
  if (!this.deliveryPin) {
    this.deliveryPin = String(Math.floor(1000 + Math.random() * 9000));
  } else {
    this.deliveryPin = String(this.deliveryPin).trim().replace(/\D/g, '').slice(-4).padStart(4, '0');
  }
});

// ─── Virtuals ────────────────────────────────────────────────────────────────
OrderSchema.virtual('itemCount').get(function () {
  return this.items ? this.items.reduce((sum, i) => sum + i.quantity, 0) : 0;
});

// ─── Instance Methods ────────────────────────────────────────────────────────
OrderSchema.methods.advanceStatus = function () {
  const currentIdx = ORDER_STATUSES.indexOf(this.orderStatus);
  if (currentIdx === -1 || currentIdx >= ORDER_STATUSES.length - 2) {
    // Cannot advance past 'delivered'; 'cancelled' is a terminal state
    return false;
  }
  const nextStatus = ORDER_STATUSES[currentIdx + 1];
  this.orderStatus = nextStatus;

  // Record timestamp
  const tsKey = `${nextStatus.replace(/_([a-z])/g, (_, c) => c.toUpperCase())}At`;
  if (this.statusTimestamps) {
    this.statusTimestamps[tsKey] = new Date();
  }
  return nextStatus;
};

module.exports = mongoose.model('Order', OrderSchema);
module.exports.ORDER_STATUSES = ORDER_STATUSES;
module.exports.DELIVERY_STATUSES = DELIVERY_STATUSES;
