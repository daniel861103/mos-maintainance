/**
 * @fileoverview This file configures NextAuth.js for handling user authentication.
 * It sets up the "Credentials" provider for email and password login, defines the
 * authorization logic, and configures JWT and session callbacks to include custom
 * user data like roles and shop IDs.
 */

import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { ZodError, z } from "zod";
import bcrypt from "bcrypt";
import clientPromise from "./mongodb";

// Defines the expected shape of the credentials object using Zod for validation.
const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

/**
 * The main configuration object for NextAuth.
 */
export const authOptions = {
  // Use JSON Web Tokens for session management.
  session: { strategy: "jwt" },
  // Customize the sign-in page URL.
  pages: {
    signIn: "/login",
  },
  providers: [
    // Configure the email and password credentials provider.
    Credentials({
      name: "Email & Password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      /**
       * The main authorization logic. This function is called when a user tries to sign in.
       * @param {object} credentials - The credentials submitted by the user.
       * @returns {Promise<object|null>} The user object to be encoded in the JWT, or null if authorization fails.
       */
      async authorize(credentials) {
        try {
          // 1. Validate the credentials against the Zod schema.
          const { email, password } = credentialsSchema.parse(credentials);

          // 2. Find the user in the database.
          const client = await clientPromise;
          const db = client.db();
          const user = await db.collection("users").findOne({ email: email.toLowerCase() });
          if (!user) return null; // User not found

          // 3. Compare the provided password with the hashed password in the database.
          const ok = await bcrypt.compare(password, user.passwordHash);
          if (!ok) return null; // Invalid password

          // 4. If authorization is successful, return a minimal user object for the JWT payload.
          return {
            id: user._id.toString(),
            email: user.email,
            role: user.role || "shop", // Default role to "shop"
            shopIds: user.shopIds || [],
          };
        } catch (err) {
          // If validation fails or another error occurs, deny authorization.
          if (err instanceof ZodError) return null;
          console.error("Authorize error:", err);
          return null;
        }
      },
    }),
  ],
  callbacks: {
    /**
     * This callback is called whenever a JWT is created or updated.
     * It's used to persist custom data (like role) in the token.
     * @param {object} params - The parameters for the callback.
     * @param {object} params.token - The JWT token.
     * @param {object} params.user - The user object from the `authorize` function (only available on sign-in).
     * @returns {Promise<object>} The updated JWT token.
     */
    async jwt({ token, user }) {
      // On the initial sign-in, the `user` object is available.
      // Persist the user's role and shop IDs into the token.
      if (user) {
        token.role = user.role;
        token.shopIds = user.shopIds || [];
      }
      return token;
    },
    /**
     * This callback is called whenever a session is accessed.
     * It's used to add the custom data from the token to the `session.user` object,
     * making it available on the client-side.
     * @param {object} params - The parameters for the callback.
     * @param {object} params.session - The session object.
     * @param {object} params.token - The JWT token.
     * @returns {Promise<object>} The updated session object.
     */
    async session({ session, token }) {
      // Add the role and shop IDs from the token to the session object.
      if (session?.user) {
        session.user.role = token.role || "shop";
        session.user.shopIds = token.shopIds || [];
      }
      return session;
    },
  },
};
