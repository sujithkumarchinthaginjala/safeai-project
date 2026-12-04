/**
 * @file Production server entry point.
 * @module server/start
 *
 * Starts the Express API server and serves the prebuilt Vite client bundle
 * from `dist/` on `127.0.0.1` using `PORT` (default `3000`).
 */

import express from 'express';
import { fileURLToPath } from 'node:url';
import { createApp } from './app';
const app = createApp();
app.use(express.static(fileURLToPath(new URL('../dist/', import.meta.url))));
const port = Number(process.env.PORT ?? 3000);
app.listen(port, '127.0.0.1', (error?: Error) => {
  if (error) {
    console.error(
      'Could not start Service Pulse on port ' + port + '. ' + error.message,
    );
    process.exitCode = 1;
    return;
  }
  console.log('Service Pulse is ready at http://127.0.0.1:' + port);
});
