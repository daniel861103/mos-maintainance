/**
 * @fileoverview This file provides a set of utility functions for connecting to MongoDB.
 * It implements a singleton pattern to ensure that only one connection is established
 * and reused throughout the application, which is essential for performance and resource management.
 */

import { MongoClient, Db } from "mongodb";

// Determine the MongoDB connection URI from environment variables, with a fallback to localhost.
const URI =
  process.env.MONGODB_URI ??
  process.env.MONGO_URL ??
  "mongodb://127.0.0.1:27017";

// Determine the default database name from environment variables.
const DEFAULT_DB =
  process.env.MONGODB_DB ??
  process.env.DB_NAME ??
  "mos-maintenance-mvp";

// Determine the database name for DataOne lookups, falling back to the default DB if not specified.
const DATAONE_DB = process.env.DATAONE_DB ?? DEFAULT_DB;

// Singleton instance holders
let _client: MongoClient | null = null;
let _connecting: Promise<MongoClient> | null = null;

/**
 * Establishes a connection to the MongoDB server.
 * It uses a singleton pattern to ensure only one connection is made. If a connection
 * is already established, it returns the existing client. If a connection is in progress,
 * it returns the pending promise.
 * @returns {Promise<MongoClient>} A promise that resolves to a connected MongoClient instance.
 */
async function connect(): Promise<MongoClient> {
  if (_client) return _client;
  if (_connecting) return _connecting;

  const client = new MongoClient(URI);
  _connecting = client
    .connect()
    .then((c) => {
      _client = c; // Store the connected client
      return c;
    })
    .finally(() => {
      _connecting = null; // Clear the promise once connection is settled
    });

  return _connecting;
}

/**
 * Returns a connected MongoClient instance.
 * This is a simple wrapper around the `connect` function.
 * @returns {Promise<MongoClient>} A promise that resolves to a connected MongoClient instance.
 */
export async function getMongo(): Promise<MongoClient> {
  return connect();
}

/**
 * Returns a `Db` instance for a specific database.
 * @param {string} [name=DEFAULT_DB] - The name of the database to connect to. Defaults to the main app DB.
 * @returns {Promise<Db>} A promise that resolves to a `Db` instance.
 */
export async function getDb(name: string = DEFAULT_DB): Promise<Db> {
  const client = await connect();
  return client.db(name);
}

/**
 * A helper function to get a `Db` instance specifically for the DataOne database.
 * This is used by the /api/dataone/* routes.
 * @returns {Promise<Db>} A promise that resolves to a `Db` instance for the DataOne database.
 */
export async function getDataOneDb(): Promise<Db> {
  const client = await connect();
  return client.db(DATAONE_DB);
}