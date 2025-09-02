/**
 * @fileoverview This file defines the Dashboard page for the application.
 * It's a server-side rendered page that displays a list of shops for the logged-in user
 * and provides a form to add new shops. It handles authentication and role-based data fetching.
 */

import { getServerSession } from "next-auth";
import { authOptions } from "../../lib/auth";
import clientPromise from "../../lib/mongodb";

/**
 * The main component for the Dashboard page.
 * This is an async component, allowing for server-side data fetching.
 * It fetches the user's session and a list of their associated shops.
 * @returns {JSX.Element} The rendered Dashboard page.
 */
export default async function DashboardPage() {
  // --- Authentication and Authorization ---
  // Get the user's session from the server-side context.
  const session = await getServerSession(authOptions);

  // If the user is not authenticated, display an "Unauthorized" message.
  if (!session) {
    return (
      <main className="max-w-2xl mx-auto p-6">
        <h1 className="text-xl font-semibold mb-2">Unauthorized</h1>
        <p><a className="underline" href="/login">Sign in</a> to continue.</p>
      </main>
    );
  }

  // --- Data Fetching ---
  // Fetch the list of shops from the database.
  const client = await clientPromise;
  const db = client.db();

  // Create a filter based on the user's role.
  // Admins can see all shops, while other users can only see shops they own.
  const filter = session.user.role === "admin"
    ? {}
    : { ownerEmail: session.user.email.toLowerCase() };

  // Execute the query, projecting away sensitive fields like API credentials.
  const shops = await db.collection("shops")
    .find(filter, { projection: { autoflowApiPassword: 0, autoflowApiKey: 0 } })
    .toArray();

  // --- Rendering ---
  return (
    <main className="max-w-3xl mx-auto p-6 space-y-6">
      <h1 className="text-2xl font-semibold">Dashboard</h1>

      <section className="border rounded p-4">
        <h2 className="font-semibold mb-2">Your Shops</h2>
        {/* Display the list of shops or a message if there are none. */}
        {shops.length === 0 ? (
          <p>No shops yet.</p>
        ) : (
          <ul className="list-disc pl-5">
            {shops.map((s) => (
              <li key={s._id}>{s.name}</li>
            ))}
          </ul>
        )}
      </section>

      <section className="border rounded p-4">
        <h2 className="font-semibold mb-2">Add Shop</h2>
        {/* A form to add a new shop. The form submits to the /api/shops endpoint. */}
        <form action="/api/shops" method="post" className="space-y-3">
          <input className="border p-2 w-full rounded" name="name" placeholder="Shop Name" />
          <input className="border p-2 w-full rounded" name="autoflowBaseUrl" placeholder="Autoflow Base URL (optional)" />
          <input className="border p-2 w-full rounded" name="autoflowApiKey" placeholder="Autoflow API Key (optional)" />
          <input className="border p-2 w-full rounded" name="autoflowApiPassword" placeholder="Autoflow API Password (optional)" />
          <button className="bg-black text-white px-4 py-2 rounded">Create Shop</button>
        </form>
        <p className="text-sm text-gray-500 mt-2">Credentials are stored server-side and hidden from other users.</p>
      </section>
    </main>
  );
}

