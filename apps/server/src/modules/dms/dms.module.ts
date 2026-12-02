import { Module, OnModuleInit, Logger } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module.js';
import { DatabaseService } from '../../database/database.service.js';
import { AccessModule } from './access/access.module.js';
import { DmsAdminModule } from './admin/dms-admin.module.js';
import { AskModule } from './ask/ask.module.js';
import { ChatSessionsModule } from './chat-sessions/chat-sessions.module.js';
import { CollaborationModule } from './collaboration/collaboration.module.js';
import { CommentsModule } from './comments/comments.module.js';
import { ContentModule } from './content/content.module.js';
import { CreateModule } from './create/create.module.js';
import { DmsBmsContractLifecycleModule } from './bms-contract-lifecycle/bms-contract-lifecycle.module.js';
import { DmsBmsQuoteLifecycleModule } from './bms-quote-lifecycle/bms-quote-lifecycle.module.js';
import { DocAssistModule } from './doc-assist/doc-assist.module.js';
import { EventsModule } from './events/events.module.js';
import { FileModule } from './file/file.module.js';
import { FilesModule } from './files/files.module.js';
import { GitModule } from './git/git.module.js';
import { IngestModule } from './ingest/ingest.module.js';
import { HomeModule } from './home/home.module.js';
import { SearchModule } from './search/search.module.js';
import { SettingsModule } from './settings/settings.module.js';
import { StorageModule } from './storage/storage.module.js';
import { TemplatesModule } from './templates/templates.module.js';
import { DocumentHydrationService } from './runtime/document-hydration.service.js';
import { configService } from './runtime/dms-config.service.js';
import { personalSettingsService } from './runtime/personal-settings.service.js';
import { gitService } from './runtime/git.service.js';
import { TemplateService } from './templates/template.service.js';
import { ControlPlaneSyncService } from './access/control-plane-sync.service.js';
import { CollaborationService } from './collaboration/collaboration.service.js';
import {
  requireDmsControlPlaneSync,
  requireDmsGitInitialization,
} from './runtime/dms-startup-contract.js';

const logger = new Logger('DmsModule');

@Module({
  imports: [
    DatabaseModule,
    AccessModule,
    DmsAdminModule,
    SearchModule,
    AskModule,
    CreateModule,
    ChatSessionsModule,
    CollaborationModule,
    CommentsModule,
    EventsModule,
    SettingsModule,
    TemplatesModule,
    DmsBmsContractLifecycleModule,
    DmsBmsQuoteLifecycleModule,
    DocAssistModule,
    FilesModule,
    ContentModule,
    GitModule,
    FileModule,
    StorageModule,
    IngestModule,
    HomeModule,
  ],
  providers: [DocumentHydrationService],
  exports: [
    AccessModule,
    SearchModule,
    AskModule,
    CreateModule,
    ChatSessionsModule,
    CollaborationModule,
    CommentsModule,
    EventsModule,
    SettingsModule,
    TemplatesModule,
    DmsBmsContractLifecycleModule,
    DmsBmsQuoteLifecycleModule,
    DocAssistModule,
    FilesModule,
    ContentModule,
    GitModule,
    FileModule,
    StorageModule,
    IngestModule,
    HomeModule,
  ],
})
export class DmsModule implements OnModuleInit {
  constructor(
    private readonly hydration: DocumentHydrationService,
    private readonly db: DatabaseService,
    private readonly templateService: TemplateService,
    private readonly controlPlaneSyncService: ControlPlaneSyncService,
    private readonly collaborationService: CollaborationService,
  ) {}

  async onModuleInit(): Promise<void> {
    // DB 기반 설정 초기화 (JSON 파일 → DB 마이그레이션 포함)
    try {
      const dbClient = this.db.client;
      await configService.initFromDb(dbClient);
      await personalSettingsService.initFromDb(dbClient);
      logger.log('DMS 설정 DB 초기화 완료');
    } catch (err) {
      logger.warn('DMS 설정 DB 초기화 실패, 파일 폴백 사용', err instanceof Error ? err.message : String(err));
    }

    try {
      const storage = configService.assertStorageRuntimeContract();
      logger.log(`DMS storage contract 확인 완료 (provider: ${storage.provider}, root: ${storage.resolvedPath})`);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      logger.error(`DMS storage contract 검증 실패: ${message}`);
      throw err;
    }

    try {
      const binding = configService.assertGitBootstrapContract();
      logger.log(`DMS Git role contract 확인 완료 (instanceEnv: ${binding.instanceEnv})`);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      logger.error(`DMS Git role contract 검증 실패: ${message}`);
      throw err;
    }

    let gitInitialization;
    try {
      gitInitialization = await requireDmsGitInitialization(() => gitService.initialize());
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      logger.error(`DMS Git 초기화 실패: ${message}`);
      throw err;
    }
    logger.log(`Git 초기화 완료 (mode: ${gitInitialization.mode})`);

    try {
      await this.hydration.hydrateFromDisk();
    } catch (err) {
      logger.warn('문서 하이드레이션 중 예외', err instanceof Error ? err.message : String(err));
    }

    try {
      await requireDmsControlPlaneSync(
        () => this.controlPlaneSyncService.ensureRepoControlPlaneSynced(true),
      );
      logger.log('DMS 문서 control-plane 초기 동기화 완료');
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      logger.error(`DMS 문서 control-plane 초기 동기화 실패: ${message}`);
      throw err;
    }

    try {
      const archivedCount = await this.collaborationService.archiveUserSurfaceHiddenNotifications();
      if (archivedCount > 0) {
        logger.log(`DMS 사용자 표면 제외 경로 알림 archive 완료 (${archivedCount}건)`);
      }
    } catch (err) {
      logger.warn('DMS 사용자 표면 제외 경로 알림 archive 중 예외', err instanceof Error ? err.message : String(err));
    }

    try {
      await this.templateService.ensureDefaultTemplatesSynced();
      logger.log('DMS 기본 템플릿 동기화 완료');
    } catch (err) {
      logger.warn('DMS 기본 템플릿 동기화 중 예외', err instanceof Error ? err.message : String(err));
    }
  }
}
