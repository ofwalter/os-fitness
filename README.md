# OS Fitness

A one-screen weight tracker for one person. Terms are defined in [GLOSSARY.md](./GLOSSARY.md).

## Deploy

1. Import this repo into Vercel. The first deploy fails until steps 2 and 3 are done.
2. In the project's **Storage** tab, create a Neon database and connect it. This sets `DATABASE_URL`.
3. In **Settings > Environment Variables**, add `APP_PASSPHRASE`. Changing it later signs every device out.
4. Redeploy. Each build creates any missing tables.

## Develop

Copy `.env.example` to `.env.local` and fill it in, then run `npm install`, `npm run dev` and `npm test`.
Use a separate Neon branch if you don't want to touch your real weigh-ins.
To create the tables: `node --env-file=.env.local scripts/migrate.mjs`.
