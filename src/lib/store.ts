import fs from "fs";
import path from "path";
import type { Database, Scan, Site } from "@/lib/types";

const SEED_SITE: Site = {
  id: "site_lindenmarkt",
  name: "Lindenmarkt demo shop",
  url: "/demo/lindenmarkt",
  schedule: "weekly",
  createdAt: "2026-11-28T00:00:00.000Z",
  lastScanId: null,
  lastScanAt: null,
  nextScanAt: "2026-11-28T00:00:00.000Z",
};

function storePath(): string {
  if (process.env.STORE_PATH) return process.env.STORE_PATH;
  if (process.env.VERCEL) return path.join("/tmp", "second-pass-store.json");
  return path.join(process.cwd(), "data", "store.json");
}

function emptyDb(): Database {
  return {
    sites: [{ ...SEED_SITE }],
    scans: [],
    explanationCache: {},
  };
}

export function readDb(): Database {
  const file = storePath();
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as Database;
    if (!parsed.sites || !parsed.scans || !parsed.explanationCache) return emptyDb();
    return parsed;
  } catch {
    return emptyDb();
  }
}

function writeDb(db: Database) {
  const file = storePath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db));
  fs.renameSync(tmp, file);
}

let chain: Promise<unknown> = Promise.resolve();

export function updateDb<T>(mutator: (db: Database) => T): Promise<T> {
  const run = chain.then(() => {
    const db = readDb();
    const result = mutator(db);
    writeDb(db);
    return result;
  });
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export function getScan(id: string): Scan | null {
  return readDb().scans.find((scan) => scan.id === id) ?? null;
}

export function getSite(id: string): Site | null {
  return readDb().sites.find((site) => site.id === id) ?? null;
}
