import { describe, expect, it } from 'vitest';
import { createLogger } from './logger.js';

const PASSWORD = 'Correct-Horse-Battery-42';
const HASH = '$argon2id$v=19$m=19456,t=2,p=1$c2FsdA$aGFzaA';
const TOKEN = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.c2lnbmF0dXJl';

/** A logger of the application that writes into memory instead of stdout. */
function capture(): { lines: string[]; log: ReturnType<typeof createLogger> } {
  const lines: string[] = [];
  const log = createLogger({ write: (line: string) => lines.push(line) }, 'info');
  return { lines, log };
}

describe('application logger (NFR-18, ASVS V7.1.1)', () => {
  it('writes the message and the harmless fields', () => {
    const { lines, log } = capture();

    log.info({ username: 'ada', port: 3000 }, 'something happened');

    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0] ?? '{}')).toMatchObject({
      name: 'phishguard-api',
      username: 'ada',
      port: 3000,
      msg: 'something happened',
    });
  });

  it('removes a password, a hash and a token on the top level', () => {
    const { lines, log } = capture();

    log.info({ password: PASSWORD, passwordHash: HASH, accessToken: TOKEN, token: TOKEN }, 'top');

    const written = lines.join('');
    expect(written).toContain('"msg":"top"');
    for (const secret of [PASSWORD, HASH, TOKEN]) expect(written).not.toContain(secret);
  });

  it('removes them one level down: a logged request body, user row or token response', () => {
    const { lines, log } = capture();

    log.info({ body: { username: 'ada', password: PASSWORD } }, 'body');
    log.info({ user: { username: 'ada', passwordHash: HASH } }, 'user');
    log.info({ response: { accessToken: TOKEN, tokenType: 'Bearer' } }, 'response');

    const written = lines.join('');
    expect(lines).toHaveLength(3);
    expect(written).toContain('ada');
    for (const secret of [PASSWORD, HASH, TOKEN]) expect(written).not.toContain(secret);
  });

  it('removes the Authorization header and the cookies of a logged request', () => {
    const { lines, log } = capture();

    log.info(
      {
        req: { headers: { authorization: `Bearer ${TOKEN}`, cookie: `session=${TOKEN}` } },
        headers: { authorization: `Bearer ${TOKEN}` },
        authorization: `Bearer ${TOKEN}`,
      },
      'request',
    );

    const written = lines.join('');
    expect(written).toContain('"msg":"request"');
    expect(written).not.toContain(TOKEN);
    expect(written).not.toContain('Bearer');
  });
});
