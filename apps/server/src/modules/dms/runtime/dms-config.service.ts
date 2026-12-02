/**
 * Config Service - DMS 설정 관리
 *
 * 역할:
 * - dm_config_m DB 테이블 읽기/쓰기 (primary)
 * - 하드코딩 defaults 폴백 (DB 미연결 시)
 * - markdown working tree / binary storage / ingest / template runtime 경로 제공
 */

import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  DEFAULT_DMS_BMS_CONTRACT_APPROVAL_ROUTE_POLICY,
  DEFAULT_DMS_BMS_CONTRACT_EXPORT_POLICY,
} from '@ssoo/types';
import type {
  DmsBmsContractApprovalRoutePolicy,
  DmsBmsContractExportPolicy,
} from '@ssoo/types/dms';
import { createDmsLogger } from './dms-logger.js';
import { gitRemoteIdentitiesMatch } from './git-remote-identity.util.js';
import type { DmsConfigDbClient } from './settings.types.js';
import { redactUrlCredentials } from '../../../common/security/secret-redaction.js';
const logger = createDmsLogger('DmsConfigService');

// ============================================================================
// Types
// ============================================================================

export interface GitConfig {
  /** markdown Git working tree 경로 (= 실제 서비스 markdown runtime root) */
  repositoryPath: string;
  /** empty working tree bootstrap 용 canonical remote URL */
  bootstrapRemoteUrl?: string;
  /** bootstrap clone/init 후 우선 사용할 branch */
  bootstrapBranch?: string;
  /**
   * @deprecated 개인화 설정으로 이전된 레거시 작성자 정보
   * DB 기존 데이터 하위 호환을 위해 optional 로만 유지합니다.
   */
  author?: {
    name: string;
    email: string;
  };
  /** 경로에 .git이 없을 때 자동 git init */
  autoInit: boolean;
}

export type DmsInstanceEnv = 'prod' | 'dev' | 'local-test';

export interface GitBootstrapBindingInfo {
  instanceEnv: DmsInstanceEnv;
  bootstrapRemoteUrl?: string;
  bootstrapBranch?: string;
}

export type StorageProvider = 'local' | 'nas';

export function normalizeStorageProvider(value: unknown): StorageProvider | undefined {
  return value === 'local' || value === 'nas' ? value : undefined;
}

export interface StorageProviderConfig {
  enabled: boolean;
  basePath: string;
  webBaseUrl?: string;
}

export interface StorageConfig {
  defaultProvider: StorageProvider;
  local: StorageProviderConfig;
  nas: StorageProviderConfig;
}

export interface IngestConfig {
  queuePath: string;
  autoPublish: boolean;
  maxConcurrentJobs: number;
  retentionDays: number;
}

/**
 * 템플릿 설정.
 * rootPath 는 더 이상 독립 경로가 아니며, markdownRoot/_templates 로 자동 파생됩니다.
 * 기존 config 파일 하위 호환을 위해 interface 는 유지하되 런타임에서 무시합니다.
 */
export interface TemplateConfig {
  /** @deprecated ignored — templates live at markdownRoot/_templates */
  rootPath?: string;
}

export interface ExtractionConfig {
  /** 텍스트 추출 상한 (자) */
  maxTextLength: number;
  /** 문서당 최대 추출 이미지 수 */
  maxImages: number;
  /** 추출 이미지 최대 크기 (MB) */
  maxImageSizeMb: number;
  /** PDF 페이지 렌더링 수 */
  pdfMaxRenderPages: number;
  /** PDF 렌더링 스케일 (1.0 = 원본, 2.0 = 2배) */
  pdfRenderScale: number;
}

export interface UploadConfig {
  attachmentMaxSizeMb: number;
  imageMaxSizeMb: number;
}

export interface SearchConfig {
  maxResults: number;
  semanticThreshold: number;
  chunkSize: number;
  chunkOverlap: number;
  summaryConcurrency: number;
}

