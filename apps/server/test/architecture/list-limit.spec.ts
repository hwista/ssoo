import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { FindCustomersDto, PMS_LIST_MAX_LIMIT } from '../../src/modules/pms/customer/dto/customer.dto.js';
import { FindMasterItemsDto } from '../../src/modules/pms/master/dto/master.dto.js';

// N9: PMS 목록 조회의 page·limit는 양의 정수이고 limit는 상한을 넘지 않는다.
describe.each([['FindCustomersDto', FindCustomersDto], ['FindMasterItemsDto', FindMasterItemsDto]])('N9 %s list limit', (_name, Dto) => {
  const errors = (query: Record<string, string>) => validateSync(plainToInstance(Dto, query) as object).map(error => error.property);

  it('accepts the sizes the screens request', () => {
    expect(errors({ page: '1', limit: '20' })).toEqual([]);
    expect(errors({ limit: String(PMS_LIST_MAX_LIMIT) })).toEqual([]);
    expect(errors({})).toEqual([]);
  });

  it('rejects limits above the cap and non-integer or non-positive values', () => {
    expect(errors({ limit: String(PMS_LIST_MAX_LIMIT + 1) })).toEqual(['limit']);
    expect(errors({ limit: '1.5' })).toEqual(['limit']);
    expect(errors({ limit: '0' })).toEqual(['limit']);
    expect(errors({ page: '-1' })).toEqual(['page']);
  });
});
