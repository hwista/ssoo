import { describe, expect, it, jest } from '@jest/globals';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { OrganizationOperationsService } from './organization-operations.service.js';
import { CreateOrganizationDto, FindParentOrganizationsDto, UpdateOrganizationDto } from './dto/organization-operations.dto.js';
import { resolveOrganizationScope } from './organization-hierarchy.js';

function fixture() {
  const rows = new Map([
    [1n, { orgId: 1n, parentOrgId: null as bigint | null, scope: 'internal', isActive: true, orgClass: 'permanent' }],
    [2n, { orgId: 2n, parentOrgId: null as bigint | null, scope: 'external', isActive: true, orgClass: 'permanent' }],
    [3n, { orgId: 3n, parentOrgId: 1n as bigint | null, scope: 'internal', isActive: true, orgClass: 'permanent' }],
    [4n, { orgId: 4n, parentOrgId: 3n as bigint | null, scope: 'internal', isActive: false, orgClass: 'permanent' }],
  ]);
  const snapshot = (row: object) => ({ ...row, children: [], userRelations: [], parent: null });
  const organization = {
    findUnique: jest.fn(async ({ where }: { where: { orgId: bigint } }) => rows.has(where.orgId) ? snapshot(rows.get(where.orgId)!) : null),
    findMany: jest.fn(async ({ where }: { where: { parentOrgId: { in: bigint[] } } }) => [...rows.values()].filter(row => row.parentOrgId !== null && where.parentOrgId.in.includes(row.parentOrgId))),
    create: jest.fn(async ({ data }: { data: object }) => {
      rows.set(5n, { ...rows.get(1n)!, orgId: 5n, ...data });
      return snapshot(rows.get(5n)!);
    }),
    update: jest.fn(async ({ where, data }: { where: { orgId: bigint }; data: object }) => {
      Object.assign(rows.get(where.orgId)!, data); return rows.get(where.orgId)!;
    }),
    updateMany: jest.fn(async ({ where, data }: { where: { orgId: { in: bigint[] }; scope: { not: string } }; data: object }) => {
      const targets = [...rows.values()].filter(row => where.orgId.in.includes(row.orgId) && row.scope !== where.scope.not);
      targets.forEach(row => Object.assign(row, data)); return { count: targets.length };
    }),
  };
  const tx = { organization };
  const transaction = jest.fn(async (operation: (value: typeof tx) => Promise<unknown>) => operation(tx));
  const service = new OrganizationOperationsService({ client: { ...tx, $transaction: transaction } } as never);
  return { rows, organization, service, tx, transaction };
}

