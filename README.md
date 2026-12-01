# Harf (حرف)

Read Arabic script into Latin-letter sounds.

The path starts with everyday words and phrases learned by meaning (greetings, numbers, family, food, questions, verbs, days, places) and brings in the script lesson by lesson. Practice drills the same vocabulary by topic.

## Setup

```bash
cp .env.example .env
npm install
npm run db:push
npm run db:seed
npm run dev
```

http://localhost:3000

Seed admin (local): `admin@harf.app` / `harf1234`

| Command | Purpose |
|---------|---------|
| `npm run dev` | Dev server |
| `npm run build` | Build |
| `npm run db:seed` | Seed curriculum |
| `npm run db:reset` | Wipe + re-seed |
| `npm run test:engine` | Transliteration tests |
| `npm run test:vocabulary` | Vocabulary and generated lesson checks |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |

Postgres: set `DATABASE_URL`, switch `provider` in `prisma/schema.prisma`, then `npm run db:push && ALLOW_RESEED=1 npm run db:seed`.

Seeding deletes all learner progress and attempts, so `db:seed` and `db:reset` refuse to run when `NODE_ENV=production` or `DATABASE_URL` is not a local `file:` database unless `ALLOW_RESEED=1` is set. `db:reset` checks before it wipes anything.

Admin access: seeded `admin@harf.app` has `role=admin`, or list emails in `ADMIN_EMAILS`.

## License

MIT
