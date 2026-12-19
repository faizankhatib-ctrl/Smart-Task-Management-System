import mongoose from 'mongoose';

/**
 * Connects to MongoDB Atlas using MONGO_URI from environment variables.
 * Exits cleanly with code 1 if the URI is missing or connection fails.
 */
const connectDB = async () => {
  const mongoUri = process.env.MONGO_URI;

  if (!mongoUri || mongoUri.includes('<username>')) {
    console.error(
      'MongoDB connection error: MONGO_URI is missing or still using placeholder values in server/.env'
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
