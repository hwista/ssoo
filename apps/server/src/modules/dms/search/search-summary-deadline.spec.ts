import { jest } from '@jest/globals';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { SearchResultItem } from '@ssoo/types/dms';
import type { SearchRuntimeService } from './search-runtime.service.js';

const ai = await import('ai');
const generateText = jest.fn<typeof ai.generateText>();
jest.unstable_mockModule('ai', () => ({ ...ai, generateText }));
jest.unstable_mockModule('./search.provider.js', () => ({ getChatModel: async () => ({}) }));
const { SearchService } = await import('./search.service.js');

describe('search AI enrichment deadline', () => {
  let root: string;
  let controller: AbortController;
  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'ssoo-search-summary-'));
    controller = new AbortController();
    jest.spyOn(AbortSignal, 'timeout').mockReturnValue(controller.signal);
    generateText.mockReset();
  });
  afterEach(() => { jest.restoreAllMocks(); fs.rmSync(root, { recursive: true }); });

  function fixture() {
    const results = Array.from({ length: 4 }, (_, index) => {
      const file = `${index}.md`;
      fs.writeFileSync(path.join(root, file), '# Existing document\nSearchable content');
      return { id: String(index), path: file, title: file, excerpt: 'Searchable content', score: 1, summary: 'Extracted summary', snippets: ['original snippet'], isReadable: true, canRequestRead: false } satisfies SearchResultItem;
    });
    const service = Object.create(SearchService.prototype) as InstanceType<typeof SearchService>;
    Object.assign(service, { runtime: { getDocDir: () => root, getSearchConfig: () => ({ summaryConcurrency: 1 }) } as SearchRuntimeService });
    return { results, summarize: () => service['attachAiSummaries']('Search', results) };
  }

  it('keeps finished AI summaries and extracted summaries when a shared deadline cancels remaining work', async () => {
    const { results, summarize } = fixture();
    let started!: () => void;
    const waiting = new Promise<void>(resolve => { started = resolve; });
    generateText.mockResolvedValueOnce({ text: 'Completed summary' } as Awaited<ReturnType<typeof ai.generateText>>);
    generateText.mockImplementationOnce(options => new Promise((_, reject) => {
      options.abortSignal!.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
      started();
    }));
    const pending = summarize();
    await waiting;
    controller.abort();
    const enriched = await pending;
    expect(enriched[0]).toMatchObject({ summary: 'Completed summary', summarySource: 'ai' });
    expect(enriched.slice(1)).toEqual(results.slice(1));
    expect(generateText).toHaveBeenCalledTimes(2);
    expect(generateText.mock.calls[1][0]).toMatchObject({ abortSignal: controller.signal, maxRetries: 0 });
    expect(AbortSignal.timeout).toHaveBeenCalledWith(5000);
  });

  it('returns every result and original summary if the first summary stalls', async () => {
    const { results, summarize } = fixture();
    let started!: () => void;
    const waiting = new Promise<void>(resolve => { started = resolve; });
    generateText.mockImplementationOnce(options => new Promise((_, reject) => {
      options.abortSignal!.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
      started();
    }));
    const pending = summarize(); await waiting; controller.abort();
    expect(await pending).toEqual(results);
    expect(generateText).toHaveBeenCalledTimes(1);
  });
});
