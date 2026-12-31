// `npm run demo`: the website with a year of made-up data. Your own data is never touched.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HEALTH = 'http://127.0.0.1:8020/health';
const here = fileURLToPath(new URL('.', import.meta.url));
const backend = fileURLToPath(new URL('../fixora-backend/', import.meta.url));
const python = backend + (process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python');

const up = () => fetch(HEALTH).then((r) => r.ok, () => false);
const children = [];
const stop = (code) => {
  children.forEach((c) => c.kill());
  process.exit(code);
};
process.on('SIGINT', () => stop(0));

if (await up()) {
  console.log('Using the sample server that is already running.');
} else {
  const server = spawn(python, ['-m', 'app.demo'], { cwd: backend, stdio: 'inherit' });
  server.on('error', () => {
    console.error(`Couldn't find Python at ${python}. Set up the backend first: see fixora-backend/README.md.`);
    stop(1);
  });
  server.on('exit', (code) => stop(code ?? 1));
  children.push(server);
  while (!(await up())) await new Promise((r) => setTimeout(r, 500));
}

const site = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--mode', 'demo', '--port', '5174', '--open'], { cwd: here, stdio: 'inherit' });
site.on('exit', (code) => stop(code ?? 0));
children.push(site);
