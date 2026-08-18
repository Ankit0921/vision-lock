import { createApp } from './app.js';
import { connectDb } from './db.js';
import { config } from './config.js';

const app = createApp();

connectDb()
  .then(() => {
    app.listen(config.port, () => {
      console.log(`[server] listening on http://localhost:${config.port} (${config.isProd ? 'production' : 'development'})`);
    });
  })
  .catch((err) => {
    console.error('[server] startup failed:', err.message);
    process.exit(1);
  });
