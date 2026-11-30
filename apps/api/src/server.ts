import { createApp } from './app.js';

// Not 3000: other projects' dev servers on the same PC use it.
const port = Number(process.env['PORT'] ?? 3917);
createApp()
  .listen(port, '127.0.0.1', () => console.log(`Talewalk API on http://localhost:${port}`))
  .on('error', (err) => {
    console.error(err.message);
    process.exit(1);
  });
