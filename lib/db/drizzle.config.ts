import { defineConfig } from "drizzle-kit";
import path from "path";

// Mirrors the connection precedence used by the runtime db client (lib/db/src/index.ts):
// prefer SUPABASE_DATABASE_URL when set, since that's the database the app actually queries.
const dbUrl = process.env.SUPABASE_DATABASE_URL ?? process.env.DATABASE_URL;

if (!dbUrl) {
  throw new Error("SUPABASE_DATABASE_URL (or DATABASE_URL), ensure the database is provisioned");
}

export default defineConfig({
  schema: path.join(__dirname, "./src/schema/index.ts"),
  dialect: "postgresql",
  dbCredentials: {
    url: dbUrl,
  },
});
