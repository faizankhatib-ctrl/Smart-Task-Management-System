import mongoose from 'mongoose';

/**
 * Connects to MongoDB Atlas using MONGO_URI (or MONGODB_URI) from environment variables.
 * Exits cleanly with code 1 if the URI is missing or connection fails.
 */
const connectDB = async () => {
  const rawUri = process.env.MONGO_URI || process.env.MONGODB_URI || '';
  const mongoUri = rawUri.trim().replace(/^['"]|['"]$/g, '');

  if (!mongoUri) {
    console.error(
      'MongoDB connection error: MONGO_URI environment variable is not set. Add it in server/.env (local) or Render Dashboard -> Environment (production).'
    );
    process.exit(1);
  }

  if (mongoUri.includes('<username>') || mongoUri.includes('<password>')) {
    console.error(
      'MongoDB connection error: MONGO_URI still contains placeholder values (<username>/<password>).'
    );
    process.exit(1);
  }

  try {
    const conn = await mongoose.connect(mongoUri);
    console.log(`MongoDB connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error(`MongoDB connection failed: ${error.message}`);
    process.exit(1);
  }
};

export default connectDB;
