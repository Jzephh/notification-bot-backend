import mongoose from 'mongoose';

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var mongoose: MongooseCache | undefined;
}

let cached = global.mongoose;

if (!cached) {
  cached = global.mongoose = { conn: null, promise: null };
}

async function connectDB() {
  // Check environment variables when function is called (lazy check)
  // This ensures Railway env vars are available at runtime
  const MONGODB_URI = process.env.MONGO_URI || process.env.MONGODB_URI;
  const MONGODB_DB = process.env.MONGO_DB || process.env.MONGODB_DB;

  if (!MONGODB_URI) {
    throw new Error(
      'MONGO_URI environment variable is not defined. ' +
      'Please ensure it is set in Railway environment variables.'
    );
  }

  if (cached!.conn) {
    return cached!.conn;
  }

  if (!cached!.promise) {
    const opts = {
      bufferCommands: false,
      dbName: MONGODB_DB,
    };

    cached!.promise = mongoose.connect(MONGODB_URI, opts).then((mongoose) => {
      return mongoose;
    });
  }

  try {
    cached!.conn = await cached!.promise;
  } catch (e) {
    cached!.promise = null;
    throw e;
  }

  return cached!.conn;
}

export { connectDB };
export default connectDB;