export interface DocAssistConfig {
  maxCurrentContentChars: number;
  maxTemplateChars: number;
  maxSummaryFileCount: number;
  maxSummaryFileChars: number;
  maxImagesPerRequest: number;
}

export type M365AuthMode = 'anonymous-first' | 'organization-sso';
export type M365IdentityMapping = 'mail' | 'userPrincipalName' | 'displayName';

export interface M365TeamsConfig {
  enabled: boolean;
  ingestEnabled: boolean;
  defaultTeam: string;
  defaultChannel: string;
  defaultDropPath: string;
}

export interface M365AuthConfig {
  mode: M365AuthMode;
  allowedTenantIds: string[];
  allowedDomains: string[];
  identityMapping: M365IdentityMapping;
}

export interface M365Config {
  teams: M365TeamsConfig;
  auth: M365AuthConfig;
}

export interface DmsConfig {
  git: GitConfig;
  storage: StorageConfig;
  ingest: IngestConfig;
  templates: TemplateConfig;
  extraction: ExtractionConfig;
  uploads: UploadConfig;
  search: SearchConfig;
  docAssist: DocAssistConfig;
  bmsContractApprovalRoute: DmsBmsContractApprovalRoutePolicy;
  bmsContractExportPolicy: DmsBmsContractExportPolicy;
  m365: M365Config;
}

export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

export type RuntimePathSource = 'config' | 'env';

export interface RuntimePathBindingInfo {
  appRoot: string;
  configuredPath: string;
  effectiveInput: string;
  resolvedPath: string;
  relativeToAppRoot: boolean;
  source: RuntimePathSource;
  envVar?: string;
}

export interface StorageRuntimeContractInfo {
  provider: StorageProvider;
  resolvedPath: string;
  source: RuntimePathSource;
}

export interface SettingsPersistenceStatus {
  initialized: boolean;
  ready: boolean;
}

export type DocumentRootBindingInfo = RuntimePathBindingInfo;

// ============================================================================
// Constants
// ============================================================================

export const DEFAULT_DOCUMENT_REPOSITORY_PATH = '../../../.runtime/documents';
/** @deprecated templates are now derived from markdownRoot/_templates */
export const DEFAULT_TEMPLATE_ROOT_PATH = '_templates';
export const TEMPLATE_SUBDIR = '_templates';
export const DEFAULT_INGEST_QUEUE_PATH = '../../../.runtime/document-ingest';
export const DEFAULT_LOCAL_STORAGE_ROOT_PATH = '../../../.runtime/document-storage/local';
export const DEFAULT_NAS_STORAGE_BASE_PATH = '/mnt/nas/documents';
export const DEFAULT_GIT_PROD_REMOTE_URL = 'http://10.125.31.72:8010/LSITC_WEB/LSWIKI_DOC.git';
export const DEFAULT_GIT_DEV_REMOTE_URL = 'git@10.125.31.72:LSITC_WEB/LSWIKI_DOC_DEV.git';
export const DEFAULT_GIT_BOOTSTRAP_BRANCH = 'master';

const RUNTIME_PATH_ENV_KEYS = {
  markdownRoot: 'DMS_MARKDOWN_ROOT',
  ingestQueuePath: 'DMS_INGEST_QUEUE_PATH',
  storageLocalBasePath: 'DMS_STORAGE_LOCAL_BASE_PATH',
  storageNasBasePath: 'DMS_STORAGE_NAS_BASE_PATH',
} as const;

const GIT_BOOTSTRAP_ENV_KEYS = {
  remoteUrl: 'DMS_GIT_BOOTSTRAP_REMOTE_URL',
  branch: 'DMS_GIT_BOOTSTRAP_BRANCH',
} as const;

