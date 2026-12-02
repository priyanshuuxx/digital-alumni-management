import { localMongo } from './config/localMongo.js';
import mongoose from 'mongoose';
import { apiPort, validateProductionSettings } from './config/settings.js';
import { createApp } from './app.js';

validateProductionSettings();
const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/alumni-management';
try {
  await mongoose.connect(localMongo(uri), { serverSelectionTimeoutMS: 10000 });
  console.log('MongoDB connected.');
  const app = createApp();
  app.listen(apiPort, '127.0.0.1', () => console.log(`Alumni API listening on http://localhost:${apiPort}`));
} catch (error) {
  console.error('The API could not start:', error.message);
  await mongoose.disconnect();
  process.exitCode = 1;
}
