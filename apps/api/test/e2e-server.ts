// The real API on an in-memory database with MOCK_AI, for the Maestro flows in the simulator.
import { seedReview } from '../src/services/seed.js';
import { createTestApp, PASSWORD, signUp } from './test-app.js';

if (process.env['MOCK_AI'] !== 'true') throw new Error('Run with MOCK_AI=true');
const { app, db } = await createTestApp();
// Test accounts with data; they exist only in this process's memory.
for (const locale of ['da', 'en']) {
  const email = `${locale}@example.com`;
  await signUp(app, { email, password: PASSWORD });
  console.log(await seedReview(db, email, locale === 'da'));
}
app.listen(3917, '127.0.0.1', () => console.log('E2E API on http://localhost:3917'));
