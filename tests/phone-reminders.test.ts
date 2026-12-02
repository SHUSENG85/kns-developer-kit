import assert from 'node:assert/strict';
import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { KnsHttpError, phoneReminders } from '../server-kit/kns-server-kit.ts';

const read = async (req: IncomingMessage) => {
  let text = '';
  for await (const chunk of req) text += chunk;
  return JSON.parse(text || '{}');
};

test('phoneReminders: service identity from Core, one call to Publishing, refusals surface', async () => {
  const seen: Array<{ url: string; auth?: string; assertion?: string; body: unknown }> = [];
  let switchedOn = false;
  const server = createServer(async (req, res) => {
    const body = await read(req);
    seen.push({
      url: req.url!,
      auth: req.headers.authorization,
      assertion: req.headers['x-kns-service-assertion'] as string | undefined,
      body,
    });
    res.setHeader('content-type', 'application/json');
    if (req.url === '/internal/v1/identity/assertions') {
      res.end(
        JSON.stringify({
          data: {
            assertion: 'synthetic-assertion',
            expiresAt: new Date(Date.now() + 60_000).toISOString(),
          },
        }),
      );
    } else if (req.url === '/api/v1/publishing/personal-reminders' && switchedOn) {
      res.end(JSON.stringify({ data: { devices: 1, delivered: 1 } }));
    } else {
      res.statusCode = 403;
      res.end(
        JSON.stringify({
          error: { code: 'REMINDERS_NOT_SWITCHED_ON', message: 'not switched on' },
        }),
      );
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const remind = phoneReminders({
      identityUrl: base,
      publishingUrl: base,
      credential: 'synthetic-service-token-for-tests-only',
    });
    const reminder = {
      userId: '00000000-0000-4000-8000-000000000001',
      title: 'Esok: kelas ganti 3A5',
      body: 'Masa 2, 08:10.',
      tag: 'hello-synthetic-1',
      path: '/hello/',
    };
    await assert.rejects(
      remind(reminder),
      (error: unknown) =>
        error instanceof KnsHttpError && (error as KnsHttpError).statusCode === 403,
      'off until switched on',
    );
    switchedOn = true;
    assert.deepEqual(await remind(reminder), { devices: 1, delivered: 1 });
    const assertions = seen.filter((s) => s.url === '/internal/v1/identity/assertions');
    assert.equal(assertions.length, 1, 'the service assertion is reused while valid');
    assert.equal(assertions[0].auth, 'Bearer synthetic-service-token-for-tests-only');
    assert.deepEqual(assertions[0].body, { audience: 'publishing' });
    const sent = seen.filter((s) => s.url === '/api/v1/publishing/personal-reminders');
    assert.equal(sent.at(-1)!.assertion, 'synthetic-assertion');
    assert.equal(sent.at(-1)!.auth, undefined, 'the service token never goes to Publishing');
    assert.deepEqual(sent.at(-1)!.body, reminder);
  } finally {
    server.close();
  }
});
