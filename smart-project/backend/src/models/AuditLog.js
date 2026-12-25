const { Schema, model } = require('mongoose');

const auditSchema = new Schema(
  {
    username: String,
    role: String,
    action: { type: String, required: true },
    target: String,
    result: { type: String, enum: ['ok', 'refuse'], default: 'ok' },
    ip: String,
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);

auditSchema.index({ createdAt: 1 }, { expireAfterSeconds: 180 * 24 * 3600 });
auditSchema.index({ action: 1, createdAt: -1 });

module.exports = model('AuditLog', auditSchema);
