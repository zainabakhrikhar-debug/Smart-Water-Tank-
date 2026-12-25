const { Schema, model } = require('mongoose');

const tankSchema = new Schema(
  {
    code: { type: String, required: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    zone: { type: String, default: '', trim: true },
    capacityLiters: { type: Number, min: 1, default: 1000 },
    // references : un ESP32 et des utilisateurs existent sans le reservoir
    device: { type: Schema.Types.ObjectId, ref: 'Device', required: true },
    users: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    // donnees toujours lues avec le reservoir : imbriquees
    thresholds: {
      pumpOn: { type: Number, default: 20 },
      pumpOff: { type: Number, default: 90 },
      alertLow: { type: Number, default: 15 },
      alertHigh: { type: Number, default: 95 },
    },
    state: {
      level: Number,
      pump: Boolean,
      mode: { type: String, enum: ['auto', 'manual'] },
      alert: { type: String, enum: ['none', 'low', 'high'] },
      source: { type: String, enum: ['real', 'simulated'] },
      rssi: Number,
      time: Date,
    },
  },
  { timestamps: true }
);

tankSchema.index({ device: 1, code: 1 }, { unique: true });
tankSchema.index({ users: 1 });

module.exports = model('Tank', tankSchema);
