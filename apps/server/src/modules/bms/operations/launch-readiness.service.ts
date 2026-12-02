import { randomUUID } from 'node:crypto';
import type { TokenPayload } from '../../common/auth/interfaces/auth.interface.js';
import { Injectable } from '@nestjs/common';
import type { BmsLaunchReadinessSnapshot } from '@ssoo/types/bms';
import { BmsDataQualityService } from './data-quality.service.js';
import { BmsOperationAttemptService } from './operation-attempt.service.js';
import { BmsReadinessService } from './readiness.service.js';

export const BMS_READINESS_REFRESH_WINDOW_MS = 5_000;
export const BMS_READINESS_MAX_AGE_MS = 30_000;
const BMS_READINESS_PROBE_TIMEOUT_MS = 10_000;

@Injectable()
export class BmsLaunchReadinessService {
  private cached: { refreshAfter: number; snapshot: BmsLaunchReadinessSnapshot } | null = null;
  private inFlight: Promise<BmsLaunchReadinessSnapshot> | null = null;

  constructor(
    private readonly readinessService: BmsReadinessService,
    private readonly dataQualityService: BmsDataQualityService,
    private readonly attemptService: BmsOperationAttemptService,
  ) {}

  async getSnapshot(currentUser?: TokenPayload): Promise<BmsLaunchReadinessSnapshot> {
    // User-visible counts always re-evaluate current grants; the system probe cache is not shared with users.
    if (currentUser) return this.probe(currentUser);
    const now = Date.now();
    if (this.cached && now < this.cached.refreshAfter) {
      return this.cached.snapshot;
    }
    if (this.inFlight) {
      return this.inFlight;
    }

    this.inFlight = this.probe().then((snapshot) => {
      this.cached = {
        refreshAfter: Date.now() + BMS_READINESS_REFRESH_WINDOW_MS,
        snapshot,
      };
      return snapshot;
    }).finally(() => {
      this.inFlight = null;
    });
    return this.inFlight;
  }

  invalidate(): void {
    this.cached = null;
  }

  private async probe(currentUser?: TokenPayload): Promise<BmsLaunchReadinessSnapshot> {
    const checkedAtDate = new Date();
    const identity = {
      owner: 'bms' as const,
      snapshotId: `bms-${randomUUID()}`,
      checkedAt: checkedAtDate.toISOString(),
      expiresAt: new Date(checkedAtDate.getTime() + BMS_READINESS_MAX_AGE_MS).toISOString(),
      refreshWindowSeconds: BMS_READINESS_REFRESH_WINDOW_MS / 1_000,
      source: 'bms.operations.live-probe' as const,
      ownerHref: '/operations',
    };

    try {
      const [dependencies, dataQuality, attempts] = await this.withTimeout(Promise.all([
        this.readinessService.getReadiness(),
        this.dataQualityService.getReport(currentUser),
        this.attemptService.list({ limit: 1 }, currentUser),
      ]), BMS_READINESS_PROBE_TIMEOUT_MS);
      const blockerCount = dependencies.blockerCount
        + (dataQuality.status === 'blocked' ? dataQuality.violationCount : 0)
        + attempts.stalledCount;
      const degradedCount = dependencies.degradedCount
        + (dataQuality.status === 'degraded' ? dataQuality.findingCount : 0)
        + attempts.unresolvedFailedCount;
      const status = blockerCount > 0 ? 'blocked' : degradedCount > 0 ? 'degraded' : 'ready';
      const reasons = [
        ...dependencies.checks.filter(check => check.status === 'blocked' || check.status === 'degraded').map(check => `${check.label}: ${check.reason}`),
        ...dataQuality.checks.filter(check => check.status === 'blocked' || check.status === 'degraded').map(check => `${check.label}: ${check.reason}`),
        ...(attempts.stalledCount > 0 ? [`완료되지 않은 연계 작업 ${attempts.stalledCount}건`] : []),
        ...(attempts.unresolvedFailedCount > 0 ? [`복구가 필요한 연계 실패 ${attempts.unresolvedFailedCount}건`] : []),
      ];
      return {
        ...identity,
        status,
        reason: status === 'ready'
          ? '연결 서비스·업무 데이터·연계 작업 점검을 통과했습니다.'
          : reasons.slice(0, 3).join(' · ') + (reasons.length > 3 ? ` · 외 ${reasons.length - 3}개 항목` : '') || '상세 사유가 전달되지 않았습니다. BMS 운영 화면에서 확인하세요.',
        blockerCount,
        degradedCount,
        totalCount: dependencies.checks.length + dataQuality.checks.length + 2,
      };
    } catch {
      return {
        ...identity,
        status: 'unknown',
        reason: 'BMS readiness 구성 probe 중 하나 이상을 완료하지 못했습니다. owner 화면에서 새로고침 후 원인을 확인하세요.',
        blockerCount: null,
        degradedCount: null,
        totalCount: null,
      };
    }
  }

  private async withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
    let timer: NodeJS.Timeout | undefined;
    try {
      return await Promise.race([
        promise,
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('BMS readiness probe timeout')), timeoutMs);
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
}
