// Fills an EXISTING, empty email account with three weeks of data, for App Review.
// Usage (from apps/api, with DATABASE_URL in the environment):
//   node --conditions=@talewalk/source --import tsx scripts/seed-review.ts <email>
// It never creates an account, and refuses one that already has habits.
import { getDb } from '../src/db/client.js';
import { seedReview } from '../src/services/seed.js';

const email = process.argv[2]?.toLowerCase();
if (!email) throw new Error('Give the email of the review account');
console.log(await seedReview(getDb(), email));
