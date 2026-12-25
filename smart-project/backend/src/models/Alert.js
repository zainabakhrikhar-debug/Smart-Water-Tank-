const { Schema, model } = require('mongoose');

const alertSchema = new Schema(
  {
    type: { type: String, enum: ['low', 'high', 'offline'], required: true },
    tank: { type: Schema.Types.ObjectId, ref: 'Tank' },
    device: { type: Schema.Types.ObjectId, ref: 'Device' },
    level: Number,
    message: { type: String, required: true },
    acknowledged: { type: Boolean, default: false },
    acknowledgedBy: String,
    acknowledgedAt: Date,
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);

alertSchema.index({ tank: 1, createdAt: -1 });
alertSchema.index({ device: 1, createdAt: -1 });

module.exports = model('Alert', alertSchema);
