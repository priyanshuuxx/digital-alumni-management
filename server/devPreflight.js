import net from 'node:net';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';

function portIsBusy(port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: '127.0.0.1', port });
    socket.once('connect', () => { socket.destroy(); resolve(true); });
    socket.once('error', (error) => resolve(error.code !== 'ECONNREFUSED'));
  });
}

const [clientBusy, apiBusy] = await Promise.all([portIsBusy(5173), portIsBusy(5002)]);
const busy = [clientBusy && '5173 (web app)', apiBusy && '5002 (API)'].filter(Boolean).join(' and ');
if (clientBusy || apiBusy) {
  if (clientBusy && apiBusy) {
    try {
      const [page, health] = await Promise.all([
        fetch('http://127.0.0.1:5173/', { signal: AbortSignal.timeout(1500) }),
        fetch('http://127.0.0.1:5002/api/health', { signal: AbortSignal.timeout(1500) }),
      ]);
      const status = await health.json();
      if (page.ok && health.ok && status.status === 'ok') {
        console.log('Digital Alumni Management is already running at http://localhost:5173.');
        console.log(`API status: ${status.database}. Reuse the existing browser tab; do not start another dev session.`);
        console.log('To restart it, press Ctrl+C in the terminal running the original npm run dev, then run npm run dev once.');
        process.exit(0);
      }
  } catch {
    console.log('The default app ports are already occupied, so no duplicate servers were started.');
    console.log('Open http://localhost:5173 to use the running app, or stop the old dev session with Ctrl+C before restarting.');
    process.exit(0);
  }
  }

  console.error(`Cannot start another dev session: port(s) ${busy} are already in use.`);
  console.error('Stop the previous project session with Ctrl+C, then run npm run dev again.');
  process.exit(1);
}

const child = spawn(process.execPath, [resolve('node_modules/concurrently/dist/bin/concurrently.js'), 'npm:server:dev', 'npm:client:dev'], { stdio: 'inherit' });
child.once('error', (error) => { console.error(`Could not start development servers: ${error.message}`); process.exitCode = 1; });
child.once('exit', (code, signal) => { process.exitCode = signal === 'SIGINT' ? 130 : (code ?? 1); });
process.once('SIGINT', () => child.kill('SIGINT'));
process.once('SIGTERM', () => child.kill('SIGTERM'));
