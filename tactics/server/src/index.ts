// Point d'entrée : variables d'environnement, migration de la base, écoute.
import { buildApp } from './app.js';
import { migrate, pgDb } from './db.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL manquante');
const db = pgDb(url);
await migrate(db);
const app = buildApp(db, { secureCookie: process.env.COOKIE_SECURE !== 'false', logger: true });
await app.listen({ host: process.env.HOST ?? '0.0.0.0', port: Number(process.env.PORT ?? 3000) });
for (const sig of ['SIGINT', 'SIGTERM'] as const) process.on(sig, () => { void app.close().then(() => db.end()).then(() => process.exit(0)); });
