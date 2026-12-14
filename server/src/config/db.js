const mongoose = require('mongoose');

/**
 * Connect to MongoDB using Mongoose with bounded server selection timeout
 * so startup failures surface promptly instead of hanging silently.
 */
async function connectDB(uri) {
  if (!uri) {
    throw new Error('MongoDB connection URI is required');
  }

  mongoose.set('strictQuery', true);

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
  });

  return mongoose.connection;
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

module.exports = { connectDB, disconnectDB };
