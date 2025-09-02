// routes/maintenance.js

/**
 * @fileoverview This file defines the Express router for the /api/maintenance endpoint.
 * It handles requests for retrieving vehicle maintenance schedules based on year, make, and model.
 */

const express = require('express');
const router = express.Router();
const { MongoClient } = require('mongodb');

/**
 * Creates a standardized key from a string by converting it to lowercase and removing special characters.
 * This is used for consistent matching of make and model names.
 * @param {string} s The input string.
 * @returns {string} The standardized key.
 */
const key = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '');

/**
 * @route GET /api/maintenance
 * @description Retrieves maintenance services for a vehicle specified by year, make, and model.
 * @param {string} req.query.year - The vehicle's model year.
 * @param {string} req.query.make - The vehicle's make.
 * @param {string} req.query.model - The vehicle's model.
 * @returns {object} 200 - An object containing the vehicle's details and a list of maintenance services.
 * @returns {object} 400 - An error message if the required query parameters are missing or invalid.
 * @returns {object} 404 - An error message if no matching vehicle is found.
 * @returns {object} 500 - An error message for internal server errors.
 */
router.get('/', async (req, res) => {
  // Extract and validate query parameters
  const { year, make, model } = req.query;
  if (!year || !make || !model) {
    return res.status(400).json({ error: 'year, make, and model are required query params' });
  }

  const y = parseInt(year, 10);
  if (!Number.isFinite(y)) return res.status(400).json({ error: 'year must be a number' });

  // Generate standardized keys for make and model for robust matching
  const makeKey = key(make);
  const modelKey = key(model);
  const id = `${y}|${make}|${model}`;

  let client;
  try {
    // Connect to the MongoDB database
    client = await MongoClient.connect(process.env.MONGO_URL);
    const db = client.db(process.env.MONGO_DB);
    const col = db.collection('services_by_ymm');

    // Attempt to find the vehicle document using a series of fallbacks for robustness

    // 1) Fast path: Query using indexed, standardized keys for year, make, and model.
    // This is the most efficient query if the `add-ymm-indexes.js` script has been run.
    let doc = await col.findOne({ year: y, make_key: makeKey, model_key: modelKey });

    // 2) Fallback: Query using the exact _id, which is a concatenation of year, make, and model.
    if (!doc) doc = await col.findOne({ _id: id });

    // 3) Fallback: A more forgiving query that performs a case-insensitive and special-character-insensitive
    // match on the raw make and model fields. This is slower but can catch inconsistencies in the data.
    if (!doc) {
      doc = await col.findOne({
        year: y,
        $expr: {
          $and: [
            { $eq: [ { $replaceAll: { input: { $toLower: "$make" }, find: /[^a-z0-9]/g, replacement: "" } }, makeKey ] },
            { $eq: [ { $replaceAll: { input: { $toLower: "$model" }, find: /[^a-z0-9]/g, replacement: "" } }, modelKey ] }
          ]
        }
      });
    }

    // If no document is found after all fallbacks, return a 404 error.
    if (!doc) return res.status(404).json({ error: 'Not found' });

    // Return the relevant fields from the found document
    return res.json({
      year: doc.year,
      make: doc.make,
      model: doc.model,
      services: doc.services
    });
  } catch (err) {
    // Log the error and return a generic 500 error message
    console.error('GET /api/maintenance error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  } finally {
    // Ensure the database connection is closed, regardless of success or failure
    if (client) await client.close();
  }
});

module.exports = router;
