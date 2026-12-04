/**
 * @file Development server entry point.
 * @module server/dev
 *
 * Boots the Express API server and attaches Vite in middleware mode with HMR
 * so backend routes and the React client run on the same origin during development.
 */

import { createServer } from 'vite';
import { createApp } from './app';
const app = createApp();
const port = Number(process.env.PORT ?? 3000);
const http = app.listen(port, '127.0.0.1');
const vite = await createServer({
  server: { middlewareMode: true, hmr: { server: http } },
});
app.use(vite.middlewares);
console.log('Service Pulse is ready at http://127.0.0.1:' + port);