const DMS_INSTANCE_ENV_KEY = 'DMS_INSTANCE_ENV';
const DMS_INSTANCE_ENV_VALUES = ['prod', 'dev', 'local-test'] as const;
const GIT_ROLE_REMOTE_ENV_KEYS = {
  prod: 'DMS_GIT_PROD_REMOTE_URL',
  dev: 'DMS_GIT_DEV_REMOTE_URL',
} as const;

type RuntimePathEnvKey = (typeof RUNTIME_PATH_ENV_KEYS)[keyof typeof RUNTIME_PATH_ENV_KEYS];
type GitBootstrapSource = 'env' | 'config' | 'none';

const GIT_PUBLISH_IGNORED_PATH_PREFIXES_ENV_KEY = 'DMS_GIT_PUBLISH_IGNORED_PATH_PREFIXES';

interface NormalizeConfigResult {
  config: DmsConfig;
  usedDefaultRepositoryPath: boolean;
}

function parseIgnoredPathPrefixes(raw: string | undefined): string[] {
  if (!raw?.trim()) {
    return [];
  }

  return Array.from(new Set(
    raw
      .split(',')
      .map((item) => item.trim().replace(/\\/g, '/').replace(/\/+/g, '/').replace(/^\/+/, '').replace(/\/+$/, ''))
      .filter(Boolean)
      .map((item) => `${item}/`),
  ));
}

function normalizePathForPrefixMatch(pathValue: string): string {
  return pathValue.trim().replace(/\\/g, '/').replace(/\/+/g, '/').replace(/^\/+/, '');
}

// ============================================================================
// Config Service
// ============================================================================

class ConfigService {
  private config: DmsConfig | null = null;
  private readonly appRoot: string;
  private dbClient: DmsConfigDbClient | null = null;
  private dbReady = false;

  constructor() {
    this.appRoot = this.resolveAppRoot();
  }

  // --------------------------------------------------------------------------
  // DB Integration
  // --------------------------------------------------------------------------

  /**
   * DmsModule.onModuleInit 에서 호출.
   * DB에서 system config를 프리로드하고, 없으면 defaults로 seed.
   */
  async initFromDb(dbClient: DmsConfigDbClient): Promise<void> {
    this.dbClient = dbClient;
    try {
      const row = await this.dbClient.dmsConfig.findFirst({
        where: { scopeCode: 'system', ownerRef: '_system_', isActive: true },
      });
      if (row && row.configData && typeof row.configData === 'object') {
        const defaults = this.getDefaults();
        const merged = this.deepMerge(
          defaults as unknown as Record<string, unknown>,
          row.configData as Record<string, unknown>,
        ) as unknown as DmsConfig;
        const normalized = this.normalizeConfig(merged, defaults);
        this.config = normalized.config;
        this.dbReady = true;
        logger.info('DB에서 시스템 설정 로드 완료');
      } else {
        const defaults = this.getDefaults();
        this.config = this.normalizeConfig(defaults, defaults).config;
        await this.saveConfigToDb(this.config);
        this.dbReady = true;
        logger.info('하드코딩 defaults를 DB에 시드 완료');
      }
    } catch (error) {
      logger.warn('DB 설정 로드 실패, 하드코딩 defaults 사용', error);
      this.config = this.normalizeConfig(this.getDefaults(), this.getDefaults()).config;
      this.dbReady = false;
    }
  }

  private async saveConfigToDb(config: DmsConfig): Promise<void> {
    if (!this.dbClient) {
      throw new Error('DMS system settings persistence is not initialized.');
    }
    try {
      const existing = await this.dbClient.dmsConfig.findFirst({
        where: { scopeCode: 'system', ownerRef: '_system_' },
      });
      const data = JSON.parse(JSON.stringify(config));
      if (existing) {
        await this.dbClient.dmsConfig.update({
          where: { configId: existing.configId },
          data: { configData: data },
        });
      } else {
        await this.dbClient.dmsConfig.create({
          data: { scopeCode: 'system', ownerRef: '_system_', configData: data },
        });
      }
    } catch (error) {
      logger.error('DB에 시스템 설정 저장 실패', error);
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(`DMS system settings persistence failed: ${reason}`, { cause: error });
    }
  }

