import 'reflect-metadata';
import { describe, expect, it } from '@jest/globals';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { FindMasterItemsDto } from './master.dto.js';

describe('master list inactive scope query', () => {
  it.each([
    ['false', false],
    ['true', true],
    [false, false],
    [true, true],
    [undefined, undefined],
  ])('preserves %s with the application implicit conversion enabled', async (input, expected) => {
    const query = plainToInstance(FindMasterItemsDto, { includeInactive: input }, {
      enableImplicitConversion: true,
    });
    expect(query.includeInactive).toBe(expected);
    expect(await validate(query)).toHaveLength(0);
  });

  it('rejects an invalid scope instead of broadening the query', async () => {
    const query = plainToInstance(FindMasterItemsDto, { includeInactive: 'invalid' }, {
      enableImplicitConversion: true,
    });
    expect(await validate(query)).toEqual(expect.arrayContaining([
      expect.objectContaining({ property: 'includeInactive' }),
    ]));
  });
});
