/**
 * @fileoverview This file defines the API route for generating maintenance recommendations for a specific VIN.
 * This route is part of the older, prototype version of the application (`src/app`).
 * It fetches odometer history and inspection findings from the database but uses hardcoded
 * maintenance schedules and last-service data to generate recommendations.
 */

import { dbConnect } from "@/lib/db";
import { OdometerPoint, InspectionFinding } from "@/lib/models";

/**
 * Calculates the average miles driven per day from a series of odometer readings.
 * @param {Array<object>} points - An array of points, each with a `date` and `miles`.
 * @returns {number} The average miles per day.
 */
function milesPerDay(points) {
  if (!points || points.length < 2) return 30;
  const a = points[points.length - 2], b = points[points.length - 1];
  const days = (b.date - a.date) / 86400000;
  const miles = b.miles - a.miles;
  return Math.max(0, Math.round((miles / Math.max(days, 1)) * 10) / 10);
}
/**
 * Estimates the date when a target mileage will be reached, based on average daily mileage.
 * @param {number} current - The current odometer reading.
 * @param {number} target - The target odometer reading.
 * @param {number} mpd - The average miles driven per day.
 * @returns {string} The estimated date as a localized string.
 */
function etaByMiles(current, target, mpd) {
  const d = new Date();
  const days = Math.ceil(Math.max(0, target - current) / Math.max(mpd, 1));
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString();
}

/**
 * @route GET /api/recs/{vin}
 * @description Generates maintenance recommendations for a given VIN.
 * @param {object} req - The incoming request object.
 * @param {object} context - The route context, containing the VIN parameter.
 * @param {string} context.params.vin - The Vehicle Identification Number.
 * @returns {Promise<Response>} A Next.js `Response` object with the JSON payload.
 */
export async function GET(req, context) {
  const { vin } = await context.params;
  const url = new URL(req.url);
  const currentMiles = Number(url.searchParams.get("mileage") || 103265);

  await dbConnect();

  // --- 1. Data Fetching and Preparation ---
  await dbConnect();

  // Fetch the last 20 odometer readings for the VIN to calculate driving habits.
  const odo = await OdometerPoint.find({ vin }).sort({ date: 1, miles: 1 }).limit(20).lean();

  // If no real data exists, use hardcoded fallback data for demonstration purposes.
  const points = odo.length
    ? odo.map(p => ({ date: new Date(p.date), miles: p.miles }))
    : [
        { date: new Date("2024-09-19"), miles: 94615 },
        { date: new Date("2025-01-29"), miles: 95150 },
        { date: new Date("2025-08-21"), miles: 103265 },
      ];

  const mpd = milesPerDay(points);

  // --- 2. Hardcoded Recommendation Logic ---
  // NOTE: The following data (schedule, last service mileages) is hardcoded for this prototype.
  // A production implementation would fetch this dynamically based on the vehicle's specifics.

  // A static "severe" maintenance schedule.
  const schedule = {
    oil_interval_mi: 7500,
    fuel_filter_interval_mi: 15000,
    air_filter_interval_mi: 15000,
    trans_interval_mi: 60000,
    coolant_interval_mi: 60000,
  };

  // Statically defined "last known" service mileages.
  const lastOilMiles = 94615;
  const lastFuelMiles = 85879;
  const lastAirMiles = 82648;
  const lastTransMiles = 49218;
  const lastCoolantMiles = 80750;

  const risks = {
    oil: "Engine wear, sludge, turbo damage",
    fuel: "Hard starts, injector failure ($$$)",
    air: "Poor mileage, engine strain, black smoke",
    trans: "Harsh shifts, overheating, failure",
    coolant: "Overheating, head gasket leaks",
  };

  // --- 3. Generate Recommendations ---
  // Combine the static data to calculate the due mileage for each service.
  const items = [
    { icon: "ðŸ›¢ï¸", title: "Oil & Filter",        dueMi: lastOilMiles    + schedule.oil_interval_mi,        risk: risks.oil },
    { icon: "â›½",  title: "Fuel Filter",         dueMi: lastFuelMiles   + schedule.fuel_filter_interval_mi, risk: risks.fuel },
    { icon: "ðŸŒ¬ï¸", title: "Air Filter",          dueMi: lastAirMiles    + schedule.air_filter_interval_mi,  risk: risks.air },
    { icon: "âš™ï¸",  title: "Transmission Fluid",  dueMi: lastTransMiles  + schedule.trans_interval_mi,       risk: risks.trans },
    { icon: "â„ï¸",  title: "Coolant",             dueMi: lastCoolantMiles + schedule.coolant_interval_mi,    risk: risks.coolant },
  ];

  // Transform the items into a list of recommendations with calculated status, next due date, etc.
  const recs = items
    .map(x => ({
      icon: x.icon,
      title: x.title,
      status: currentMiles >= x.dueMi ? (x.title === "Coolant" ? "Likely Due" : "Overdue") : "Due Soon",
      next: `${x.dueMi.toLocaleString()} mi (~${etaByMiles(currentMiles, x.dueMi, mpd)})`,
      risk: x.risk,
      priority: currentMiles >= x.dueMi ? 1 : 2, // Prioritize overdue items
    }))
    .sort((a, b) => a.priority - b.priority);

  // --- 4. Fetch Additional Flags/Findings ---
  // Read the latest "red" and "yellow" findings from DVI reports to flag immediate issues.
  const findings = await InspectionFinding
    .find({ vin, status: { $in: ["red","yellow"] } })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  // Format the findings into a simple list of flags.
  const flags = findings.map(f => ({
    label: f.label,
    status: f.status,
    notes: f.notes || "",
  }));

  // --- 5. Return Response ---
  // Combine all the generated data into a single JSON response.
  return Response.json({ mpd, recs, flags, vin });
}