  // --------------------------------------------------------------------------
  // Public API
  // --------------------------------------------------------------------------

  /** 전체 설정 조회 */
  getConfig(): DmsConfig {
    if (!this.config) {
      const defaults = this.getDefaults();
      this.config = this.normalizeConfig(defaults, defaults).config;
    }
    return this.config;
  }

  getPersistenceStatus(): SettingsPersistenceStatus {
    return {
      initialized: this.dbClient !== null,
      ready: this.dbReady,
    };
  }

  /** 설정 업데이트 (부분 업데이트 지원) — DB 백엔드 사용 */
  async updateConfig(partial: DeepPartial<DmsConfig>): Promise<DmsConfig> {
    const current = this.getConfig();
    const merged = this.deepMerge(
      current as unknown as Record<string, unknown>,
      partial as unknown as Record<string, unknown>
    ) as unknown as DmsConfig;
    const normalized = this.normalizeConfig(merged, this.getDefaults());
    if (this.dbClient && !this.dbReady) {
      throw new Error('DMS system settings persistence is unavailable.');
    }
    if (this.dbClient) {
      await this.saveConfigToDb(normalized.config);
    }
    this.config = normalized.config;
    return normalized.config;
  }

  getAppRoot(): string {
    return this.appRoot;
  }

  /** markdown working tree root (= configured Git repository path) */
  getDocDir(): string {
    return this.getDocumentRootBinding().resolvedPath;
  }

  getDocumentRootBinding(): DocumentRootBindingInfo {
    return this.getRuntimePathBinding(
      this.getConfig().git.repositoryPath,
      DEFAULT_DOCUMENT_REPOSITORY_PATH,
      RUNTIME_PATH_ENV_KEYS.markdownRoot,
    );
  }

  /** 템플릿 디렉토리 — markdownRoot/_templates 에서 파생 */
  getTemplateDir(): string {
    return path.join(this.getDocDir(), TEMPLATE_SUBDIR);
  }

  getIngestQueueDir(): string {
    return this.getIngestQueueBinding().resolvedPath;
  }

  getIngestQueueBinding(): RuntimePathBindingInfo {
    return this.getRuntimePathBinding(
      this.getConfig().ingest.queuePath,
      DEFAULT_INGEST_QUEUE_PATH,
      RUNTIME_PATH_ENV_KEYS.ingestQueuePath,
    );
  }

  getStorageRootBinding(provider: StorageProvider): RuntimePathBindingInfo {
    const configuredPath = this.getConfig().storage[provider].basePath;
    switch (provider) {
      case 'local':
        return this.getRuntimePathBinding(
          configuredPath,
          DEFAULT_LOCAL_STORAGE_ROOT_PATH,
          RUNTIME_PATH_ENV_KEYS.storageLocalBasePath,
        );
      case 'nas':
        return this.getRuntimePathBinding(
          configuredPath,
          DEFAULT_NAS_STORAGE_BASE_PATH,
          RUNTIME_PATH_ENV_KEYS.storageNasBasePath,
        );
    }

    const exhaustiveCheck: never = provider;
    throw new Error(`지원하지 않는 저장소 provider 입니다: ${exhaustiveCheck}`);
  }

  /** Git 작성자 정보 */
  getGitAuthor(): { name: string; email: string } {
    const author = this.getConfig().git.author;
    return {
      name: author?.name?.trim() || 'DMS System',
      email: author?.email?.trim() || 'dms@localhost',
    };
  }

  /** Git 자동 초기화 여부 */
  getAutoInit(): boolean {
    return this.getConfig().git.autoInit;
  }

