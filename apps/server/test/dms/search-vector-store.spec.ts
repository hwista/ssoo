import { jest } from '@jest/globals';
import { SearchService } from '../../src/modules/dms/search/search.service.js';

function createService(queryRaw: jest.Mock) {
  const executeRawUnsafe = jest.fn();
  const db = { client: { $queryRaw: queryRaw, $executeRawUnsafe: executeRawUnsafe } };
  const service = new SearchService(
    db as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
  );
  return { service, executeRawUnsafe };
}

describe('SearchService vector store readiness (#10)', () => {
  it('enables semantic search when the migration-managed table exists, without running DDL', async () => {
    const queryRaw = jest.fn<() => Promise<Array<{ ready: boolean }>>>().mockResolvedValue([{ ready: true }]);
    const { service, executeRawUnsafe } = createService(queryRaw);

    await service.onModuleInit();

    expect(service.getCommonSearchCapabilities().semantic).toBe(true);
    expect(executeRawUnsafe).not.toHaveBeenCalled();
    expect(String((queryRaw.mock.calls[0] as unknown[])[0])).toContain("to_regclass('public.dms_document_embeddings')");
  });

  it('falls back to keyword search when the table is missing and never creates it', async () => {
    const queryRaw = jest.fn<() => Promise<Array<{ ready: boolean }>>>().mockResolvedValue([{ ready: false }]);
    const { service, executeRawUnsafe } = createService(queryRaw);

    await service.onModuleInit();

    expect(service.getCommonSearchCapabilities().semantic).toBe(false);
    expect(executeRawUnsafe).not.toHaveBeenCalled();
  });
});
