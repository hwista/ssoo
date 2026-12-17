import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { jest } from '@jest/globals';
import type { DatabaseService } from '../../../database/database.service.js';
import { LaborUnitPriceService } from './labor-unit-price.service.js';

const row = {
  id: 9007199254740993n,
  year: 2027,
  laborGradeCode: '고급',
  standardCostAmount: 9_500_000n,
  siPriceAmount: 12_000_000n,
  memo: null,
  updatedAt: new Date('2026-11-30T00:00:00.000Z'),
};
const input = { year: 2027, laborGradeCode: ' 고급 ', standardCostAmount: 9_500_000, siPriceAmount: 12_000_000, memo: '  ' };

function createService() {
  const model = {
    findMany: jest.fn<(args: unknown) => Promise<typeof row[]>>().mockResolvedValue([row]),
    create: jest.fn<(args: unknown) => Promise<typeof row>>().mockResolvedValue(row),
    update: jest.fn<(args: unknown) => Promise<typeof row>>().mockResolvedValue(row),
    delete: jest.fn<(args: unknown) => Promise<typeof row>>().mockResolvedValue(row),
  };
  const code = { findFirst: jest.fn<(args: unknown) => Promise<{ id: bigint } | null>>().mockResolvedValue({ id: 1n }) };
  const db = { client: { bmsLaborUnitPrice: model, cmCode: code } } as unknown as DatabaseService;
  return { service: new LaborUnitPriceService(db), model, code };
}

describe('LaborUnitPriceService', () => {
  it('lists one year and serializes BigInt IDs and amounts', async () => {
    const { service, model } = createService();
    await expect(service.list('2027')).resolves.toEqual([{
      id: '9007199254740993', year: 2027, laborGradeCode: '고급', standardCostAmount: 9_500_000, siPriceAmount: 12_000_000,
      memo: null, updatedAt: '2026-11-30T00:00:00.000Z',
    }]);
    expect(model.findMany).toHaveBeenCalledWith({ where: { year: 2027 }, orderBy: [{ year: 'desc' }, { id: 'asc' }] });
  });

  it.each(['27', '1999', '2101', 'abcd'])('rejects invalid year filter %s', async (year) => {
    const { service, model } = createService();
    await expect(service.list(year)).rejects.toThrow(BadRequestException);
    expect(model.findMany).not.toHaveBeenCalled();
  });

  it('creates a price for an active labor grade with trimmed grade and empty memo as null', async () => {
    const { service, model, code } = createService();
    await service.create(input, 42n);
    expect(code.findFirst).toHaveBeenCalledWith({
      where: { codeGroup: 'labor_grade', codeValue: '고급', isActive: true }, select: { id: true },
    });
    expect(model.create).toHaveBeenCalledWith({
      data: { year: 2027, laborGradeCode: '고급', standardCostAmount: 9_500_000n, siPriceAmount: 12_000_000n, memo: null, createdBy: 42n, updatedBy: 42n },
    });
  });

  it('rejects unknown or inactive labor grades before writing', async () => {
    const { service, model, code } = createService();
    code.findFirst.mockResolvedValueOnce(null);
    await expect(service.create(input, 42n)).rejects.toThrow(BadRequestException);
    expect(model.create).not.toHaveBeenCalled();
  });

  it.each([-1, 1.5, 100_000_000_001, Number.NaN])('rejects invalid amount %s before writing', async (amount) => {
    const { service, model } = createService();
    await expect(service.create({ ...input, siPriceAmount: amount }, 42n)).rejects.toThrow(BadRequestException);
    await expect(service.update('1', { standardCostAmount: amount, siPriceAmount: 0 }, 42n)).rejects.toThrow(BadRequestException);
    expect(model.create).not.toHaveBeenCalled();
    expect(model.update).not.toHaveBeenCalled();
  });

  it('reports a duplicate year and grade as a conflict and preserves other errors', async () => {
    const { service, model } = createService();
    model.create.mockRejectedValueOnce({ code: 'P2002' });
    await expect(service.create(input, 42n)).rejects.toThrow(new ConflictException('2027년 고급 단가가 이미 등록되어 있습니다. 기존 단가를 수정하세요.'));
    const failure = new Error('database unavailable');
    model.create.mockRejectedValueOnce(failure);
    await expect(service.create(input, 42n)).rejects.toBe(failure);
  });

  it('updates only amounts and memo, and maps a missing row to not found', async () => {
    const { service, model } = createService();
    await service.update('9007199254740993', { standardCostAmount: 1, siPriceAmount: 2, memo: ' 조정 ' }, 42n);
    expect(model.update).toHaveBeenCalledWith({
      where: { id: 9007199254740993n }, data: { standardCostAmount: 1n, siPriceAmount: 2n, memo: '조정', updatedBy: 42n },
    });
    model.update.mockRejectedValueOnce({ code: 'P2025' });
    await expect(service.update('1', { standardCostAmount: 1, siPriceAmount: 2 }, 42n)).rejects.toThrow(NotFoundException);
  });

  it.each(['0', '-1', '1.5', 'invalid', '9223372036854775808'])('rejects invalid ID %s before mutation', async (id) => {
    const { service, model } = createService();
    await expect(service.update(id, { standardCostAmount: 1, siPriceAmount: 2 }, 42n)).rejects.toThrow(BadRequestException);
    await expect(service.remove(id)).rejects.toThrow(BadRequestException);
    expect(model.update).not.toHaveBeenCalled();
    expect(model.delete).not.toHaveBeenCalled();
  });

  it('deletes by exact ID and maps a missing row to not found', async () => {
    const { service, model } = createService();
    await expect(service.remove('9007199254740993')).resolves.toEqual({ id: '9007199254740993' });
    expect(model.delete).toHaveBeenCalledWith({ where: { id: 9007199254740993n } });
    model.delete.mockRejectedValueOnce({ code: 'P2025' });
    await expect(service.remove('1')).rejects.toThrow(NotFoundException);
  });
});