  getDmsInstanceEnv(): DmsInstanceEnv {
    const rawValue = process.env[DMS_INSTANCE_ENV_KEY]?.trim();
    if (!rawValue) {
      throw new Error(
        `${DMS_INSTANCE_ENV_KEY} must be explicitly set to one of: ${DMS_INSTANCE_ENV_VALUES.join(', ')}. NODE_ENV is not used for DMS document Git binding.`,
      );
    }

    if ((DMS_INSTANCE_ENV_VALUES as readonly string[]).includes(rawValue)) {
      return rawValue as DmsInstanceEnv;
    }

    throw new Error(
      `${DMS_INSTANCE_ENV_KEY}="${rawValue}" is invalid. Use one of: ${DMS_INSTANCE_ENV_VALUES.join(', ')}.`,
    );
  }

  getGitBootstrapBinding(): GitBootstrapBindingInfo {
    const instanceEnv = this.getDmsInstanceEnv();
    const bootstrapBranch = this.getGitBootstrapBranch();
    const configuredBootstrapRemote = this.getConfiguredBootstrapRemote();
    const roleBootstrapRemote = this.getRoleBootstrapRemoteUrl(instanceEnv);

    if (instanceEnv === 'local-test') {
      if (configuredBootstrapRemote.remoteUrl) {
        throw new Error(
          `DMS git role contract invalid: ${DMS_INSTANCE_ENV_KEY}=local-test must keep the bootstrap remote empty, but ${configuredBootstrapRemote.source} configured ${redactUrlCredentials(configuredBootstrapRemote.remoteUrl)}.`,
        );
      }

      return {
        instanceEnv,
        bootstrapRemoteUrl: undefined,
        bootstrapBranch,
      };
    }

    if (!roleBootstrapRemote) {
      throw new Error(
        `DMS git role contract invalid: ${DMS_INSTANCE_ENV_KEY}=${instanceEnv} has no role-bound document remote.`,
      );
    }

    if (
      configuredBootstrapRemote.remoteUrl
      && !gitRemoteIdentitiesMatch(configuredBootstrapRemote.remoteUrl, roleBootstrapRemote)
    ) {
      throw new Error(
        `DMS git role contract invalid: ${DMS_INSTANCE_ENV_KEY}=${instanceEnv} expects ${redactUrlCredentials(roleBootstrapRemote)}, but ${configuredBootstrapRemote.source} configured ${redactUrlCredentials(configuredBootstrapRemote.remoteUrl)}.`,
      );
    }

    return {
      instanceEnv,
      bootstrapRemoteUrl: roleBootstrapRemote,
      bootstrapBranch,
    };
  }

  assertGitBootstrapContract(): GitBootstrapBindingInfo {
    return this.getGitBootstrapBinding();
  }

  assertStorageRuntimeContract(): StorageRuntimeContractInfo {
    const provider = this.getConfig().storage.defaultProvider;
    const providerConfig = this.getConfig().storage[provider];
    if (!providerConfig.enabled) {
      throw new Error(`DMS storage contract invalid: default provider ${provider} is disabled.`);
    }

    const binding = this.getStorageRootBinding(provider);
    try {
      fs.mkdirSync(binding.resolvedPath, { recursive: true });
      fs.accessSync(binding.resolvedPath, fs.constants.R_OK | fs.constants.W_OK);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(
        `DMS storage contract invalid: default provider ${provider} root is not readable/writable (${binding.resolvedPath}): ${reason}`,
      );
    }

    return {
      provider,
      resolvedPath: binding.resolvedPath,
      source: binding.source,
    };
  }

  getGitBootstrapRemoteUrl(): string | undefined {
    return this.getGitBootstrapBinding().bootstrapRemoteUrl;
  }

  getGitBootstrapBranch(): string | undefined {
    const envOverride = this.readExplicitEnvValue(GIT_BOOTSTRAP_ENV_KEYS.branch);
    if (envOverride.present) {
      return envOverride.value ?? DEFAULT_GIT_BOOTSTRAP_BRANCH;
    }
    const branch = this.getConfig().git.bootstrapBranch?.trim();
    return branch ? branch : DEFAULT_GIT_BOOTSTRAP_BRANCH;
  }

