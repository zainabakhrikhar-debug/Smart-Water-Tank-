const { Schema, model } = require('mongoose');

const measureSchema = new Schema(
  {
    time: { type: Date, required: true },
    meta: {
      tank: { type: Schema.Types.ObjectId, required: true },
      deviceId: String,
      source: String,
    },
    level: Number,
    pump: Boolean,
    mode: String,
    alert: String,
    rssi: Number,
  },
  {
    versionKey: false,
    // collection Time Series, mesures supprimees apres 30 jours
    timeseries: { timeField: 'time', metaField: 'meta', granularity: 'seconds' },
    expireAfterSeconds: 30 * 24 * 3600,
  }
);

measureSchema.index({ 'meta.tank': 1, time: -1 });

module.exports = model('Measure', measureSchema);
