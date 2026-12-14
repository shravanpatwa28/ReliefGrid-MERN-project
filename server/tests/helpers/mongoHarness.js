const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { connectDB, disconnectDB } = require('../../src/config/db');

function isPortOpen(port, host = '127.0.0.1', timeoutMs = 400) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    const finish = (result) => {
      if (!settled) {
        settled = true;
        socket.destroy();
        resolve(result);
      }
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
    socket.connect(port, host);
  });
}

function getAvailablePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

function resolveMongodBinary() {
  const candidates = [
    process.env.MONGOD_PATH,
    'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe',
    'C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe',
    'mongod',
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (candidate === 'mongod' || fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

async function waitForPort(port, proc, timeoutMs = 10000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (proc && proc.exitCode !== null) {
      throw new Error(`mongod exited prematurely with code ${proc.exitCode}`);
    }
    if (await isPortOpen(port)) {
      return;
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for mongod on port ${port}`);
}

async function setupTestMongo() {
  if (process.env.TEST_MONGO_URI) {
    await connectDB(process.env.TEST_MONGO_URI);
    return { teardown: disconnectDB };
  }

  if (await isPortOpen(27017)) {
    await connectDB('mongodb://127.0.0.1:27017/reliefgrid_test');
    return { teardown: disconnectDB };
  }

  const mongodBin = resolveMongodBinary();
  if (!mongodBin) {
    throw new Error(
      'No running MongoDB found on 127.0.0.1:27017 and mongod binary was not found. Set TEST_MONGO_URI to run tests.'
    );
  }

  const port = await getAvailablePort();
  const dbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'reliefgrid-test-db-'));
  const proc = spawn(
    mongodBin,
    ['--dbpath', dbDir, '--port', String(port), '--bind_ip', '127.0.0.1'],
    { stdio: 'ignore' }
  );

  await waitForPort(port, proc);
  await connectDB(`mongodb://127.0.0.1:${port}/reliefgrid_test`);

  return {
    teardown: async () => {
      await disconnectDB();
      if (proc.exitCode === null) {
        proc.kill();
        await new Promise((resolve) => {
          proc.once('exit', resolve);
          setTimeout(resolve, 3000);
        });
      }
      try {
        fs.rmSync(dbDir, {
          recursive: true,
          force: true,
          maxRetries: 6,
          retryDelay: 250,
        });
      } catch {
        // Ignore transient Windows file lock on OS temp folder cleanup
      }
    },
  };
}

module.exports = { setupTestMongo };
