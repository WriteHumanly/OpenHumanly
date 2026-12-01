import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { createApp } from './app';

async function close(server: Server): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
}

async function run(): Promise<void> {
  const app = createApp();
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address() as AddressInfo;
  const origin = `http://127.0.0.1:${address.port}`;

  try {
    for (const path of ['/health', '/api/v1/health']) {
      const response = await fetch(`${origin}${path}`);
      assert.equal(response.status, 200);
      const health = await response.json() as {
        status: string;
        timestamp: string;
        uptime: number;
      };
      assert.equal(health.status, 'ok');
      assert.ok(Number.isFinite(Date.parse(health.timestamp)));
      assert.ok(health.uptime >= 0);
    }

    const apiResponse = await fetch(`${origin}/api/v1`);
    assert.equal(apiResponse.status, 200);
    assert.equal((await apiResponse.json() as { name: string }).name, 'humanly API');

    const documentResponse = await fetch(`${origin}/api/v1/documents`);
    assert.equal(documentResponse.status, 401);

    for (const method of ['GET', 'POST']) {
      const response = await fetch(`${origin}/not-a-route`, { method });
      assert.equal(response.status, 404);
      assert.deepEqual(await response.json(), {
        success: false,
        error: 'Not found',
        message: `Cannot ${method} /not-a-route`,
      });
    }
  } finally {
    await close(server);
  }

  console.log('backend app smoke tests passed');
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
