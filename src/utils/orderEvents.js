/**
 * KhaanaHub — Shared Real-Time Order Event Bus
 * Broadcasts order creation and delivery status updates to SSE listeners.
 */
const { EventEmitter } = require('events');

const orderEvents = new EventEmitter();
orderEvents.setMaxListeners(100);

module.exports = orderEvents;