  getGitPublishIgnoredPathPrefixes(): string[] {
    return parseIgnoredPathPrefixes(process.env[GIT_PUBLISH_IGNORED_PATH_PREFIXES_ENV_KEY]);
  }

  getUserSurfaceHiddenPathPrefixes(): string[] {
    const prefixes = this.getGitPublishIgnoredPathPrefixes();
    if (prefixes.length === 0) {
      return [];
    }

    try {
      return this.getDmsInstanceEnv() === 'local-test' ? [] : prefixes;
    } catch {
      return prefixes;
    }
  }

  isUserSurfaceHiddenPath(pathValue: string): boolean {
    const normalizedPath = normalizePathForPrefixMatch(pathValue);
    if (!normalizedPath) {
      return false;
    }

    return this.getUserSurfaceHiddenPathPrefixes().some((prefix) => normalizedPath.startsWith(prefix));
  }

  /** 캐시 무효화 (설정 파일이 외부에서 변경된 경우) */
  invalidateCache(): void {
    this.config = null;
  }

  // --------------------------------------------------------------------------
  // Private
  // --------------------------------------------------------------------------

  private resolveAppRoot(): string {
    const envRoot = process.env.DMS_APP_ROOT?.trim();
    if (envRoot) {
      const resolvedEnvRoot = path.resolve(envRoot);
      if (this.isDmsAppRoot(resolvedEnvRoot)) {
        return resolvedEnvRoot;
      }
      logger.warn('DMS_APP_ROOT 에 DMS 패키지가 아닌 경로이므로 무시합니다.', {
        candidate: resolvedEnvRoot,
      });
    }

    const anchors = [
      process.cwd(),
      path.dirname(fileURLToPath(import.meta.url)),
    ];

    for (const anchor of anchors) {
      const resolved = this.findAppRootFromAnchor(anchor);
      if (resolved) {
        return resolved;
      }
    }

    const fallback = path.resolve(process.cwd(), 'apps', 'web', 'dms');
    logger.warn('DMS app root 를 찾지 못해 관례 경로를 사용합니다.', { fallback });
    return fallback;
  }

  /** 하드코딩 기본값 (단일 정본). DB에 없을 때 사용. */
  private getDefaults(): DmsConfig {
    return {
      git: {
        repositoryPath: DEFAULT_DOCUMENT_REPOSITORY_PATH,
        bootstrapRemoteUrl: '',
        bootstrapBranch: DEFAULT_GIT_BOOTSTRAP_BRANCH,
        autoInit: true,
      },
      storage: {
        defaultProvider: 'local',
        local: {
          enabled: true,
          basePath: DEFAULT_LOCAL_STORAGE_ROOT_PATH,
        },
        nas: {
          enabled: false,
          basePath: DEFAULT_NAS_STORAGE_BASE_PATH,
          webBaseUrl: 'file:///mnt/nas/documents',
        },
      },
      ingest: {
        queuePath: DEFAULT_INGEST_QUEUE_PATH,
        autoPublish: false,
        maxConcurrentJobs: 2,
        retentionDays: 30,
      },
      templates: {},
      extraction: {
        maxTextLength: 12000,
        maxImages: 5,
        maxImageSizeMb: 1,
        pdfMaxRenderPages: 3,
        pdfRenderScale: 1.0,
      },
      uploads: {
        attachmentMaxSizeMb: 20,
        imageMaxSizeMb: 10,
      },
      search: {
        maxResults: 100,
        semanticThreshold: 0.5,
        chunkSize: 1000,
        chunkOverlap: 200,
        summaryConcurrency: 3,
      },
      docAssist: {
        maxCurrentContentChars: 6000,
        maxTemplateChars: 1500,
        maxSummaryFileCount: 2,
        maxSummaryFileChars: 2000,
        maxImagesPerRequest: 5,
      },
      bmsContractApprovalRoute: {
        ...DEFAULT_DMS_BMS_CONTRACT_APPROVAL_ROUTE_POLICY,
        requiredRoles: [...DEFAULT_DMS_BMS_CONTRACT_APPROVAL_ROUTE_POLICY.requiredRoles],
      },
      bmsContractExportPolicy: {
        ...DEFAULT_DMS_BMS_CONTRACT_EXPORT_POLICY,
      },
      m365: {
        teams: {
          enabled: false,
          ingestEnabled: false,
          defaultTeam: '',
          defaultChannel: '',
          defaultDropPath: '',
        },
        auth: {
          mode: 'anonymous-first',
          allowedTenantIds: [],
          allowedDomains: [],
          identityMapping: 'mail',
        },
      },
    };
  }

