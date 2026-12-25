const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const env = require('./src/config/env');
const connectDb = require('./src/config/db');
const routes = require('./src/routes');
const mqttClient = require('./src/mqtt/client');
const { checkOffline } = require('./src/services/telemetry');
const { notFound, errorHandler } = require('./src/middleware/errors');

const app = express();
app.use(helmet());
app.use(cors({ origin: env.corsOrigin }));
app.use(express.json({ limit: '20kb' }));
app.use('/api', routes);
app.use(notFound);
app.use(errorHandler);

async function start() {
  await connectDb();
  mqttClient.start();
  setInterval(() => checkOffline().catch((e) => console.error(e.message)), 2000);
  app.listen(env.port, () => console.log(`[API] http://localhost:${env.port}/api`));
}

start().catch((e) => {
  console.error('Demarrage impossible :', e.message);
  process.exit(1);
});
