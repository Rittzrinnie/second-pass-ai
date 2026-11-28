import fs from "fs";
import path from "path";
import postgres from "postgres";

export async function migrate(databaseUrl = process.env.DATABASE_URL) {
  if (!databaseUrl) throw new Error("DATABASE_URL is required to migrate.");
  const sql = postgres(databaseUrl, { max: 1 });
  try {
    const file = path.join(process.cwd(), "drizzle", "0001_init.sql");
    await sql.unsafe(fs.readFileSync(file, "utf8"));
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