describe('organization shape and inherited scope', () => {
  it.each(['orgCode', 'levelType'])('rejects client-controlled %s on create and update', async key => {
    for (const dto of [
      Object.assign(new CreateOrganizationDto(), { orgName: '팀', orgType: 'team', [key]: 'manual' }),
      Object.assign(new UpdateOrganizationDto(), { orgName: '변경 팀', [key]: 'manual' }),
    ]) {
      expect((await validate(dto, { whitelist: true, forbidNonWhitelisted: true })).some(error => error.property === key)).toBe(true);
    }
  });
  it('leaves permanent code allocation to the database and never writes the redundant classification', async () => {
    const { service, organization } = fixture();
    await service.create({ orgName: '새 팀', orgType: 'team' }, 9n);
    const data = organization.create.mock.calls[0]![0].data;
    expect(data).not.toHaveProperty('orgCode');
    expect(data).not.toHaveProperty('levelType');
    await service.update(5n, { orgName: '이동 팀', orgType: 'business_unit', parentOrgId: '2' }, 9n);
    expect(organization.update.mock.calls[0]![0].data).not.toHaveProperty('orgCode');
  });
  it.each(['company', 'headquarters', 'business_unit', 'team'])('accepts the organization type %s', async orgType => {
    const dto = Object.assign(new CreateOrganizationDto(), { orgName: '조직', orgType });
    expect(await validate(dto)).toHaveLength(0);
  });
  it.each(['external', 'internal', 'division', 'department'])('rejects retired organization type %s', async orgType => {
    const dto = Object.assign(new CreateOrganizationDto(), { orgName: '조직', orgType });
    expect((await validate(dto)).some(error => error.property === 'orgType')).toBe(true);
  });
  it.each<[bigint, 'internal' | 'external']>([[1n, 'internal'], [2n, 'external']])('accepts the matching scope for parent %s', async (parent, scope) => {
    const { service, organization, transaction } = fixture();
    await service.create({ orgName: '새 팀', orgType: 'team', parentOrgId: String(parent), scope }, 9n);
    expect(organization.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ scope }) }));
    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: 'Serializable' });
  });
  it.each<[bigint, 'internal' | 'external']>([[1n, 'external'], [2n, 'internal']])('rejects an explicit scope mismatch for parent %s before creating', async (parent, scope) => {
    const { service, organization, rows } = fixture();
    const before = [...rows].map(([id, row]) => [id, { ...row }]);
    await expect(service.create({ orgName: '새 팀', orgType: 'team', parentOrgId: String(parent), scope }, 9n)).rejects.toThrow('같은 범위');
    expect(organization.create).not.toHaveBeenCalled();
    expect([...rows]).toEqual(before);
  });
  it.each<[bigint, string]>([[1n, 'internal'], [2n, 'external']])('preserves omitted-scope compatibility for parent %s', async (parent, expected) => {
    const { service, rows } = fixture();
    await service.create({ orgName: '연계 팀', orgType: 'team', parentOrgId: String(parent) }, 9n);
    expect(rows.get(5n)?.scope).toBe(expected);
  });
  it.each([{ scope: 'external' }, { parentOrgId: '2', scope: 'internal' }])('rejects update mismatch before changing the row or descendants: %j', async dto => {
    const { service, organization, rows } = fixture();
    const before = [...rows].map(([id, row]) => [id, { ...row }]);
    await expect(service.update(3n, dto, 9n)).rejects.toThrow('같은 범위');
    expect(organization.update).not.toHaveBeenCalled();
    expect(organization.updateMany).not.toHaveBeenCalled();
    expect([...rows]).toEqual(before);
  });
  it('validates against the current parent scope, not a previously selected value', async () => {
    const { service, rows, organization } = fixture();
    rows.get(2n)!.scope = 'internal';
    await expect(service.create({ orgName: '새 팀', orgType: 'team', parentOrgId: '2', scope: 'external' }, 9n)).rejects.toThrow('같은 범위');
    expect(organization.create).not.toHaveBeenCalled();
  });
  it('moves a subtree and includes inactive descendants without touching siblings', async () => {
    const { service, rows } = fixture();
    await service.update(3n, { parentOrgId: '2', scope: 'external' }, 9n);
    expect(rows.get(3n)?.scope).toBe('external');
    expect(rows.get(4n)?.scope).toBe('external');
    expect(rows.get(4n)?.isActive).toBe(false);
    expect(rows.get(1n)?.scope).toBe('internal');
  });
  it('propagates a root scope change through all descendant levels', async () => {
    const { service, rows } = fixture();
    await service.update(1n, { scope: 'external' }, 9n);
    expect([1n, 3n, 4n].map(id => rows.get(id)?.scope)).toEqual(['external', 'external', 'external']);
  });
  it('preserves scope on detaching and allows a later root scope change', async () => {
    const { service, rows } = fixture();
    await service.update(3n, { parentOrgId: null }, 9n);
    expect(rows.get(3n)).toMatchObject({ parentOrgId: null, scope: 'internal' });
    await service.update(3n, { scope: 'external' }, 9n);
    expect(rows.get(4n)?.scope).toBe('external');
  });
  it('allows changing scope when clearing the parent in the same request', async () => {
    const { service, rows } = fixture();
    await service.update(3n, { parentOrgId: null, scope: 'external' }, 9n);
    expect(rows.get(3n)).toMatchObject({ parentOrgId: null, scope: 'external' });
    expect(rows.get(4n)?.scope).toBe('external');
  });
  it('preserves omitted-scope subtree moves for existing callers', async () => {
    const { service, rows } = fixture();
    await service.update(3n, { parentOrgId: '2' }, 9n);
    expect(rows.get(3n)?.scope).toBe('external');
    expect(rows.get(4n)?.scope).toBe('external');
  });
  it('keeps the shared onboarding resolver inheritance contract', async () => {
    const { tx } = fixture();
    expect(await resolveOrganizationScope(tx as never, 2n, 'internal')).toBe('external');
  });
  it('rejects cycles before changing a row', async () => {
    const { service, organization } = fixture();
    await expect(service.update(1n, { parentOrgId: '3' }, 9n)).rejects.toThrow('순환');
    expect(organization.update).not.toHaveBeenCalled();
  });
  it('rejects an inactive or missing parent', async () => {
    const { tx } = fixture();
    await expect(resolveOrganizationScope(tx as never, 4n)).rejects.toThrow('활성');
    await expect(resolveOrganizationScope(tx as never, 99n)).rejects.toThrow('활성');
  });
  it('accepts a root scope without a parent', async () => {
    const { tx } = fixture();
    expect(await resolveOrganizationScope(tx as never, null, 'external')).toBe('external');
  });
});