  resolveRuntimePath(runtimePath: string): string {
    if (runtimePath === '~') {
      return os.homedir();
    }
    if (runtimePath.startsWith('~/') || runtimePath.startsWith('~\\')) {
      return path.join(os.homedir(), runtimePath.slice(2));
    }

    return path.isAbsolute(runtimePath)
      ? runtimePath
      : path.resolve(this.getAppRoot(), runtimePath);
  }

  resolveDocumentRepositoryPath(repositoryPath: string): string {
    return this.resolveRuntimePath(repositoryPath);
  }

  private isAppRelativePath(repositoryPath: string): boolean {
    if (!repositoryPath || repositoryPath === '~') {
      return false;
    }

    if (repositoryPath.startsWith('~/') || repositoryPath.startsWith('~\\')) {
      return false;
    }

    return !path.isAbsolute(repositoryPath);
  }

  private getRuntimePathBinding(
    configuredPath: string | undefined,
    fallbackPath: string,
    envVar: RuntimePathEnvKey | undefined,
  ): RuntimePathBindingInfo {
    const normalizedConfiguredPath = configuredPath?.trim() || fallbackPath;
    const envOverride = envVar ? process.env[envVar]?.trim() : undefined;
    const effectiveInput = envOverride && envOverride.length > 0
      ? envOverride
      : normalizedConfiguredPath;

    return {
      appRoot: this.getAppRoot(),
      configuredPath: normalizedConfiguredPath,
      effectiveInput,
      resolvedPath: this.resolveRuntimePath(effectiveInput),
      relativeToAppRoot: this.isAppRelativePath(effectiveInput),
      source: envOverride && envOverride.length > 0 ? 'env' : 'config',
      envVar: envOverride && envOverride.length > 0 ? envVar : undefined,
    };
  }

  private readExplicitEnvValue(envKey: string): { present: boolean; value?: string } {
    if (!Object.prototype.hasOwnProperty.call(process.env, envKey)) {
      return { present: false };
    }

    const trimmed = process.env[envKey]?.trim();
    return {
      present: true,
      value: trimmed && trimmed.length > 0 ? trimmed : undefined,
    };
  }

  private getConfiguredBootstrapRemote(): {
    remoteUrl?: string;
    source: GitBootstrapSource;
  } {
    const envOverride = this.readExplicitEnvValue(GIT_BOOTSTRAP_ENV_KEYS.remoteUrl);
    if (envOverride.present) {
      return {
        remoteUrl: envOverride.value,
        source: 'env',
      };
    }

    const remoteUrl = this.getConfig().git.bootstrapRemoteUrl?.trim();
    if (remoteUrl) {
      return {
        remoteUrl,
        source: 'config',
      };
    }

    return {
      remoteUrl: undefined,
      source: 'none',
    };
  }

