import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@/db/schema";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl && process.env.NEXT_PHASE !== "phase-production-build") {
  console.warn("DATABASE_URL is not set. Database routes will fail until it is configured.");
}

const client = postgres(databaseUrl || "postgres://127.0.0.1:5432/secondpass", {
  max: 8,
  idle_timeout: 20,
  connect_timeout: 10,
});

export const db = drizzle(client, { schema });
export { client as sql };
