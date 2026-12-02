import { accessibleNavigationTree, resolveNavigationAccess } from './navigation-policy.js';
import { collectMenuDescendants, validateNavigationPath } from './navigation-admin.service.js';
import type { ApplicationMenuItem } from '@ssoo/types/common';

const menu = (id: string, parent: string | null, access: 'read' | 'none' = 'read'): ApplicationMenuItem => ({
  menuId: id, parentMenuId: parent, application: 'pms', menuCode: id, menuName: id,
  menuNameEn: null, menuType: 'menu', menuPath: `/${id}`, icon: null, sortOrder: 0, menuLevel: 1,
  isVisible: true, isEnabled: true, isAdminMenu: false, description: null, accessType: access, children: [],
});
describe('platform navigation contract', () => {
  it('retains denied ancestors as containers without exposing their links', () => {
    const [root] = accessibleNavigationTree([menu('root', null, 'none'), menu('leaf', 'root')]);
    expect(root.menuPath).toBeNull(); expect(root.children[0].menuPath).toBe('/leaf');
  });
  it('rejects cyclic, missing and cross-app ancestry without recursion failure', () => {
    expect(accessibleNavigationTree([menu('a','b'), menu('b','a')])).toEqual([]);
    expect(accessibleNavigationTree([menu('a','missing')])).toEqual([]);
    expect(accessibleNavigationTree([{ ...menu('a',null,'none'), application:'bms' }, menu('b','a')])).toEqual([]);
  });
  it('does not reveal disabled or hidden branches', () => {
    expect(accessibleNavigationTree([{ ...menu('a',null), isVisible:false }, menu('b','a')])).toEqual([]);
    expect(accessibleNavigationTree([{ ...menu('a',null), isEnabled:false }])).toEqual([]);
  });
  it.each(['admin','pms','bms'])('uses the same explicit capability rule for %s', app => {
    const options = { defaultAccess:'read', requiredPermission:`${app}.access.manage`, permissions:new Set([`${app}.access.manage`]), systemOverride:false };
    expect(resolveNavigationAccess(options)).toBe('full');
    expect(resolveNavigationAccess({ ...options, permissions:new Set(['different.access.manage']) })).toBe('none');
  });
  it('preserves inactive override baseline and explicit per-user denial', () => {
    const options = { defaultAccess:'none', requiredPermission:null, permissions:new Set<string>(), systemOverride:false, role:{ accessType:'none', baselineAccessType:'read', isActive:false } };
    expect(resolveNavigationAccess(options)).toBe('read');
    expect(resolveNavigationAccess({ ...options, role:{ ...options.role, isActive:true } })).toBe('none');
    expect(resolveNavigationAccess({ ...options, exception:{ accessType:'full', overrideType:'revoke' } })).toBe('none');
  });
  it('preserves visible non-navigable placeholders but never exposes disabled destinations', () => {
    expect(accessibleNavigationTree([{ ...menu('a', null), isEnabled: false, menuPath: null }])).toHaveLength(1);
  });
  it.each(['javascript:alert(1)', '//host/path', 'data:text/html,hello', 'https://user:pass@host/path'])('rejects unsafe external destinations %s', path => {
    expect(() => validateNavigationPath(path, 'external')).toThrow();
  });
  it('preserves internal opening modes and valid external links', () => {
    expect(() => validateNavigationPath('/projects?view=list', 'tab')).not.toThrow();
    expect(() => validateNavigationPath('/projects', 'modal')).not.toThrow();
    expect(() => validateNavigationPath('https://example.com/path', 'external')).not.toThrow();
    expect(() => validateNavigationPath('https://example.com/path', 'tab')).toThrow();
  });
  it('applies assigned menu roles without losing explicit user restrictions', () => {
    const options = {defaultAccess:'none',requiredPermission:null,permissions:new Set<string>(),systemOverride:false,additionalRoles:[{accessType:'full',isActive:true}]};
    expect(resolveNavigationAccess(options)).toBe('full');
    expect(resolveNavigationAccess({...options,additionalRoles:[...options.additionalRoles,{accessType:'none',isActive:true}]})).toBe('none');
    expect(resolveNavigationAccess({...options,exception:{accessType:'full',overrideType:'revoke'}})).toBe('none');
  });
  it('collects the complete affected subtree and rejects corrupt cycles', () => {
    const rows = [{id:1n,parentMenuId:null},{id:2n,parentMenuId:1n},{id:3n,parentMenuId:2n},{id:4n,parentMenuId:null}];
    expect(collectMenuDescendants(rows,1n).map(row => row.id)).toEqual([2n,3n]);
    expect(() => collectMenuDescendants([{id:1n,parentMenuId:2n},{id:2n,parentMenuId:1n}],1n)).toThrow('순환');
  });
});
