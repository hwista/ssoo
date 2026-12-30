import { BadRequestException, HttpException, type ArgumentsHost } from '@nestjs/common';
import { jest } from '@jest/globals';
import { GlobalHttpExceptionFilter } from './http-exception.filter.js';

describe('GlobalHttpExceptionFilter secret masking', () => {
  it('redacts exception messages and sensitive query values from the response', () => {
    const marker = 'bms-s10-secret-marker';
    const json = jest.fn();
    const status = jest.fn(() => ({ json }));
    const host = {
      switchToHttp: () => ({
        getResponse: () => ({ status }),
        getRequest: () => ({
          path: '/api/bms/operations/attempts/invalid',
          url: `/api/bms/operations/attempts/invalid?access_token=${marker}`,
        }),
      }),
    } as unknown as ArgumentsHost;

    new GlobalHttpExceptionFilter().catch(
      new BadRequestException(`postgresql://operator:${marker}@db.internal/bms`),
      host,
    );

    expect(status).toHaveBeenCalledWith(400);
    const payload = JSON.stringify(json.mock.calls[0]?.[0]);
    expect(payload).not.toContain(marker);
    expect(payload).toContain('***');
  });
});

describe('GlobalHttpExceptionFilter DMS conflict recovery', () => {
  it.each(['/api/dms/file', '/api/dms/content'])('preserves the revision comparison contract for %s', path => {
    const json = jest.fn();
    const host = {
      switchToHttp: () => ({
        getResponse: () => ({ status: () => ({ json }) }),
        getRequest: () => ({ path, url: path }),
      }),
    } as unknown as ArgumentsHost;
    const details = { expectedRevisionSeq: 1, currentRevisionSeq: 2, serverContent: 'latest document', serverContentHash: 'server-hash', clientContentHash: 'draft-hash' };
    new GlobalHttpExceptionFilter().catch(new HttpException({ error: 'Document conflict', details: { ...details, internalSecret: 'must-not-leak' } }, 409), host);
    expect(json).toHaveBeenCalledWith(expect.objectContaining({
      error: expect.objectContaining({ message: 'Document conflict', statusCode: 409 }), details,
    }));
    expect(JSON.stringify(json.mock.calls)).not.toContain('must-not-leak');
  });

  it.each([
    ['/api/users', 409, 'Document conflict'],
    ['/api/dms/file', 403, 'Document conflict'],
    ['/api/dms/file', 409, 'Already exists'],
  ])('does not expose arbitrary exception details at %s (%s, %s)', (path, status, error) => {
    const json = jest.fn();
    const host = {
      switchToHttp: () => ({
        getResponse: () => ({ status: () => ({ json }) }),
        getRequest: () => ({ path, url: path }),
      }),
    } as unknown as ArgumentsHost;
    new GlobalHttpExceptionFilter().catch(new HttpException({ error, details: { serverContent: 'private-marker' } }, Number(status)), host);
    expect(JSON.stringify(json.mock.calls)).not.toContain('private-marker');
  });
});

describe('GlobalHttpExceptionFilter #8 logging', () => {
  const marker = 'filter-log-secret-marker';
  function run(exception: unknown, user?: { userId: string }) {
    const json = jest.fn();
    const host = {
      switchToHttp: () => ({
        getResponse: () => ({ status: () => ({ json }) }),
        getRequest: () => ({ method: 'POST', path: '/api/bms/contracts', url: `/api/bms/contracts?token=${marker}`, user }),
      }),
    } as unknown as ArgumentsHost;
    const filter = new GlobalHttpExceptionFilter();
    const logger = (filter as unknown as { logger: { error: (...args: unknown[]) => void; warn: (...args: unknown[]) => void } }).logger;
    const error = jest.spyOn(logger, 'error').mockImplementation(() => undefined);
    const warn = jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
    filter.catch(exception, host);
    return { json, error, warn };
  }

  it('logs unexpected errors with a redacted message and stack but keeps the generic response', () => {
    const { json, error, warn } = run(new Error(`connect postgresql://u:${marker}@db/x failed`), { userId: '7' });
    expect(json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.objectContaining({ message: 'Internal server error', statusCode: 500 }) }));
    expect(error).toHaveBeenCalledTimes(1);
    expect(warn).not.toHaveBeenCalled();
    const logged = JSON.stringify(error.mock.calls[0]);
    expect(logged).toContain('POST /api/bms/contracts');
    expect(logged).toContain('userId=7');
    expect(logged).not.toContain(marker);
  });

  it.each([403, 429])('logs %s as a security event', (statusCode) => {
    const { error, warn } = run(new HttpException('denied', statusCode));
    expect(warn).toHaveBeenCalledTimes(1);
    expect(error).not.toHaveBeenCalled();
  });

  it.each([400, 401, 404, 409])('does not log ordinary %s responses', (statusCode) => {
    const { error, warn } = run(new HttpException('ordinary', statusCode));
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });
});
