# Project Analysis

This document provides a detailed analysis of the project, including its functional and non-functional features.

## Functional Features

The project is a vehicle maintenance application that appears to be in a transitional state, with three main components: a standalone Express backend, an older Next.js application (in `src/app`), and a newer Next.js application (in `app`).

### 1. Express Backend API (`server.js` and `routes/`)

This is a standalone Node.js server that provides the core maintenance data API.

*   **Maintenance Data Retrieval:**
    *   `GET /api/maintenance`: Retrieves a list of maintenance services for a specific vehicle, identified by its year, make, and model.
    *   `GET /api/vin-maintenance`: Retrieves maintenance services for a vehicle by its Vehicle Identification Number (VIN). It first decodes the VIN using the NHTSA API to get the year, make, and model, and then fetches the corresponding data. It also supports filtering the results by schedule type (e.g., "normal" or "severe") and transmission type.
*   **Next Due Maintenance Calculation:**
    *   `GET /api/vin-next-due`: A sophisticated endpoint that calculates which maintenance services are currently due or will be due soon for a specific vehicle. This calculation is based on the vehicle's VIN, its current odometer reading, and its age in months. The logic can handle various types of service intervals, such as "at X miles" and "every Y miles".
*   **VIN Decoding:**
    *   Integrates with the National Highway Traffic Safety Administration (NHTSA) API to decode VINs, translating them into a structured format of year, make, and model.
*   **Data Sanitization:**
    *   Includes helper functions to clean and standardize the maintenance data retrieved from the database, ensuring consistency and correcting potential formatting issues.

### 2. Next.js Application (`src/app`) - Older Version (Prototype)

This appears to be the original version of the application, which includes a user-facing dashboard and a prototype of the maintenance recommendation feature.

*   **User Authentication:**
    *   Provides user registration (`/register`) and login (`/login`) pages.
    *   Uses NextAuth.js for session management and authentication.
*   **Shop Management Dashboard:**
    *   A dashboard (`/dashboard`) for authenticated users to manage their automotive shops.
    *   It displays a list of shops associated with the logged-in user. Users with an "admin" role can view all shops.
    *   Includes a form to add a new shop, with fields for "Autoflow" API credentials, suggesting an integration with this third-party service.
*   **Maintenance Recommendations (MVP):**
    *   A page (`/maintenance`) that serves as a proof-of-concept for displaying maintenance recommendations.
    *   It uses a hardcoded VIN to fetch and display a maintenance report.
    *   It offers two different views: a detailed "Advisor View" for service advisors and a simpler "Customer View" for vehicle owners.
    *   It calculates and displays recommended services based on hardcoded maintenance schedules and last service data.
    *   It includes a timeline of past service events for the vehicle.
    *   Provides functionality to print the report or save it as a PDF.
*   **API Routes (Next.js Pages Router):**
    *   A set of API endpoints built with the Next.js Pages Router to support the frontend functionality. This includes routes for user registration, shop management, and data ingestion from external sources like Carfax and Digital Vehicle Inspection (DVI) systems. It also includes a webhook for receiving data from Autoflow.

### 3. Next.js Application (`app`) - Newer Version

This is a newer, more modern version of the application, built with the Next.js App Router. It seems to be in the process of replacing the older `src/app` version.

*   **Fleet Maintenance Dashboard:**
    *   A new dashboard (`/dashboard`) that provides a high-level overview of the maintenance status of an entire fleet of vehicles.
    *   It displays key metrics, such as the number of service recommendations that are "Overdue," "Due," "Coming Soon," or "Not Yet Due."
    *   It also shows a list of the most recently updated vehicles in the system.
*   **Vehicle Details Page:**
    *   The dashboard links to individual vehicle detail pages (`/vehicle/[vin]`), which would likely display comprehensive information about a specific vehicle, although this page is not fully implemented yet.
*   **Modern API Routes (Next.js App Router):**
    *   A new set of API routes in the `app/api` directory that are intended to power the new version of the application. These routes seem to be more organized and feature-rich, with dedicated endpoints for fetching maintenance plans, analyzing data, and more. This new API structure appears designed to eventually replace both the Express backend and the older `src/app/api` routes.

## Non-Functional Features

These are the underlying qualities and characteristics of the system.

*   **Performance:**
    *   The backend uses efficient database queries with indexing (as suggested by the `add-ymm-indexes.js` script) to ensure fast data retrieval.
    *   The newer frontend in the `app` directory uses server-side rendering and `force-dynamic` to ensure that the data is always fresh.
    *   The use of Next.js with Turbopack for development and builds is aimed at providing a fast and responsive developer experience and optimized production builds.
*   **Security:**
    *   **Authentication:** The application uses NextAuth.js, a well-established library for handling user authentication, which helps protect against common security vulnerabilities.
    *   **Authorization:** The dashboard in `src/app` implements role-based access control, ensuring that users can only see the data they are authorized to view.
    *   **Credential Management:** The application stores sensitive credentials like API keys and passwords on the server-side and does not expose them to the client. It uses environment variables to manage sensitive information.
*   **Usability:**
    *   The application provides distinct user interfaces for different roles (e.g., "Advisor View" vs. "Customer View"), which improves the user experience by tailoring the information to the user's needs.
    *   The newer dashboard provides a clear and concise overview of the fleet's maintenance status, making it easy for users to understand the state of their vehicles at a glance.
    *   The UI is built with Tailwind CSS, a utility-first CSS framework that allows for rapid development of clean and modern user interfaces.
*   **Reliability & Maintainability:**
    *   **Code Organization:** The project is structured into separate directories for the frontend, backend, libraries, and scripts, which makes the codebase easier to navigate and maintain. However, the presence of two separate Next.js applications (`app` and `src/app`) and a standalone Express server adds complexity.
    *   **Database Tooling:** The use of both Mongoose and Prisma suggests a transition period. While this can add complexity, Prisma's static typing and schema management features can improve database reliability and developer experience in the long run.
    *   **Linting:** The project is configured with ESLint to enforce a consistent code style and catch potential errors before they become bugs.
    *   **Data Validation:** The use of Zod for schema validation (inferred from `package.json`) helps ensure data integrity by validating the structure and types of data moving through the application.