describe('parent organization search boundaries', () => {
  it.each([undefined, null, '', 'all', 'INTERNAL', ['internal'], 1])('requires an exact scope and does not query for %j', async scope => {
    const dto = plainToInstance(FindParentOrganizationsDto, { scope });
    expect((await validate(dto)).some(error => error.property === 'scope')).toBe(true);
    const raw = jest.fn();
    const service = new OrganizationOperationsService({ client: { $queryRawUnsafe: raw } } as never);
    await expect(service.parentCandidates(dto)).rejects.toThrow('범위');
    expect(raw).not.toHaveBeenCalled();
  });
  it.each([0, -1, 1.5, 1000001, 'bad'])('rejects invalid page %s', async page => {
    expect((await validate(plainToInstance(FindParentOrganizationsDto, { page }))).some(error => error.property === 'page')).toBe(true);
  });
  it('transforms page and validates search length and excluded identity', async () => {
    const valid = plainToInstance(FindParentOrganizationsDto, { scope: 'internal', page: '2', excludeId: '42', query: '팀' });
    expect(valid.page).toBe(2);
    expect(await validate(valid)).toHaveLength(0);
    for (const data of [{ query: '가'.repeat(201) }, { excludeId: '0' }, { excludeId: '1; DROP' }]) {
      expect((await validate(plainToInstance(FindParentOrganizationsDto, { scope: 'internal', ...data }))).length).toBeGreaterThan(0);
    }
  });
  it.each(['internal', 'external'] as const)('parameterizes %s scope before counting and paging along with literal search/exclusion', async scope => {
    const raw = jest.fn(async (..._args: unknown[]) => [{ total: 21, items: [] }]);
    const service = new OrganizationOperationsService({ client: { $queryRawUnsafe: raw } } as never);
    const result = await service.parentCandidates({ scope, query: "  50%_팀'  ", excludeId: '42', page: 2 });
    expect(raw.mock.calls[0]!.slice(1)).toEqual([42n, "%50\\%\\_팀'%", 20, 20, scope]);
    expect(raw.mock.calls[0]![0]).not.toContain("50%");
    expect(raw.mock.calls[0]![0]).toMatch(/candidates AS \([\s\S]*AND o.scope = \$5[\s\S]*\), selected_page AS/);
    expect(result).toEqual({ total: 21, items: [], page: 2, pageSize: 20 });
  });
  it('rejects a bigint overflow before querying', async () => {
    const raw = jest.fn();
    const service = new OrganizationOperationsService({ client: { $queryRawUnsafe: raw } } as never);
    await expect(service.parentCandidates({ scope: 'internal', excludeId: '9999999999999999999', page: 1 })).rejects.toThrow();
    expect(raw).not.toHaveBeenCalled();
  });
});
