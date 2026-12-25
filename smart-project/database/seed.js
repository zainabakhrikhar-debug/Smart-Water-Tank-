// Cree le premier ADMIN, l'ESP32 et les reservoirs A et B.
// Lancer depuis backend/ : npm run seed
const env = require('../backend/src/config/env');
const bcrypt = require('../backend/node_modules/bcrypt');
const mongoose = require('../backend/node_modules/mongoose');
const connectDb = require('../backend/src/config/db');
const User = require('../backend/src/models/User');
const Device = require('../backend/src/models/Device');
const Tank = require('../backend/src/models/Tank');
require('../backend/src/models/Measure');
require('../backend/src/models/Cycle');
require('../backend/src/models/Alert');
require('../backend/src/models/Command');
require('../backend/src/models/AuditLog');

async function seed() {
  if (!env.adminUsername || !env.adminPassword || env.adminPassword.length < 8) {
    throw new Error('Remplir ADMIN_USERNAME et ADMIN_PASSWORD (8 caracteres minimum) dans backend/.env');
  }
  await connectDb();

  if (await User.exists({ role: 'ADMIN' })) {
    console.log('Un ADMIN existe deja : aucun compte cree');
  } else {
    await User.create({
      username: env.adminUsername,
      role: 'ADMIN',
      passwordHash: await bcrypt.hash(env.adminPassword, 10),
    });
    console.log('ADMIN cree : ' + env.adminUsername);
  }

  const device = await Device.findOneAndUpdate(
    { deviceId: 'esp32-01' },
    { $setOnInsert: { name: 'ESP32 principal', location: 'Labo' } },
    { upsert: true, new: true }
  );
  for (const code of ['A', 'B']) {
    await Tank.findOneAndUpdate(
      { device: device._id, code },
      { $setOnInsert: { name: `Reservoir ${code}`, zone: `Zone ${code}` } },
      { upsert: true, setDefaultsOnInsert: true }
    );
  }
  console.log('ESP32 et reservoirs A et B prets');
}

seed()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
