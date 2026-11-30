// Deploys the built site (dist/) as its own Vercel project: the repo root belongs to the API project.
import { execSync } from 'node:child_process';
import { copyFileSync, rmSync } from 'node:fs';

copyFileSync('vercel.json', 'dist/vercel.json');
const run = (cmd) => execSync(cmd, { cwd: 'dist', stdio: 'inherit' });
run('vercel.cmd link --yes --project talewalk-web');
// Linking connects the GitHub repo, and a push would then deploy the repo root over the site.
try {
  run('vercel.cmd git disconnect --yes');
} catch {
  // Not connected.
}
// `vercel link` writes a token here; it must not lie in the folder that is uploaded.
rmSync('dist/.env.local', { force: true });
run('vercel.cmd deploy --prod --yes');