  private getRoleBootstrapRemoteUrl(instanceEnv: DmsInstanceEnv): string | undefined {
    switch (instanceEnv) {
      case 'prod':
        return this.readExplicitEnvValue(GIT_ROLE_REMOTE_ENV_KEYS.prod).value ?? DEFAULT_GIT_PROD_REMOTE_URL;
      case 'dev':
        return this.readExplicitEnvValue(GIT_ROLE_REMOTE_ENV_KEYS.dev).value ?? DEFAULT_GIT_DEV_REMOTE_URL;
      case 'local-test':
        return undefined;
    }
  }

  private normalizeConfig(config: DmsConfig, defaults: DmsConfig): NormalizeConfigResult {
    const repositoryPath = config.git.repositoryPath?.trim() ?? '';
    const defaultRepositoryPath = defaults.git.repositoryPath?.trim() ?? '';
    const normalizedRepositoryPath = repositoryPath || defaultRepositoryPath;
    const legacyStorage = config.storage as StorageConfig & {
      defaultProvider?: string;
      sharepoint?: StorageProviderConfig;
    };
    const legacyM365 = config.m365 as M365Config & { sharepoint?: unknown };
    const { sharepoint: _legacyStorage, ...storageWithoutSharePoint } = legacyStorage;
    const { sharepoint: _legacyM365, ...m365WithoutSharePoint } = legacyM365;
    void _legacyStorage;
    void _legacyM365;

    const defaultProvider = normalizeStorageProvider(legacyStorage.defaultProvider) ?? 'local';

    return {
      config: {
        ...config,
        git: {
          ...config.git,
          repositoryPath: normalizedRepositoryPath,
        },
        storage: {
          ...storageWithoutSharePoint,
          defaultProvider,
          local: {
            ...defaults.storage.local,
            ...legacyStorage.local,
          },
          nas: {
            ...defaults.storage.nas,
            ...legacyStorage.nas,
          },
        },
        m365: {
          ...m365WithoutSharePoint,
          teams: {
            ...defaults.m365.teams,
            ...legacyM365.teams,
          },
          auth: {
            ...defaults.m365.auth,
            ...legacyM365.auth,
          },
        },
      },
      usedDefaultRepositoryPath: !repositoryPath && Boolean(defaultRepositoryPath),
    };
  }

  private findAppRootFromAnchor(anchor: string): string | null {
    let current = path.resolve(anchor);

    while (true) {
      const candidates = [
        current,
        path.join(current, 'apps', 'web', 'dms'),
        path.join(current, 'web', 'dms'),
      ];
      const resolved = candidates.find((candidate) => this.isDmsAppRoot(candidate));
      if (resolved) {
        return resolved;
      }

      const parent = path.dirname(current);
      if (parent === current) {
        return null;
      }
      current = parent;
    }
  }

  private isDmsAppRoot(candidate: string): boolean {
    try {
      const pkgPath = path.join(candidate, 'package.json');
      if (fs.existsSync(pkgPath)) {
        const raw = fs.readFileSync(pkgPath, 'utf-8');
        const pkg = JSON.parse(raw) as { name?: string };
        return pkg.name === 'web-dms';
      }
    } catch { /* ignore */ }
    return false;
  }

  /** 깊은 병합 (배열은 덮어쓰기) */
  private deepMerge(target: Record<string, unknown>, source: Record<string, unknown>): Record<string, unknown> {
    const result = { ...target };

    for (const key of Object.keys(source)) {
      const sourceVal = source[key];
      const targetVal = target[key];

      if (
        sourceVal !== null &&
        sourceVal !== undefined &&
        typeof sourceVal === 'object' &&
        !Array.isArray(sourceVal) &&
        typeof targetVal === 'object' &&
        targetVal !== null &&
        !Array.isArray(targetVal)
      ) {
        result[key] = this.deepMerge(
          targetVal as Record<string, unknown>,
          sourceVal as Record<string, unknown>
        );
      } else if (sourceVal !== undefined) {
        result[key] = sourceVal;
      }
    }

    return result;
  }
}

/** 싱글톤 인스턴스 */
export const configService = new ConfigService();
