// Runs the API and the Vite dev server together. One command, one terminal.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const children = [
  ['api', ['--prefix', 'server', 'run', 'dev']],
  ['web', ['--prefix', 'client', 'run', 'dev']],
].map(([label, args]) => {
  const child = spawn('npm', args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  for (const stream of [child.stdout, child.stderr]) {
    stream.on('data', (chunk) => {
      for (const line of String(chunk).trimEnd().split('\n')) console.log(`[${label}] ${line}`);
    });
  }
  return child;
});

const shutdown = () => { children.forEach((c) => c.kill('SIGTERM')); process.exit(0); };
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
