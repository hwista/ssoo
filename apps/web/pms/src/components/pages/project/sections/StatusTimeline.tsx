'use client';

import type { ProjectStatusItem, ProjectStatusCode, ProjectStageCode } from '@/lib/api/endpoints/projects';
import { formatPmsDate } from '@/lib/pms-format';
import { CheckCircle, Circle } from 'lucide-react';

const statusLabels: Record<ProjectStatusCode, string> = {
  request: '요청',
  proposal: '제안',
  execution: '수행',
  transition: '전환',
};

const STATUS_ORDER: ProjectStatusCode[] = ['request', 'proposal', 'execution', 'transition'];

interface StatusTimelineProps {
  statuses: ProjectStatusItem[];
  currentStatusCode: ProjectStatusCode;
  currentStageCode: ProjectStageCode;
}

export function StatusTimeline({ statuses, currentStatusCode, currentStageCode }: StatusTimelineProps) {
  const statusMap = new Map(statuses.map((s) => [s.statusCode, s]));
  const currentIndex = STATUS_ORDER.indexOf(currentStatusCode);

  return (
    <div className="border rounded-lg p-4 bg-card">
      <h2 className="text-sm font-semibold mb-4">상태 이력</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STATUS_ORDER.map((code, index) => {
          const status = statusMap.get(code);
          const isPast = index < currentIndex;
          const isCurrent = index === currentIndex;
          const completed = Boolean(status?.actualEndAt);
          const state = completed ? '완료' : isCurrent ? { waiting: '대기', in_progress: '진행중', done: '완료' }[currentStageCode] : isPast ? '이전 단계' : '예정';

          return (
            <div key={code} className="min-w-0 rounded-md border p-3">
              <div className="flex items-center w-full">
                {index > 0 && (
                  <div className={`h-0.5 flex-1 ${isPast || isCurrent ? 'bg-ssoo-primary' : 'bg-muted'}`} />
                )}
                <div className={`flex-shrink-0 rounded-full ${isPast || isCurrent ? 'text-ssoo-primary' : 'text-muted-foreground'}`}>
                  {completed ? (
                    <CheckCircle className="h-6 w-6" />
                  ) : (
                    <Circle className={`h-6 w-6 ${isCurrent ? 'fill-ssoo-primary/20' : ''}`} />
                  )}
                </div>
                {index < STATUS_ORDER.length - 1 && (
                  <div className={`h-0.5 flex-1 ${isPast ? 'bg-ssoo-primary' : 'bg-muted'}`} />
                )}
              </div>
              <p className={`mt-2 text-xs font-medium ${isCurrent ? 'text-ssoo-primary' : 'text-muted-foreground'}`}>
                {statusLabels[code]} · {state}{isCurrent ? ' · 현재 단계' : ''}
              </p>
              {status && (
                <p className="text-caption-xs text-muted-foreground mt-0.5">
                  {status.statusGoal}
                </p>
              )}
              <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1 text-xs">
                <dt className="text-muted-foreground">시작일</dt><dd>{status?.actualStartAt ? formatPmsDate(status.actualStartAt) : isPast || completed ? '기록 없음' : '미시작'}</dd>
                <dt className="text-muted-foreground">완료일</dt><dd>{status?.actualEndAt ? formatPmsDate(status.actualEndAt) : isPast || (isCurrent && currentStageCode === 'done') ? '기록 없음' : '미완료'}</dd>
              </dl>
            </div>
          );
        })}
      </div>
    </div>
  );
}
