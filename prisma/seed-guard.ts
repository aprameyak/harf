try {
  process.loadEnvFile();
} catch {}

const url = process.env.DATABASE_URL ?? "file:";
const production = process.env.NODE_ENV === "production" || !url.startsWith("file:");

if (production && process.env.ALLOW_RESEED !== "1") {
  console.error("Refusing to run: this deletes all progress and attempts. Set ALLOW_RESEED=1 to run it against this database.");
  process.exit(1);
}
