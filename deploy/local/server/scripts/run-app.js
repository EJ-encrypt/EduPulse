/**
 * EduPulse school server supervisor.
 *
 * Started at boot by the "EduPulse App" scheduled task. It waits for the
 * database, applies any pending migrations, then runs the API and the web
 * app, restarting either one if it crashes. Output goes to logs\.
 */
'use strict';

const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const net = require('net');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const NODE = process.execPath;
const LOGS = path.join(ROOT, 'logs');
const API_DIR = path.join(ROOT, 'app', 'api');
const WEB_DIR = path.join(ROOT, 'app', 'web', 'apps', 'web');

// The web app is built to proxy /api to this port (see build-bundle.ps1).
const API_PORT = 4100;
const MAX_LOG_BYTES = 10 * 1024 * 1024;

fs.mkdirSync(LOGS, { recursive: true });

function rotate(file) {
  try {
    if (fs.statSync(file).size > MAX_LOG_BYTES) {
      fs.renameSync(file, `${file}.old`);
    }
  } catch {
    // File does not exist yet.
  }
}

function log(message) {
  const file = path.join(LOGS, 'supervisor.log');
  const line = `[${new Date().toISOString()}] ${message}\n`;
  fs.appendFileSync(file, line);
  process.stdout.write(line);
}

function loadEnv(file) {
  const env = {};
  for (const raw of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    env[line.slice(0, eq).trim()] = line
      .slice(eq + 1)
      .trim()
      .replace(/^"(.*)"$/, '$1');
  }
  return env;
}

function waitForPort(port, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve) => {
    const attempt = () => {
      const socket = net.connect({ port, host: '127.0.0.1' });
      socket.once('connect', () => {
        socket.destroy();
        resolve(true);
      });
      socket.once('error', () => {
        socket.destroy();
        if (Date.now() > deadline) resolve(false);
        else setTimeout(attempt, 1000);
      });
    };
    attempt();
  });
}

const config = loadEnv(path.join(ROOT, 'config', 'edupulse.env'));
const DB_PORT = Number(config.DB_PORT);
const WEB_PORT = Number(config.WEB_PORT);

const baseEnv = {
  ...process.env,
  ...config,
  NODE_ENV: 'production',
  CHECKPOINT_DISABLE: '1',
  PRISMA_HIDE_UPDATE_MESSAGE: '1',
  NEXT_TELEMETRY_DISABLED: '1',
};

const children = new Map();
let stopping = false;

function supervise(name, args, env, cwd) {
  let delayMs = 2000;
  let startedAt = 0;

  const start = () => {
    const logFile = path.join(LOGS, `${name}.log`);
    rotate(logFile);
    const out = fs.openSync(logFile, 'a');
    startedAt = Date.now();
    const child = spawn(NODE, args, {
      cwd,
      env,
      stdio: ['ignore', out, out],
      windowsHide: true,
    });
    children.set(name, child);
    log(`${name} started (pid ${child.pid})`);

    child.on('exit', (code, signal) => {
      fs.closeSync(out);
      children.delete(name);
      if (stopping) return;
      // Reset the back-off after a run that stayed up for a while.
      if (Date.now() - startedAt > 60_000) delayMs = 2000;
      log(`${name} exited (code ${code}, signal ${signal}); restarting in ${delayMs / 1000}s`);
      setTimeout(start, delayMs);
      delayMs = Math.min(delayMs * 2, 30_000);
    });
  };

  start();
}

function stopAll() {
  stopping = true;
  for (const child of children.values()) child.kill();
  setTimeout(() => process.exit(0), 3000);
}
process.on('SIGINT', stopAll);
process.on('SIGTERM', stopAll);

async function main() {
  log('EduPulse starting');

  if (!(await waitForPort(DB_PORT, 180_000))) {
    log(`Database is not reachable on port ${DB_PORT}. Is the EduPulseDB service running?`);
    process.exit(1);
  }

  const migrate = spawnSync(
    NODE,
    [
      path.join(API_DIR, 'node_modules', 'prisma', 'build', 'index.js'),
      'migrate',
      'deploy',
      '--schema',
      path.join(API_DIR, 'prisma', 'schema.prisma'),
    ],
    { cwd: API_DIR, env: baseEnv, encoding: 'utf8', windowsHide: true },
  );
  log(`migrations:\n${(migrate.stdout || '') + (migrate.stderr || '')}`.trim());
  if (migrate.status !== 0) {
    log('Database migration failed; not starting.');
    process.exit(1);
  }

  // Load the shared past BECE questions. A failure here should not stop the
  // school from using the rest of EduPulse, so it is only logged.
  const questions = spawnSync(NODE, [path.join(__dirname, 'load-past-questions.js')], {
    cwd: API_DIR,
    env: baseEnv,
    encoding: 'utf8',
    windowsHide: true,
  });
  log(`past questions:\n${(questions.stdout || '') + (questions.stderr || '')}`.trim());

  supervise(
    'api',
    [path.join(API_DIR, 'dist', 'src', 'main.js')],
    { ...baseEnv, PORT: String(API_PORT), HOST: '127.0.0.1' },
    API_DIR,
  );

  if (!(await waitForPort(API_PORT, 120_000))) {
    log('API did not start within 2 minutes; see logs\\api.log. Starting the web app anyway.');
  }

  supervise(
    'web',
    [path.join(WEB_DIR, 'server.js')],
    { ...baseEnv, PORT: String(WEB_PORT), HOSTNAME: '0.0.0.0' },
    WEB_DIR,
  );

  log(`EduPulse running on port ${WEB_PORT}`);
}

main().catch((error) => {
  log(`Fatal: ${error && error.stack ? error.stack : error}`);
  process.exit(1);
});
