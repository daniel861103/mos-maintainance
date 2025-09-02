/**
 * @fileoverview This file defines the Mongoose schemas and models for the application's data structures.
 * It follows a common pattern for Next.js applications where it checks if a model already exists
 * on the `mongoose.models` object before creating a new one. This prevents errors that can occur
 * during hot-reloading in a development environment.
 */

import mongoose, { Schema } from "mongoose";

/**
 * @description Schema for a vehicle.
 */
const VehicleSchema = new Schema(
  {
    vin:   { type: String, required: true, unique: true },
    year:  Number,
    make:  String,
    model: String,
    plate: String,
  },
  { timestamps: true }
);

/**
 * @description Schema for an odometer reading at a specific point in time.
 * This is used to track a vehicle's mileage over time.
 */
const OdometerPointSchema = new Schema(
  {
    vin:   { type: String, required: true, index: true },
    date:  { type: Date,   required: true, index: true },
    miles: { type: Number, required: true },
  },
  { timestamps: true }
);

/**
 * @description Schema for a finding from a Digital Vehicle Inspection (DVI).
 * This typically represents a "red", "yellow", or "green" status for a specific inspection point.
 */
const InspectionFindingSchema = new Schema(
  {
    vin:     { type: String, required: true, index: true },
    visitId: { type: String }, // RO#/ticket if available
    code:    String,           // item_id or normalized key
    label:   { type: String, required: true },
    status:  { type: String, enum: ["red","yellow","green"], required: true },
    notes:   String,
  },
  { timestamps: true }
);

/**
 * @description Schema for logging incoming webhooks.
 * This is useful for debugging and auditing integrations with third-party services.
 */
const WebhookLogSchema = new Schema(
  {
    source:     { type: String, default: "autoflow" }, // The source of the webhook (e.g., 'autoflow')
    url:        { type: String },                     // The URL the webhook was sent to
    headers:    { type: Object },                     // The headers of the incoming request
    body:       { type: Object },                     // The body of the incoming request
    receivedAt: { type: Date, default: Date.now },    // When the webhook was received
    ok:         { type: Boolean, default: true },     // Whether the webhook was processed successfully
    error:      { type: String, default: "" },        // Any error message if processing failed
  },
  { timestamps: true }
);

// --- Model Exports ---
// This pattern checks if the model already exists before creating it,
// which is necessary for Next.js development environments to avoid
// `OverwriteModelError` on hot reloads.

export const Vehicle =
  mongoose.models.Vehicle || mongoose.model("Vehicle", VehicleSchema);

export const OdometerPoint =
  mongoose.models.OdometerPoint || mongoose.model("OdometerPoint", OdometerPointSchema);

export const InspectionFinding =
  mongoose.models.InspectionFinding || mongoose.model("InspectionFinding", InspectionFindingSchema);

export const WebhookLog =
  mongoose.models.WebhookLog || mongoose.model("WebhookLog", WebhookLogSchema);

/**
 * @description Schema for a normalized "timeline" event for a vehicle.
 * This creates a unified history of all significant events for a VIN, regardless of the source.
 *
 * Example event types:
 * - "visit_opened", "visit_closed", "chat_update"
 * - "dvi_completed", "odo_update", "estimate_created"
 * - "oil_change", "fuel_filter" (inferred from Repair Orders)
 */
const ServiceEventSchema = new Schema(
  {
    vin:      { type: String, required: true, index: true },
    type:     { type: String, required: true },       // The type of event (e.g., 'visit_opened')
    date:     { type: Date,   required: true },       // The date the event occurred
    mileage:  { type: Number },                       // The odometer reading at the time of the event (optional)
    visitId:  { type: String },                       // The associated Repair Order or visit ID (optional)
    source:   { type: String, default: "autoflow" },  // The system that generated the event
    payload:  { type: Object },                       // A trimmed version of the original event payload for context
  },
  { timestamps: true }
);

export const ServiceEvent =
  mongoose.models.ServiceEvent || mongoose.model("ServiceEvent", ServiceEventSchema);

