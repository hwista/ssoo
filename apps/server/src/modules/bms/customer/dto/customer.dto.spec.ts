import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { BmsCustomerListQueryDto, BmsCustomerUpsertDto } from './customer.dto.js';

describe('BMS current-customer query scope', () => {
  it.each(['current', 'all', 'inactive'])('accepts the explicit %s list scope', async (type) => {
    const query = plainToInstance(BmsCustomerListQueryDto, { type });
    await expect(validate(query, { whitelist: true, forbidNonWhitelisted: true })).resolves.toEqual([]);
  });

  it('does not turn a query scope into a customer business type', async () => {
    const input = plainToInstance(BmsCustomerUpsertDto, { type: 'current' });
    const errors = await validate(input);
    expect(errors.some(error => error.property === 'type' && Boolean(error.constraints?.isIn))).toBe(true);
  });
});
