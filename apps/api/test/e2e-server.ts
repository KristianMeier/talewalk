// The real API on an in-memory database with MOCK_AI, for the Maestro flows in the simulator.
import { createTestApp } from './test-app.js';

if (process.env['MOCK_AI'] !== 'true') throw new Error('Run with MOCK_AI=true');
const { app } = await createTestApp();
app.listen(3917, '127.0.0.1', () => console.log('E2E API on http://localhost:3917'));
