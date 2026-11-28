import mongoose from 'mongoose';

export default async function cleanup() {
  const database = process.env.BROWSER_TEST_DB;
  if (!/^alumni_browser_[a-f0-9]{32}$/.test(database || '')) return;
  try {
    await mongoose.connect(process.env.BROWSER_TEST_MONGO, { dbName: database });
    if (mongoose.connection.name === database) await mongoose.connection.dropDatabase();
  } finally {
    await mongoose.disconnect();
  }
}
