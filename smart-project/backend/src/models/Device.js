const { Schema, model } = require('mongoose');

const deviceSchema = new Schema(
  {
    deviceId: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    location: { type: String, default: '', trim: true },
    online: { type: Boolean, default: false },
    lastSeen: Date,
  },
  { timestamps: true }
);

module.exports = model('Device', deviceSchema);
