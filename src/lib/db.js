/**
 * @fileoverview This file provides a utility function for connecting to a MongoDB database using Mongoose.
 * It implements a singleton pattern to cache the database connection across multiple invocations,
 * which is a crucial optimization for serverless environments like Vercel where functions can be
 * spun up and down frequently. This prevents creating a new connection for every request.
 */

import mongoose from "mongoose";

// Retrieve the MongoDB connection string from environment variables and throw an error if it's missing.
const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) throw new Error("Missing MONGODB_URI in env");

/**
 * A global cache to store the Mongoose connection and promise.
 * This allows the connection to be reused across hot-reloads in development.
 * @type {{conn: any, promise: Promise<any> | null}}
 */
let cached = global._mongoose;
if (!cached) cached = global._mongoose = { conn: null, promise: null };

/**
 * Establishes a connection to the MongoDB database using Mongoose.
 * If a connection is already cached, it returns it. Otherwise, it creates a new connection
 * and caches it for future use.
 * @returns {Promise<any>} A promise that resolves to the Mongoose connection object.
 */
export async function dbConnect() {
  // If a connection is already cached, return it immediately.
  if (cached.conn) return cached.conn;

  // If a connection promise doesn't exist, create one.
  if (!cached.promise) {
    cached.promise = mongoose.connect(MONGODB_URI, {
      bufferCommands: false, // Disable Mongoose's buffering, good practice for serverless
      serverSelectionTimeoutMS: 10000, // Timeout after 10s if a server cannot be selected
    }).then(m => m);
  }

  // Await the connection promise and cache the result.
  cached.conn = await cached.promise;
  return cached.conn;
}
