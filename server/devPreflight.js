import net from 'node:net';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { apiPort, clientPort } from './config/settings.js';

function portIsBusy(port, host = '127.0.0.1') {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port });
    socket.once('connect', () => { socket.destroy(); resolve(true); });
    socket.once('error', (error) => {
      if (error.code === 'ECONNREFUSED') return resolve(false);
      reject(new Error(`Could not check local port ${port}: ${error.code}`));
    });
  });
}

const [clientBusy, apiBusy] = await Promise.all([portIsBusy(clientPort, 'localhost'), portIsBusy(apiPort)]);
const busy = [clientBusy && `${clientPort} (web app)`, apiBusy && `${apiPort} (API)`].filter(Boolean);
if (clientBusy && apiBusy) {
  try {
    const response = await fetch(`http://localhost:${clientPort}/api/v1/health`, { signal: AbortSignal.timeout(1500) });
    const health = await response.json();
    if (health.service === 'alumni-management') {
      console.log(`Digital Alumni Management is already running at http://localhost:${clientPort} (database: ${health.database}).`);
      process.exit(0);
    }
  } catch {
    // A different service may own either port.
  }
}
if (busy.length) {
  console.error(`Development ports already in use: ${busy.join(' and ')}. Stop the owning process or choose different ports in .env.`);
  process.exit(1);
}

const child = spawn(process.execPath, [resolve('node_modules/concurrently/dist/bin/concurrently.js'), '--kill-others-on-fail', 'npm:server:dev', 'npm:client:dev'], { stdio: 'inherit' });
child.once('error', (error) => { console.error(`Could not start development servers: ${error.message}`); process.exitCode = 1; });
child.once('exit', (code, signal) => { process.exitCode = signal === 'SIGINT' ? 130 : (code ?? 1); });
process.once('SIGINT', () => child.kill('SIGINT'));
process.once('SIGTERM', () => child.kill('SIGTERM'));
