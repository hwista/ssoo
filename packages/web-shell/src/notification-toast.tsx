/** Incoming notifications have a persistent full-text home in the notification center. */
export function SsooNotificationToastTitle({ title }: { title: string }) {
  return <span className="line-clamp-2 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{title.trim() || '새 알림'}</span>;
}

export function SsooNotificationToastDescription({ message }: { message?: string | null }) {
  if (!message?.trim()) return null;
  return <span className="block min-w-0">
    <span className="line-clamp-2 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{message}</span>
    <span className="mt-1 block text-xs">알림에서 전체 내용 확인</span>
  </span>;
}
