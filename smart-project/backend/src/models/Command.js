const { Schema, model } = require('mongoose');

const commandSchema = new Schema(
  {
    tank: { type: Schema.Types.ObjectId, ref: 'Tank', required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    username: String,
    type: { type: String, enum: ['mode', 'pump'], required: true },
    value: { type: String, enum: ['auto', 'manual', 'on', 'off'], required: true },
    status: { type: String, enum: ['sent', 'confirmed'], default: 'sent' },
    confirmedAt: Date,
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);

commandSchema.index({ user: 1, createdAt: -1 });
commandSchema.index({ tank: 1, status: 1, createdAt: -1 });

module.exports = model('Command', commandSchema);
