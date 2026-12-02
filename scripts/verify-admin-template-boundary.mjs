import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { inspectWorkspaceTemplate } from './workspace-template-contract.mjs';

export function inspectAdminTemplate(text, file = 'fixture.tsx') {
  return inspectWorkspaceTemplate(text, file, {
    settingsFieldFiles: ['AuthPolicyPage.tsx', 'MailSettingsPanel.tsx', 'EmbeddingSettingsPanel.tsx', 'ApprovalAuthoritiesTab.tsx'],
  });
}

export function inspectSharedFramePolicy({ template, workspace, settings, dataWorkspace, sharedSurface }) {
  const failures = [];
  if (!/platformContentWidthPx:\s*1325\b/.test(template)) failures.push('Shared platform frame must retain its 1325px baseline.');
  if (!template.includes("pageTone === 'settings' || pageTone === 'profile'") || !template.includes('isMainConstrained && !isFormFrame')) failures.push('Settings/profile must not inherit document-only inner width.');
  if (!template.includes("frameWidth === 'platform' || constrainWholeFrame ? SSOO_CONTENT_PAGE_METRICS.platformContentWidthPx") || !workspace.includes('SSOO_CONTENT_PAGE_METRICS.platformContentWidthPx')) failures.push('Workspace and form frames must resolve the same shared width metric.');
  if (dataWorkspace && /(?:fitContent|scrollBody)=\{compact\}/.test(dataWorkspace)) failures.push('Header compactness must not select body height or its scroll owner.');
  if (!settings.includes('flex-col gap-3') || !settings.includes('[&>*]:shrink-0')) failures.push('Settings must pass remaining height to their primary panel.');
  if (!sharedSurface?.includes('flex-col gap-3') || !sharedSurface.includes('[&>*]:shrink-0')) failures.push('Shared user surfaces must pass remaining height to their primary panel.');
  const surface = settings.slice(settings.indexOf('export function SsooSettingsSurface'), settings.indexOf('export interface SsooSettingsMainPanelProps'));
  const main = settings.slice(settings.indexOf('export function SsooSettingsMainPanel'), settings.indexOf('export interface SsooSettingsBannerProps'));
  if (/\b(?:border|rounded-|p[xy]?-\d)/.test(surface + main)) failures.push('Settings scroll containers must not add a second panel border/padding.');
  return failures;
}

export function verifyAdminTemplates(root = fileURLToPath(new URL('../', import.meta.url))) {
  const failures = [];
  let files = 0;
  const scan = directory => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) scan(file);
      else if (file.endsWith('.tsx')) { files++; failures.push(...inspectAdminTemplate(fs.readFileSync(file, 'utf8'), path.relative(root, file))); }
    }
  };
  scan(path.join(root, 'apps/web/admin/src'));
  failures.push(...inspectSharedFramePolicy({
    template: fs.readFileSync(path.join(root, 'packages/web-shell/src/content-page-template.tsx'), 'utf8'),
    workspace: fs.readFileSync(path.join(root, 'packages/web-shell/src/workspace-page.tsx'), 'utf8'),
    settings: fs.readFileSync(path.join(root, 'packages/web-shell/src/settings-surface.tsx'), 'utf8'),
    dataWorkspace: fs.readFileSync(path.join(root, 'packages/web-shell/src/data-workspace-page.tsx'), 'utf8'),
    sharedSurface: fs.readFileSync(path.join(root, 'packages/web-shell/src/shared-surface-content-page.tsx'), 'utf8'),
  }));
  return { files, failures };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const { files, failures } = verifyAdminTemplates();
  if (failures.length) { console.error(failures.join('\n')); process.exitCode = 1; }
  else console.log(`[admin-template] ${files} files: frame and presentation ownership passed`);
}
