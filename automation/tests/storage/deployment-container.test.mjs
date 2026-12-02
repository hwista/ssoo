import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deploymentContainer } from '../../../scripts/storage/deployment-container.mjs';

const container = (name, project = 'ssoo', oneoff = 'False') => ({
  Name: `/${name}`, Config: { Labels: {
    'com.docker.compose.project': project,
    'com.docker.compose.service': 'admin',
    'com.docker.compose.oneoff': oneoff,
  } },
});
test('QA replicas cannot replace the declared production container in either order', () => {
  const live = container('ssoo-admin');
  const qa = container('ssoo-admin-ux-qa');
  for (const items of [[qa, live], [live, qa]]) {
    assert.equal(deploymentContainer(items, 'ssoo', 'admin', 'ssoo-admin'), live);
  }
  assert.equal(deploymentContainer([qa], 'ssoo', 'admin', 'ssoo-admin'), undefined);
});
test('project and one-off boundaries remain enforced', () => {
  assert.equal(deploymentContainer([
    container('ssoo-admin', 'other'), container('ssoo-admin', 'ssoo', 'True'),
  ], 'ssoo', 'admin', 'ssoo-admin'), undefined);
});
test('unnamed deployments fail closed on ambiguous replicas', () => {
  const live = container('ssoo-admin');
  assert.equal(deploymentContainer([live], 'ssoo', 'admin'), live);
  assert.throws(() => deploymentContainer([live, container('qa')], 'ssoo', 'admin'), /Ambiguous/);
});
