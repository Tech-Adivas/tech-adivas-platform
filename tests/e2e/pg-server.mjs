// Test-only PostgreSQL-compatible server (PGlite over the wire protocol) so the real app and the real migration runner can be exercised
// without installing PostgreSQL. Not for production. Listens on 127.0.0.1:${PGPORT:-5544}.
import {PGlite} from '@electric-sql/pglite';
import {btree_gist} from '@electric-sql/pglite/contrib/btree_gist';
import {PGLiteSocketServer} from '@electric-sql/pglite-socket';
// The dev server compiles each route separately and every compiled route opens its own small pool, so the demo needs headroom; idle
// connections are closed after 10 s by the app (PG_IDLE_TIMEOUT_MS in scripts/demo-local.sh), so the count stays low.
const db = await PGlite.create({extensions: {btree_gist}});
await new PGLiteSocketServer({db, port: Number(process.env.PGPORT || 5544), host: '127.0.0.1', maxConnections: Number(process.env.PG_MAX_CONNECTIONS) || 500}).start();
console.log('ready');
setInterval(() => {}, 1 << 30);
