// routes/vin-maintenance.js

/**
 * @fileoverview This file defines the Express router for the /api/vin-maintenance endpoint.
 * It handles requests for retrieving vehicle maintenance schedules based on a Vehicle Identification Number (VIN).
 * It decodes the VIN using the NHTSA API, fetches the corresponding maintenance data, and provides filtering options.
 */

const express = require('express');
const router = express.Router();
const { MongoClient } = require('mongodb');

/**
 * Creates a standardized key from a string by converting it to lowercase and removing special characters.
 * @param {string} s The input string.
 * @returns {string} The standardized key.
 */
const key = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '');

/**
 * Decodes a VIN using the NHTSA vPIC API to get the vehicle's year, make, and model.
 * @param {string} vin The Vehicle Identification Number.
 * @returns {Promise<object|null>} A promise that resolves to an object with year, make, and model, or null if decoding fails.
 */
async function decodeVinWithNHTSA(vin) {
  const url = `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVin/${encodeURIComponent(vin)}?format=json`;
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`NHTSA HTTP ${resp.status}`);
  const data = await resp.json();
  const get = (name) => {
    const hit = data?.Results?.find(r => String(r.Variable).toLowerCase() === name.toLowerCase());
    return hit?.Value && hit.Value !== 'Not Applicable' ? String(hit.Value).trim() : null;
  };
  const year  = parseInt(get('Model Year'), 10);
  const make  = get('Make');
  const model = get('Model');
  if (!year || !make || !model) return null;
  return { year, make, model };
}

/**
 * Removes leading/trailing whitespace and quotes from a string.
 * It also handles cases where quotes are doubled inside the string.
 * @param {*} v The value to clean.
 * @returns {string|null} The cleaned string, or null if the result is empty.
 */
const stripQuotes = (v) => {
  if (v == null) return v;
  let s = String(v).trim();
  s = s.replace(/^"+(.*)"+$/s, '$1');  // remove one layer of outer quotes
  s = s.replace(/""/g, '"').trim();    // collapse doubled quotes
  return s === '' ? null : s;
};

/**
 * Cleans and sanitizes a service object by trimming and stripping quotes from its various fields.
 * It also handles a special case where a service's name and notes are split across two fields and need to be merged.
 * @param {object} svc The service object to sanitize.
 * @returns {object} The sanitized service object.
 */
function sanitizeService(svc) {
  let name = stripQuotes(svc.name);
  let notes = stripQuotes(svc.notes);

  if (/^".+/.test(svc.name || '') && /.+\"$/.test(svc.notes || '')) {
    const left = (svc.name || '').replace(/^"+/, '');
    const right = (svc.notes || '').replace(/"+$/, '');
    name = stripQuotes(`${left}, ${right}`);
    notes = null;
  }

  // clean schedule label
  let schedule = svc.schedule
    ? { name: stripQuotes(svc.schedule.name), description: stripQuotes(svc.schedule.description) }
    : undefined;

  // Clean all string fields within the nested arrays
  const intervals = Array.isArray(svc.intervals) ? svc.intervals.map(i => ({
    type: stripQuotes(i.type), value: i.value, units: stripQuotes(i.units), initial: i.initial
  })) : [];

  const operating_parameters = Array.isArray(svc.operating_parameters)
    ? svc.operating_parameters.map(p => ({ name: stripQuotes(p.name), notes: stripQuotes(p.notes) }))
    : [];

  const computer_codes = Array.isArray(svc.computer_codes) ? svc.computer_codes.map(stripQuotes) : [];
  const events = Array.isArray(svc.events) ? svc.events.map(stripQuotes) : [];

  return {
    ...svc,
    name, notes, schedule, intervals, operating_parameters, computer_codes, events,
    category: stripQuotes(svc.category),
    eng_notes: stripQuotes(svc.eng_notes),
    trans_notes: stripQuotes(svc.trans_notes),
    trim_notes: stripQuotes(svc.trim_notes)
  };
}

/**
 * Determines the schedule kind (e.g., 'normal' or 'severe') based on the service's schedule name.
 * @param {object} svc The service object.
 * @returns {string} 'severe' or 'normal'.
 */
function scheduleKind(svc) {
  const label = (svc.schedule?.name || '').toLowerCase();
  return label.includes('severe') ? 'severe' : 'normal';
}

/**
 * @route GET /api/vin-maintenance
 * @description Retrieves maintenance services for a given VIN.
 * @param {string} req.query.vin - The Vehicle Identification Number (11+ characters).
 * @param {string} [req.query.schedule=all] - The type of maintenance schedule to return ('normal', 'severe', or 'all').
 * @param {string} [req.query.trans] - The transmission type to filter by ('auto' or 'manual').
 * @returns {object} 200 - An object containing the VIN, decoded vehicle info, and the list of services.
 * @returns {object} 400 - An error message if the VIN is missing or too short.
 * @returns {object} 404 - An error message if the VIN cannot be decoded or no data is found.
 * @returns {object} 500 - An error message for internal server errors.
 */
router.get('/', async (req, res) => {
  // Extract and validate query parameters
  const { vin } = req.query;
  const schedule = String(req.query.schedule || 'all').toLowerCase(); // normal | severe | all
  const trans = String(req.query.trans || '').toLowerCase();          // auto | manual | ""

  if (!vin || String(vin).length < 11) {
    return res.status(400).json({ error: 'vin is required (>= 11 chars)' });
  }

  let client;
  try {
    // 1. Decode the VIN to get year, make, and model
    const decoded = await decodeVinWithNHTSA(String(vin).trim());
    if (!decoded) return res.status(404).json({ error: 'Could not decode Year/Make/Model from VIN' });

    // 2. Fetch maintenance data from the database using decoded information
    const { year, make, model } = decoded;
    const makeKey = key(make);
    const modelKey = key(model);

    client = await MongoClient.connect(process.env.MONGO_URL);
    const db = client.db(process.env.MONGO_DB);
    const col = db.collection('services_by_ymm');

    // Find the document using the fast path (indexed keys) or fallback (_id)
    let doc = await col.findOne({ year, make_key: makeKey, model_key: modelKey });
    if (!doc) doc = await col.findOne({ _id: `${year}|${make}|${model}` });
    if (!doc) {
      return res.status(404).json({ error: 'No maintenance data for decoded Year/Make/Model', decoded });
    }

    // 3. Sanitize and filter the retrieved services based on query parameters
    let services = (doc.services || []).map(sanitizeService);

    // Filter by schedule type (normal or severe)
    if (schedule === 'normal' || schedule === 'severe') {
      services = services.filter(svc => scheduleKind(svc) === schedule);
    }

    // Filter by transmission type
    if (trans === 'auto' || trans === 'automatic') {
      services = services.filter(svc => !svc.trans_notes || svc.trans_notes.toLowerCase().includes('auto'));
    } else if (trans === 'manual') {
      services = services.filter(svc => !svc.trans_notes || svc.trans_notes.toLowerCase().includes('manual'));
    }

    // 4. Sort the final list of services for consistent ordering
    services.sort((a,b) => (a.category||'').localeCompare(b.category||'') || (a.name||'').localeCompare(b.name||''));

    // 5. Return the final response
    res.json({
      vin,
      decoded: { year, make, model },
      year: doc.year, make: doc.make, model: doc.model,
      services
    });
  } catch (err) {
    console.error('GET /api/vin-maintenance error:', err);
    res.status(500).json({ error: 'Internal server error' });
  } finally {
    // Ensure the database connection is closed
    if (client) await client.close();
  }
});

module.exports = router;
