/**
 * @fileoverview This file defines the main Dashboard page for the newer version of the application.
 * It's a server-side rendered page built with the Next.js App Router. It displays a high-level
 * overview of the vehicle fleet's maintenance status, including counts of recommendations by
 * status and a list of recently updated vehicles.
 */

import { prisma } from "@/lib/prisma";

// This tells Next.js to render this page dynamically, ensuring the data is always fresh on every request.
export const dynamic = "force-dynamic";

/**
 * The main component for the Maintenance Dashboard page.
 * This is an async Server Component, which allows for direct data fetching on the server.
 * @returns {Promise<JSX.Element>} The rendered Dashboard page.
 */
export default async function DashboardPage() {
  // --- Data Fetching ---
  // Fetch two sets of data in parallel for efficiency:
  // 1. A list of the 20 most recently updated vehicles.
  // 2. A count of all service recommendations, grouped by their status.
  const [vehicles, recCounts] = await Promise.all([
    prisma.vehicle.findMany({
      orderBy: { updatedAt: "desc" },
      take: 20,
      select: { vin: true, year: true, make: true, model: true, odometer: true, updatedAt: true },
    }),
    prisma.serviceRecommendation.groupBy({
      by: ["status"],
      _count: { status: true },
    }),
  ]);

  // Transform the recommendation counts into a more easily accessible key-value map.
  const counts: Record<string, number> = {};
  recCounts.forEach((r) => (counts[r.status.toUpperCase()] = r._count.status));

  // --- Rendering ---
  return (
    <main className="p-6 space-y-6">
      <h1 className="text-2xl font-semibold">Maintenance Dashboard</h1>

      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Display the summary counts in status cards. */}
        {["OVERDUE","DUE","COMING_SOON","NOT_YET"].map((k) => (
          <div key={k} className="rounded-2xl border p-4 shadow-sm">
            <div className="text-sm text-gray-500">{k.replace("_"," ")}</div>
            <div className="text-2xl font-bold">{counts[k] ?? 0}</div>
          </div>
        ))}
      </section>

        <h2 className="text-lg font-medium">Recent Vehicles</h2>
        {/* Display the list of recent vehicles in a table. */}
        <div className="rounded-2xl border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left">
              <tr>
                <th className="p-3">VIN</th>
                <th className="p-3">Year</th>
                <th className="p-3">Make</th>
                <th className="p-3">Model</th>
                <th className="p-3">Odometer</th>
                <th className="p-3">Updated</th>
              </tr>
            </thead>
            <tbody>
              {vehicles.map(v => (
                <tr key={v.vin} className="border-t hover:bg-gray-50">
                  <td className="p-3">
                    {/* Link to the individual vehicle page. */}
                    <a className="text-blue-600 hover:underline" href={`/vehicle/${v.vin}`}>{v.vin}</a>
                  </td>
                  <td className="p-3">{v.year ?? "-"}</td>
                  <td className="p-3">{v.make ?? "-"}</td>
                  <td className="p-3">{v.model ?? "-"}</td>
                  <td className="p-3">{v.odometer?.toLocaleString() ?? "-"}</td>
                  <td className="p-3">{new Date(v.updatedAt).toLocaleString()}</td>
                </tr>
              ))}
              {/* Show a message if no vehicles are found. */}
              {!vehicles.length && (
                <tr><td colSpan={6} className="p-4 text-center text-gray-500">No vehicles yet—send a webhook.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
