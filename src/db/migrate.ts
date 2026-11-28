import fs from "fs";
import path from "path";
import postgres from "postgres";

export async function migrate(databaseUrl = process.env.DATABASE_URL) {
  if (!databaseUrl) throw new Error("DATABASE_URL is required to migrate.");
  const sql = postgres(databaseUrl, { max: 1 });
  try {
    // Every file is idempotent (IF NOT EXISTS), so all of them run in order each time.
    const dir = path.join(process.cwd(), "drizzle");
    const files = fs.readdirSync(dir).filter((name) => /^\d{4}_.*\.sql$/.test(name)).sort();
    for (const file of files) await sql.unsafe(fs.readFileSync(path.join(dir, file), "utf8"));
  } finally {
    await sql.end();
  }
}

const isDirectRun = process.argv[1]?.includes("migrate");
if (isDirectRun) {
  migrate()
    .then(() => {
      console.log("Migrations applied.");
      process.exit(0);
    })
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}
