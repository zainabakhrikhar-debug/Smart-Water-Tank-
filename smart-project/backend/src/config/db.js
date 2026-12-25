const mongoose = require('mongoose');
const env = require('./env');

async function connectDb() {
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 5000 });
  // creation des collections (dont la collection Time Series) et des index
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  console.log('[MongoDB] connecte');
}

module.exports = connectDb;
