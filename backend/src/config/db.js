import mongoose from 'mongoose';

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

export function getDatabaseStatus() {
  const readyState = mongoose.connection.readyState;
  return {
    state: READY_STATE_LABELS[readyState] || 'unknown',
    readyState,
    name: readyState === 1 ? mongoose.connection.name : null,
  };
}

export function sanitizeErrorMessage(error) {
  if (!error || !error.message) return 'Unknown database error';
  return error.message.replace(/mongodb(\+srv)?:\/\/[^@\s]+@/gi, 'mongodb$1://***:***@');
}

export async function connectDB(uri) {
  if (!uri) {
    throw new Error('MongoDB connection URI is missing');
  }

  if (uri.includes('<db_password>') || uri.includes('<db_user>')) {
    throw new Error(
      'MONGODB_URI still contains a placeholder (<db_user> or <db_password>). Update backend/.env locally before connecting.'
    );
  }

  mongoose.set('strictQuery', true);

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
  });

  return mongoose.connection;
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
