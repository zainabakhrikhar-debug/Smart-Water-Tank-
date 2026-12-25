const { Schema, model } = require('mongoose');

const cycleSchema = new Schema(
  {
    tank: { type: Schema.Types.ObjectId, ref: 'Tank', required: true },
    start: { type: Date, required: true },
    end: Date,
    durationS: Number,
    levelStart: Number,
    levelEnd: Number,
    mode: { type: String, enum: ['auto', 'manual'] },
  },
  { versionKey: false }
);

cycleSchema.index({ tank: 1, start: -1 });

module.exports = model('Cycle', cycleSchema);
