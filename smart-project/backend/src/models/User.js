const { Schema, model } = require('mongoose');

const userSchema = new Schema(
  {
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['ADMIN', 'USER'], default: 'USER' },
    // petit objet toujours lu avec l'utilisateur : imbrique
    preferences: {
      theme: { type: String, enum: ['clair', 'sombre'], default: 'clair' },
      refreshSeconds: { type: Number, min: 1, max: 60, default: 2 },
    },
  },
  { timestamps: true }
);

module.exports = model('User', userSchema);
