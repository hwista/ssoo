import path from 'node:path';
import { jest } from '@jest/globals';
import { extractGrants, toDocumentPermissionGrant } from '../../src/modules/dms/access/access-request.util.js';
import { DocumentAclService } from '../../src/modules/dms/access/document-acl.service.js';
import { DocumentControlPlaneService, type ControlPlaneDocument } from '../../src/modules/dms/access/document-control-plane.service.js';
import { contentService } from '../../src/modules/dms/runtime/content.service.js';
import { configService } from '../../src/modules/dms/runtime/dms-config.service.js';

const grantedAt = new Date('2026-11-13T00:00:00Z');
const grantRow = {
  documentGrantId: 94n, principalType: 'user', principalRef: '8', roleCode: 'read',
  expiresAt: null, grantedAt, grantSourceCode: 'direct',
};

function controlPlaneDocument(): ControlPlaneDocument {
  return {
    documentId: 472n, relativePath: 'source-check.md', documentStatusCode: 'active', isActive: true,
    visibilityScope: 'self', targetOrgId: null, ownerUserId: 7n, revisionSeq: 1, contentHash: 'hash',
    createdAt: grantedAt, updatedAt: grantedAt, metadataJson: {},
    ownerUser: { id: 7n, userName: 'Owner', displayName: 'Owner', authAccount: { loginId: 'owner' } },
    grants: [grantRow], sourceFiles: [], pathHistoryEntries: [], comments: [],
  };
}

describe('DMS document grant source serialization', () => {
  afterEach(() => jest.restoreAllMocks());

  it.each(['request', 'direct', 'share', 'migration', 'owner-default'] as const)(
    'preserves %s through DB response and metadata round-trip', (source) => {
      const grant = toDocumentPermissionGrant({ ...grantRow, grantSourceCode: source });
      expect(grant).toMatchObject({ grantId: '94', principalId: '8', role: 'read', source });
      expect(extractGrants({ grants: [grant] })).toEqual([expect.objectContaining({ source, principalId: '8', role: 'read' })]);
    },
  );

  it('keeps unknown source values absent without discarding a valid permission', () => {
    const grant = toDocumentPermissionGrant({ ...grantRow, grantSourceCode: 'unsupported' });
    expect(grant).toMatchObject({ source: undefined, principalId: '8', role: 'read' });
    expect(extractGrants({ grants: [{ ...grant, source: 'unsupported' }] })[0].source).toBeUndefined();
  });

  it('preserves direct source through DB projection, content normalization and metadata-only projection', () => {
    const service = new DocumentControlPlaneService({} as ConstructorParameters<typeof DocumentControlPlaneService>[0]);
    const record = controlPlaneDocument();
    const projected = service.projectMetadata(record);
    expect(projected.grants[0]).toMatchObject({ source: 'direct', principalId: '8', role: 'read' });
    const normalized = contentService.buildDefaultDocumentMetadata('# Source check', '/tmp/source-check.md', { ...projected });
    const roundTrip = service.projectMetadata({ ...record, grants: [], metadataJson: JSON.parse(JSON.stringify(normalized)) as ControlPlaneDocument['metadataJson'] });
    expect(roundTrip.grants[0]).toMatchObject({ source: 'direct', principalId: '8', role: 'read' });
  });

  it('keeps direct grant access limited to its recipient and expiry without changing ownership', () => {
    const root = '/tmp/grant-source-access';
    jest.spyOn(configService, 'getDocDir').mockReturnValue(root);
    const projection = new DocumentControlPlaneService({} as ConstructorParameters<typeof DocumentControlPlaneService>[0]);
    const metadata = projection.projectMetadata(controlPlaneDocument());
    const acl = new DocumentAclService({
      getCachedMetadataByRelativePath: () => metadata,
    } as unknown as ConstructorParameters<typeof DocumentAclService>[0]);
    const recipient = { userId: '8', loginId: 'recipient' };
    const absolutePath = path.join(root, 'source-check.md');
    expect(acl.describeSearchResultAccess(recipient, absolutePath).isReadable).toBe(true);
    expect(acl.isOwnerAbsolutePath(recipient, absolutePath)).toBe(false);
    expect(acl.describeSearchResultAccess({ userId: '9', loginId: 'other' }, absolutePath).isReadable).toBe(false);
    metadata.grants[0].expiresAt = '2000-01-01T00:00:00Z';
    expect(acl.describeSearchResultAccess(recipient, absolutePath).isReadable).toBe(false);
  });
});
