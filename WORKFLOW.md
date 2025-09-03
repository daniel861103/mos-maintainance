# System Workflow and Data Flow

This document outlines the data flow and workflow of the MOS Maintenance MVP application.

## Data Flow Diagram

This diagram illustrates how data moves through the system.

```mermaid
graph TD
    subgraph External Sources
        A[Autoflow System]
    end

    subgraph Application Backend
        B[Webhook Endpoint<br>/api/webhooks/autoflow]
        C[Maintenance API<br>/api/maintenance]
        D[Vehicle Analyzer<br>/api/vehicle/analyze]
    end

    subgraph Database (MongoDB)
        E[Prisma Models<br>- vehicle<br>- vehicleEvent<br>- serviceRecommendation]
        F[Mongoose Models<br>- Vehicle<br>- OdometerPoint<br>- etc.]
        G[services_by_ymm collection]
    end

    subgraph Frontend
        H[Dashboard UI<br>/dashboard]
    end

    A --sends webhook--> B
    B --upserts/creates--> E
    B --can trigger--> D
    C --reads from--> G
    H --fetches data from--> E
```

**Description of Data Flow:**

1.  **External Source (Autoflow):** The primary data source is the Autoflow system, which sends webhook events containing vehicle and service information.
2.  **Webhook Ingestion:** The Next.js backend receives these webhooks at the `/api/webhooks/autoflow` endpoint.
3.  **Data Processing & Storage:**
    *   The webhook handler parses the data.
    *   It uses **Prisma** to `upsert` vehicle data, create `vehicleEvent` logs, and manage `serviceRecommendation` records in the MongoDB database.
4.  **Dashboard Display:** The frontend dashboard, a server-side rendered React component, fetches data directly from the database using Prisma and displays the vehicle maintenance status.
5.  **Alternative Maintenance Logic:** A separate `/api/maintenance` endpoint exists that can provide maintenance recommendations based on a vehicle's year, make, and model. It reads from a `services_by_ymm` collection, which is distinct from the primary data flow.

## Workflow Diagram

This diagram illustrates the sequence of operations in the primary user-facing workflow.

```mermaid
sequenceDiagram
    participant User
    participant Browser
    participant NextJsServer
    participant Database

    User->>Browser: Navigates to the application
    Browser->>NextJsServer: GET /dashboard
    NextJsServer->>Database: prisma.vehicle.findMany()
    NextJsServer->>Database: prisma.serviceRecommendation.groupBy()
    Database-->>NextJsServer: Returns vehicle and recommendation data
    NextJsServer-->>Browser: Renders HTML for the dashboard
    Browser-->>User: Displays Dashboard with vehicle list and stats

    User->>Browser: Clicks on a VIN link
    Browser->>NextJsServer: GET /vehicle/{vin}
    NextJsServer->>Database: Fetches data for the specific VIN
    Database-->>NextJsServer: Returns vehicle data
    NextJsServer-->>Browser: Renders vehicle detail page
    Browser-->>User: Displays vehicle detail page
```

**Description of Workflow:**

1.  **User Access:** A user accesses the dashboard page.
2.  **Server-Side Rendering:** The Next.js server receives the request for the dashboard.
3.  **Data Fetching:** The server fetches the list of recent vehicles and the counts of service recommendations directly from the MongoDB database via Prisma.
4.  **Page Render:** The server renders the complete HTML for the dashboard and sends it to the browser.
5.  **User Interaction:** The user can view the dashboard and click on a specific vehicle's VIN to navigate to its detail page, triggering a similar server-side rendering workflow for that page.
