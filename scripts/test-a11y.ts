#!/usr/bin/env node
/**
 * Runs pa11y-ci against a temporary Eleventy test server.
 * Equivalent to the old "test:a11y" shell pipeline, without leaving the
 * server running in the background or hanging non-interactive shells.
 */
import {spawn} from 'node:child_process';
import process from 'node:process';

const PORT = 8080;
const BASE_URL = `http://localhost:${PORT}/`;

const sleep = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

async function waitForServer(timeoutMs = 45000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const response = await fetch(BASE_URL);
      if (response.ok) return;
    } catch {
      // server not ready yet
    }
    await sleep(500);
  }
  throw new Error(`Eleventy test server did not start at ${BASE_URL}`);
}

function run(command: string, args: string[], options: Record<string, unknown> = {}): Promise<number> {
  return new Promise<number>((resolve, reject) => {
    const child = spawn(command, args, {stdio: 'inherit', ...options});
    child.on('error', reject);
    child.on('exit', code => resolve(code ?? 1));
  });
}

const server = spawn('npm', ['run', 'pa11y:serve'], {
  stdio: 'ignore',
  detached: true,
  env: {...process.env, ELEVENTY_ENV: 'test'}
});

let exitCode = 1;
try {
  await waitForServer();
  exitCode = await run('npm', ['run', 'pa11y:test']);
} finally {
  try {
    if (server.pid !== undefined) process.kill(-server.pid, 'SIGTERM');
  } catch {
    // already stopped
  }
}

process.exitCode = exitCode;
