'use client';

import { useSsooWorkspaceConfirm, SsooViewTabs, useSsooWorkspaceView, SsooField, SsooErrorNotice, SsooErrorPanel, SsooWorkspaceSection, useSsooUnsavedChanges, ssooToast } from '@ssoo/web-shell';
import { useId, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Bookmark,
  Briefcase,
  Globe,
  Heart,
  KeyRound,
  Linkedin,
  Loader2,
  Mail,
  Pencil,
  Save,
  UserMinus,
  UserPlus,
  X,
} from 'lucide-react';
import type { ApiResponse } from '@ssoo/types/common';
import type { FeedItem, UpdateProfileDto, UserProfileSurface } from '@ssoo/types/sns';
import {
  applySharedAuthHeaders,
  readSharedAuthSnapshot,
  writeSharedAuthSnapshot,
} from './storage';
import { restoreSharedAuthSession } from './session-bootstrap';
import { SharedApiError } from './axios-api-client';
import { ProfileExpertise } from './profile-expertise';
import { resolveCommonSearchResultHref } from './search-routing';
import { usePlatformAccess } from './platform-access';
import { getPlatformAccessHref, PLATFORM_ACCESS_PATHS } from './platform-access-routing';
import { useCommonNotificationEventStream } from './notifications';
import {
  dispatchSsooUserSurfaceChanged,
  SSOO_USER_SURFACE_CHANGED_EVENT,
  type SsooUserSurfaceChangedDetail,
} from './user-surface-events';
import type { SsooUserSurfaceTabKind } from './user-surface-routing';
import {
  useSsooSettingsPageHeaderActions,
  useSsooSharedSurfacePageHeaderActions,
  type SsooSharedSurfacePageHeaderActions,
} from '@ssoo/web-shell';
import { Button, Input, Textarea } from '@ssoo/web-ui';

const DEFAULT_API_BASE_URL = 'http://localhost:4000/api';
const DEFAULT_EVENTS_PATH = '/api/notifications/events';
const PROFILE_FEED_LIMIT = 10;
const GET_REQUEST_DEDUPE_TTL_MS = 5000;
const REFRESH_DEBOUNCE_MS = 250;
const SNS_USER_SURFACE_DOMAIN_EVENTS = new Set([
  'user.profile.updated',
  'user.settings.updated',
  'sns.follow.changed',
  'sns.feed.changed',
]);

interface CachedGetRequest {
  expiresAt: number;
  promise: Promise<unknown>;
}

const getRequestCache = new Map<string, CachedGetRequest>();

interface FeedResult {
  items: FeedItem[];
  nextCursor?: string | null;
  hasMore?: boolean;
}

interface SsooUserSurfaceApi {
  invalidate: (
    userId: string | null | undefined,
    resolvedUserId: string | undefined,
    includeAccount: boolean,
  ) => void;
  getProfile: (userId?: string | null) => Promise<UserProfileSurface>;
  updateProfile: (data: UpdateProfileDto) => Promise<UserProfileSurface>;
  getProfileFeed: (userId: string, cursor?: string) => Promise<FeedResult>;
  follow: (userId: string) => Promise<void>;
  unfollow: (userId: string) => Promise<void>;
  addReaction: (postId: string) => Promise<void>;
  removeReaction: (postId: string) => Promise<void>;
  addBookmark: (postId: string) => Promise<void>;
  removeBookmark: (postId: string) => Promise<void>;
  getAccountProfile: () => Promise<AccountProfile>;
  updateAccountProfile: (data: AccountProfileUpdate) => Promise<AccountProfile>;
  changePassword: (data: { currentPassword: string; newPassword: string }) => Promise<void>;
}

interface AccountProfile {
  id: string;
  loginId: string;
  userName: string;
  displayName?: string | null;
  email: string;
  phone?: string | null;
  departmentCode?: string | null;
  positionCode?: string | null;
  roleCode: string;
}

interface AccountProfileUpdate {
  userName: string;
  email: string;
  phone: string;
  departmentCode: string;
  positionCode: string;
}

interface AccountFormState {
  userName: string;
  email: string;
  phone: string;
  departmentCode: string;
  positionCode: string;
}

interface PasswordFormState {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

interface ProfileFormState {
  displayName: string;
  avatarUrl: string;
  bio: string;
  coverImageUrl: string;
  linkedinUrl: string;
  websiteUrl: string;
}

export interface SsooUserSurfacePageProps {
  surface: SsooUserSurfaceTabKind;
  userId?: string | null;
  apiBaseUrl?: string;
  eventsPath?: string;
  onOpenProfile?: (userId: string) => void;
}

function normalizeApiBaseUrl(baseUrl?: string): string {
  const trimmed = baseUrl?.trim() || DEFAULT_API_BASE_URL;
  return trimmed.replace(/\/+$/, '');
}

function getErrorMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== 'object') {
    return fallback;
  }

  const record = payload as Record<string, unknown>;
  if (typeof record.message === 'string') {
    return record.message;
  }
  if (record.error && typeof record.error === 'object') {
    const nested = record.error as Record<string, unknown>;
    if (typeof nested.message === 'string') {
      return nested.message;
    }
  }
  if (typeof record.error === 'string') {
    return record.error;
  }
  return fallback;
}

function unwrapApiResponse<T>(payload: ApiResponse<T>, fallback: string): T {
  if (!payload.success || payload.data === undefined) {
    throw new Error(getErrorMessage(payload, fallback));
  }
  return payload.data;
}

async function performJsonRequest<T>(
  url: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    body?: unknown;
  } = {},
): Promise<T> {
  const baseHeaders = new Headers({ 'Content-Type': 'application/json' });
  const requestInit: RequestInit = {
    method: options.method ?? 'GET',
    headers: applySharedAuthHeaders(baseHeaders),
    credentials: 'include',
    cache: 'no-store',
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  };

  let response = await fetch(url, requestInit);
  if (response.status === 401) {
    const restored = await restoreSharedAuthSession();
    if (restored.success) {
      response = await fetch(url, {
        ...requestInit,
        headers: applySharedAuthHeaders(baseHeaders, { forceAuthorization: true }),
      });
    }
  }

  const payload = await response.json().catch(() => null) as unknown;
  if (!response.ok) {
    throw new SharedApiError(getErrorMessage(payload, response.statusText || '요청 처리에 실패했습니다.'), response.status);
  }

  return payload as T;
}

async function requestJson<T>(
  url: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    body?: unknown;
  } = {},
): Promise<T> {
  const method = options.method ?? 'GET';
  const canDedupe = method === 'GET' && options.body === undefined;

  if (!canDedupe) {
    return performJsonRequest<T>(url, options);
  }

  const now = Date.now();
  const cached = getRequestCache.get(url);
  if (cached && cached.expiresAt > now) {
    return cached.promise as Promise<T>;
  }
  if (cached) {
    getRequestCache.delete(url);
  }

  const promise = performJsonRequest<T>(url, options).catch((error: unknown) => {
    const current = getRequestCache.get(url);
    if (current?.promise === promise) {
      getRequestCache.delete(url);
    }
    throw error;
  });
  getRequestCache.set(url, {
    expiresAt: now + GET_REQUEST_DEDUPE_TTL_MS,
    promise,
  });
  return promise;
}

function createSsooUserSurfaceApi(apiBaseUrl?: string): SsooUserSurfaceApi {
  const baseUrl = normalizeApiBaseUrl(apiBaseUrl);

  return {
    invalidate(userId, resolvedUserId, includeAccount) {
      const profileIds = new Set([userId || 'me', resolvedUserId].filter((value): value is string => Boolean(value)));
      for (const id of profileIds) {
        const encodedId = encodeURIComponent(id);
        getRequestCache.delete(`${baseUrl}/sns/profiles/${encodedId}`);
        for (const key of getRequestCache.keys()) if (key.startsWith(`${baseUrl}/sns/feed?authorUserId=${encodedId}&`)) getRequestCache.delete(key);
      }
      if (includeAccount) {
        getRequestCache.delete(`${baseUrl}/users/profile`);
      }
    },
    async getProfile(userId) {
      const path = userId && userId !== 'me'
        ? `/sns/profiles/${encodeURIComponent(userId)}`
        : '/sns/profiles/me';
      return unwrapApiResponse(
        await requestJson<ApiResponse<UserProfileSurface>>(`${baseUrl}${path}`),
        '프로필을 불러오지 못했습니다.',
      );
    },
    async updateProfile(data) {
      return unwrapApiResponse(
        await requestJson<ApiResponse<UserProfileSurface>>(`${baseUrl}/sns/profiles/me`, {
          method: 'PUT',
          body: data,
        }),
        '프로필을 저장하지 못했습니다.',
      );
    },
    async getProfileFeed(userId, cursor) {
      return unwrapApiResponse(
        await requestJson<ApiResponse<FeedResult>>(
          `${baseUrl}/sns/feed?authorUserId=${encodeURIComponent(userId)}&limit=${PROFILE_FEED_LIMIT}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`,
        ),
        '프로필 피드를 불러오지 못했습니다.',
      );
    },
    async follow(userId) {
      await requestJson<ApiResponse<unknown>>(`${baseUrl}/sns/follows/${encodeURIComponent(userId)}`, {
        method: 'POST',
      });
    },
    async unfollow(userId) {
      await requestJson<ApiResponse<unknown>>(`${baseUrl}/sns/follows/${encodeURIComponent(userId)}`, {
        method: 'DELETE',
      });
    },
    async addReaction(postId) {
      await requestJson<ApiResponse<unknown>>(`${baseUrl}/sns/posts/${encodeURIComponent(postId)}/reactions`, {
        method: 'POST',
        body: {},
      });
    },
    async removeReaction(postId) {
      await requestJson<ApiResponse<unknown>>(`${baseUrl}/sns/posts/${encodeURIComponent(postId)}/reactions`, {
        method: 'DELETE',
      });
    },
    async addBookmark(postId) {
      await requestJson<ApiResponse<unknown>>(`${baseUrl}/sns/posts/${encodeURIComponent(postId)}/bookmark`, {
        method: 'POST',
      });
    },
    async removeBookmark(postId) {
      await requestJson<ApiResponse<unknown>>(`${baseUrl}/sns/posts/${encodeURIComponent(postId)}/bookmark`, {
        method: 'DELETE',
      });
    },
    async getAccountProfile() {
      return unwrapApiResponse(
        await requestJson<ApiResponse<AccountProfile>>(`${baseUrl}/users/profile`),
        '계정 프로필을 불러오지 못했습니다.',
      );
    },
    async updateAccountProfile(data) {
      return unwrapApiResponse(
        await requestJson<ApiResponse<AccountProfile>>(`${baseUrl}/users/profile`, {
          method: 'PUT',
          body: data,
        }),
        '계정 프로필을 저장하지 못했습니다.',
      );
    },
    async changePassword(data) {
      unwrapApiResponse(
        await requestJson<ApiResponse<{ changed: boolean }>>(`${baseUrl}/auth/change-password`, {
          method: 'POST',
          body: data,
        }),
        '비밀번호를 변경하지 못했습니다.',
      );
    },
  };
}

function toProfileForm(profile: UserProfileSurface): ProfileFormState {
  return {
    displayName: profile.user.displayName ?? '',
    avatarUrl: profile.user.avatarUrl ?? '',
    bio: profile.bio ?? '',
    coverImageUrl: profile.coverImageUrl ?? '',
    linkedinUrl: profile.linkedinUrl ?? '',
    websiteUrl: profile.websiteUrl ?? '',
  };
}

function toProfilePayload(form: ProfileFormState): UpdateProfileDto {
  return {
    displayName: form.displayName,
    avatarUrl: form.avatarUrl,
    bio: form.bio,
    coverImageUrl: form.coverImageUrl,
    linkedinUrl: form.linkedinUrl,
    websiteUrl: form.websiteUrl,
  };
}

function toAccountForm(profile: AccountProfile): AccountFormState {
  return {
    userName: profile.userName ?? '',
    email: profile.email ?? '',
    phone: profile.phone ?? '',
    departmentCode: profile.departmentCode ?? '',
    positionCode: profile.positionCode ?? '',
  };
}

function toAccountPayload(form: AccountFormState): AccountProfileUpdate {
  return {
    userName: form.userName.trim(),
    email: form.email.trim(),
    phone: form.phone.trim(),
    departmentCode: form.departmentCode.trim(),
    positionCode: form.positionCode.trim(),
  };
}

const EMPTY_PASSWORD_FORM: PasswordFormState = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
};

function getInitials(value: string): string {
  return value.trim().slice(0, 2) || '?';
}

function getSurfaceErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '다시 시도해 주세요.';
}

function getTimeAgo(dateStr: string): string {
  const now = Date.now();
  const past = new Date(dateStr).getTime();
  const diffMin = Math.floor((now - past) / 60000);
  if (diffMin < 1) return '방금 전';
  if (diffMin < 60) return `${diffMin}분 전`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}시간 전`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}일 전`;
  return new Date(dateStr).toLocaleDateString('ko-KR');
}

function isRelevantLocalEvent(detail: SsooUserSurfaceChangedDetail | undefined, profile: UserProfileSurface | null): boolean {
  if (!detail) {
    return true;
  }

  if (!detail.userId || !profile) {
    return true;
  }

  return detail.userId === profile.user.id || detail.actorUserId === profile.user.id;
}

function reconcileProfileFeedEvent(
  items: FeedItem[],
  type: string,
  payload?: { postId?: unknown; deleted?: unknown },
): FeedItem[] {
  if (type !== 'sns.feed.changed' || payload?.deleted !== true || typeof payload.postId !== 'string') return items;
  const next = items.filter(item => item.post.id !== payload.postId);
  return next.length === items.length ? items : next;
}

export function SsooUserSurfacePage({
  surface,
  userId,
  apiBaseUrl,
  eventsPath = DEFAULT_EVENTS_PATH,
  onOpenProfile,
}: SsooUserSurfacePageProps) {
  const platformAccess = usePlatformAccess();
  const profileServiceAvailable = platformAccess?.snapshot.availableServices.includes('sns') ?? true;
  const api = useMemo(() => createSsooUserSurfaceApi(apiBaseUrl), [apiBaseUrl]);
  const targetUserId = surface === 'user-profile' ? userId : null;
  const [profile, setProfile] = useState<UserProfileSurface | null>(null);
  const [feedItems, setFeedItems] = useState<FeedItem[]>([]);
  const [feedCursor, setFeedCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const feedPageCount = useRef(1);
  const [form, setForm] = useState<ProfileFormState | null>(null);
  const [accountProfile, setAccountProfile] = useState<AccountProfile | null>(null);
  const [accountForm, setAccountForm] = useState<AccountFormState | null>(null);
  const [passwordForm, setPasswordForm] = useState<PasswordFormState>(EMPTY_PASSWORD_FORM);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(surface === 'personal-settings');
  const [activePanel, setActivePanel] = useSsooWorkspaceView<'posts' | 'about'>('profileView', 'posts', ['posts', 'about'], { preservesDraft: true });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const { confirm: confirmDiscard, dialog: discardDialog } = useSsooWorkspaceConfirm();
  const [error, setError] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<unknown>(null);
  const profileRef = useRef<UserProfileSurface | null>(null);
  const refreshRef = useRef<() => Promise<void>>(async () => undefined);
  const refreshInFlightRef = useRef(false);
  const refreshQueuedRef = useRef(false);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshRevisionRef = useRef(0);
  const profileServiceRef = useRef(profileServiceAvailable);

  useSsooUnsavedChanges(Boolean((isEditing && profile && form && JSON.stringify(form) !== JSON.stringify(toProfileForm(profile))) || (accountProfile && accountForm && JSON.stringify(accountForm) !== JSON.stringify(toAccountForm(accountProfile))) || passwordForm.currentPassword || passwordForm.newPassword || passwordForm.confirmPassword), isSaving || isMutating || isChangingPassword);
  const loadMoreFeed = async () => {
    if (!profile || !feedCursor || loadingMore) return;
    const revision = refreshRevisionRef.current;
    setLoadingMore(true);
    try {
      const feed = await api.getProfileFeed(profile.user.id, feedCursor);
      if (revision !== refreshRevisionRef.current) return;
      setFeedItems(previous => [...previous, ...feed.items.filter(item => !previous.some(existing => existing.post.id === item.post.id))]);
      setFeedCursor(feed.nextCursor ?? null);
      feedPageCount.current += 1;
    } catch (cause) { setError(cause instanceof Error ? cause.message : '게시물을 더 불러오지 못했습니다.'); }
    finally { setLoadingMore(false); }
  };
  const postHref = (postId: string) => {
    const from = `/__user/profile/${targetUserId ?? 'me'}`;
    const path = `/post/${encodeURIComponent(postId)}?from=${encodeURIComponent(from)}`;
    return platformAccess?.app === 'sns' ? path : resolveCommonSearchResultHref({ sourceApp: 'sns', target: { sourceApp: 'sns', path } }) ?? path;
  };
  const invalidate = useCallback(() => {
    refreshRevisionRef.current += 1;
    api.invalidate(targetUserId, profileRef.current?.user.id, surface === 'personal-settings');
  }, [api, surface, targetUserId]);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  const refresh = useCallback(async () => {
    if (refreshInFlightRef.current) {
      refreshQueuedRef.current = true;
      return;
    }

    refreshInFlightRef.current = true;
    const revision = refreshRevisionRef.current;
    setError(null);
    setIsLoading((current) => current || !profileRef.current);

    try {
      const [profileResult, accountResult] = await Promise.allSettled([
        profileServiceAvailable ? api.getProfile(targetUserId) : Promise.resolve(null),
        surface === 'personal-settings' ? api.getAccountProfile() : Promise.resolve(null),
      ]);
      if (revision !== refreshRevisionRef.current) {
        refreshQueuedRef.current = true;
        return;
      }
      const nextProfile = profileResult.status === 'fulfilled' ? profileResult.value : null;
      const nextAccountProfile = accountResult.status === 'fulfilled' ? accountResult.value : null;
      setProfileError(profileResult.status === 'rejected' ? profileResult.reason : null);
      if (nextProfile) {
        setProfile(nextProfile);
        setForm((current) => current ?? toProfileForm(nextProfile));
      } else if (!profileServiceAvailable || (profileResult.status === 'rejected'
        && profileResult.reason instanceof SharedApiError
        && (profileResult.reason.status === 403 || ([400, 404].includes(profileResult.reason.status ?? 0) && !profileRef.current?.isOwnProfile)))) {
        setProfile(null);
        setForm(null);
        setFeedItems([]);
    setFeedCursor(null);
    feedPageCount.current = 1;
      }
      if (nextAccountProfile) {
        setAccountProfile(nextAccountProfile);
        setAccountForm((current) => current ?? toAccountForm(nextAccountProfile));
      }
      if (accountResult.status === 'rejected') throw accountResult.reason;
      if (surface !== 'personal-settings' && nextProfile) {
        let feed = await api.getProfileFeed(nextProfile.user.id);
        const items = [...feed.items];
        for (let page = 1; page < feedPageCount.current && feed.nextCursor; page++) {
          feed = await api.getProfileFeed(nextProfile.user.id, feed.nextCursor);
          items.push(...feed.items);
        }
        if (revision === refreshRevisionRef.current) {
          setFeedItems(items);
          setFeedCursor(feed.nextCursor ?? null);
        } else {
          refreshQueuedRef.current = true;
        }
      }
    } catch (nextError) {
      if (revision === refreshRevisionRef.current) {
        setError(nextError instanceof Error ? nextError.message : '유저 표면을 불러오지 못했습니다.');
      } else {
        refreshQueuedRef.current = true;
      }
    } finally {
      setIsLoading(false);
      refreshInFlightRef.current = false;
      if (refreshQueuedRef.current) {
        refreshQueuedRef.current = false;
        if (refreshTimerRef.current !== null) {
          clearTimeout(refreshTimerRef.current);
        }
        refreshTimerRef.current = setTimeout(() => {
          refreshTimerRef.current = null;
          void refreshRef.current();
        }, REFRESH_DEBOUNCE_MS);
      }
    }
  }, [api, surface, targetUserId, profileServiceAvailable]);
  refreshRef.current = refresh;

  const scheduleRefresh = useCallback(() => {
    if (refreshTimerRef.current !== null) {
      clearTimeout(refreshTimerRef.current);
    }
    refreshTimerRef.current = setTimeout(() => {
      refreshTimerRef.current = null;
      void refreshRef.current();
    }, REFRESH_DEBOUNCE_MS);
  }, []);

  useEffect(() => {
    refreshRevisionRef.current += 1;
    setProfile(null);
    setFeedItems([]);
    setFeedCursor(null);
    feedPageCount.current = 1;
    setForm(null);
    setAccountProfile(null);
    setAccountForm(null);
    setPasswordForm(EMPTY_PASSWORD_FORM);
    setPasswordNotice(null);
    setPasswordError(null);
    setSaveError(null);
    setProfileError(null);
    setIsEditing(surface === 'personal-settings');
    setIsLoading(true);
    if (refreshTimerRef.current !== null) {
      clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }
    void refreshRef.current();
  }, [api, surface, targetUserId]);

  useEffect(() => {
    if (profileServiceRef.current === profileServiceAvailable) return;
    profileServiceRef.current = profileServiceAvailable;
    invalidate();
    void refreshRef.current();
  }, [invalidate, profileServiceAvailable]);

  useEffect(() => {
    const handleFocus = () => {
      scheduleRefresh();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        scheduleRefresh();
      }
    };
    const handleLocalChange = (event: Event) => {
      const detail = event instanceof CustomEvent
        ? event.detail as SsooUserSurfaceChangedDetail | undefined
        : undefined;
      if (isRelevantLocalEvent(detail, profileRef.current)) {
        if (detail) setFeedItems(items => reconcileProfileFeedEvent(items, detail.type, detail));
        invalidate();
        scheduleRefresh();
      }
    };

    window.addEventListener('focus', handleFocus);
    window.addEventListener(SSOO_USER_SURFACE_CHANGED_EVENT, handleLocalChange);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener(SSOO_USER_SURFACE_CHANGED_EVENT, handleLocalChange);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [invalidate, scheduleRefresh]);

  useEffect(() => () => {
    if (refreshTimerRef.current !== null) {
      clearTimeout(refreshTimerRef.current);
    }
  }, []);

  useCommonNotificationEventStream('sns', {
    eventsPath,
    onDomainEvent: (event) => {
      if (event.domainEvent && SNS_USER_SURFACE_DOMAIN_EVENTS.has(event.domainEvent.type)) {
        const { type, payload } = event.domainEvent;
        setFeedItems(items => reconcileProfileFeedEvent(items, type, payload));
        invalidate();
        scheduleRefresh();
      }
    },
  });

  const saveProfile = useCallback(async () => {
    if (isSaving) return;
    if (surface === 'personal-settings' ? !accountForm : !form || Boolean(profileError) || !profileServiceAvailable) {
      return;
    }

    if (surface === 'personal-settings' && !accountForm?.userName.trim()) {
      setSaveError('이름은 필수입니다.');
      return;
    }
    if (surface === 'personal-settings' && !/^\S+@\S+\.\S+$/.test(accountForm?.email.trim() ?? '')) {
      setSaveError('올바른 이메일 형식을 입력하세요.');
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    try {
      const [profileResult, accountResult] = await Promise.allSettled([
        form && !profileError && profileServiceAvailable ? api.updateProfile(toProfilePayload(form)) : Promise.resolve(null),
        surface === 'personal-settings' && accountForm
          ? api.updateAccountProfile(toAccountPayload(accountForm))
          : Promise.resolve(null),
      ]);
      const nextProfile = profileResult.status === 'fulfilled' ? profileResult.value : null;
      const nextAccountProfile = accountResult.status === 'fulfilled' ? accountResult.value : null;
      if (nextProfile) {
        setProfile(nextProfile);
        setForm(toProfileForm(nextProfile));
      }
      if (nextAccountProfile) {
        setAccountProfile(nextAccountProfile);
        setAccountForm(toAccountForm(nextAccountProfile));
        const snapshot = readSharedAuthSnapshot();
        if (snapshot && snapshot.user && typeof snapshot.user === 'object') {
          writeSharedAuthSnapshot({
            ...snapshot,
            user: { ...snapshot.user, userName: nextAccountProfile.userName },
          });
        }
      }
      if (nextProfile) setIsEditing(surface === 'personal-settings');
      if (nextProfile || nextAccountProfile) {
        dispatchSsooUserSurfaceChanged({
          type: surface === 'personal-settings' ? 'user.settings.updated' : 'user.profile.updated',
          userId: nextProfile?.user.id ?? nextAccountProfile?.id,
        });
      }
      const failures = [
        profileResult.status === 'rejected' ? `프로필 저장 실패: ${getSurfaceErrorMessage(profileResult.reason)}` : '',
        accountResult.status === 'rejected' ? `계정 정보 저장 실패: ${getSurfaceErrorMessage(accountResult.reason)}` : '',
      ].filter(Boolean);
      if (failures.length) {
        setSaveError([nextProfile ? '프로필 저장 완료.' : '', nextAccountProfile ? '계정 정보 저장 완료.' : '', ...failures].filter(Boolean).join(' '));
      } else {
        ssooToast.success(nextProfile && nextAccountProfile ? '계정 정보와 프로필을 저장했습니다.' : nextAccountProfile ? '계정 정보를 저장했습니다.' : '프로필을 저장했습니다.');
      }
    } catch (nextError) {
      setSaveError(nextError instanceof Error ? nextError.message : '프로필을 저장하지 못했습니다.');
    } finally {
      setIsSaving(false);
    }
  }, [accountForm, api, form, surface, isSaving, profileError, profileServiceAvailable]);

  const changePassword = useCallback(async () => {
    if (isChangingPassword) return;
    if (!passwordForm.currentPassword) {
      setPasswordError('현재 비밀번호를 입력하세요.');
      return;
    }
    if (passwordForm.newPassword.length < 8
      || !/[A-Za-z]/.test(passwordForm.newPassword)
      || !/\d/.test(passwordForm.newPassword)
      || !/[!@#$%^&*]/.test(passwordForm.newPassword)) {
      setPasswordError('새 비밀번호는 8자 이상이며 영문, 숫자, 특수문자를 각각 포함해야 합니다.');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('새 비밀번호가 일치하지 않습니다.');
      return;
    }

    setIsChangingPassword(true);
    setPasswordNotice(null);
    setPasswordError(null);
    try {
      await api.changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setPasswordForm(EMPTY_PASSWORD_FORM);
      setPasswordNotice('비밀번호가 변경되었습니다. 다른 기기의 세션은 회수되었습니다.');
    } catch (nextError) {
      setPasswordError(nextError instanceof Error ? nextError.message : '비밀번호를 변경하지 못했습니다.');
    } finally {
      setIsChangingPassword(false);
    }
  }, [api, passwordForm, isChangingPassword]);

  const toggleFollow = useCallback(async () => {
    if (!profile || profileError) {
      return;
    }

    setIsMutating(true);
    setError(null);
    try {
      if (profile.followStats.isFollowing) {
        await api.unfollow(profile.user.id);
      } else {
        await api.follow(profile.user.id);
      }
      dispatchSsooUserSurfaceChanged({
        type: 'sns.follow.changed',
        userId: profile.user.id,
      });
      await refresh();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : '팔로우 상태를 변경하지 못했습니다.');
    } finally {
      setIsMutating(false);
    }
  }, [api, profile, profileError, refresh]);

  const toggleReaction = useCallback(async (item: FeedItem) => {
    setIsMutating(true);
    setError(null);
    try {
      if (item.isLiked) {
        await api.removeReaction(item.post.id);
      } else {
        await api.addReaction(item.post.id);
      }
      dispatchSsooUserSurfaceChanged({
        type: 'sns.feed.changed',
        userId: item.author.id,
        postId: item.post.id,
      });
      await refresh();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : '게시물 반응을 변경하지 못했습니다.');
    } finally {
      setIsMutating(false);
    }
  }, [api, refresh]);

  const toggleBookmark = useCallback(async (item: FeedItem) => {
    setIsMutating(true);
    setError(null);
    try {
      if (item.isBookmarked) {
        await api.removeBookmark(item.post.id);
      } else {
        await api.addBookmark(item.post.id);
      }
      dispatchSsooUserSurfaceChanged({
        type: 'sns.feed.changed',
        userId: item.author.id,
        postId: item.post.id,
      });
      await refresh();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : '저장 상태를 변경하지 못했습니다.');
    } finally {
      setIsMutating(false);
    }
  }, [api, refresh]);

  const startProfileEditing = useCallback(() => {
    if (!profile || profileError) {
      return;
    }

    setForm(toProfileForm(profile));
    setIsEditing(true);
  }, [profile, profileError]);

  const cancelProfileEditing = useCallback(async () => {
    if (!profile || isSaving) return;
    if (form && JSON.stringify(form) !== JSON.stringify(toProfileForm(profile)) && !await confirmDiscard({ title: '프로필 편집 취소', description: '저장하지 않은 프로필 기본 정보를 버릴까요?', confirmLabel: '변경 버리기', cancelLabel: '계속 편집', destructive: true })) return;
    setForm(toProfileForm(profile));
    setIsEditing(false);
  }, [profile, form, isSaving, confirmDiscard]);

  const headerIconSlots = useMemo(() => ({
    edit: <Pencil className="h-4 w-4" />,
    save: <Save className="h-4 w-4" />,
    cancel: <X className="h-4 w-4" />,
    loading: <Loader2 className="h-4 w-4 animate-spin" />,
  }), []);

  const sharedHeaderActions = useMemo<SsooSharedSurfacePageHeaderActions>(() => {
    if (surface === 'personal-settings') {
      return {
        mode: 'editor',
        saveLabel: '계정·프로필 저장',
        onSave: accountForm ? saveProfile : undefined,
        saving: isSaving,
        saveDisabled: !accountForm,
        iconSlots: headerIconSlots,
      };
    }

    if (!profile?.isOwnProfile) {
      return {};
    }

    if (isEditing) {
      return {
        mode: 'editor',
        saveLabel: '프로필 기본 정보 저장',
        cancelLabel: '편집 취소',
        onSave: form ? saveProfile : undefined,
        onCancel: cancelProfileEditing,
        saving: isMutating || isSaving,
        saveDisabled: !form || Boolean(profileError),
        iconSlots: headerIconSlots,
      };
    }

    return {
      mode: 'viewer',
      editLabel: '프로필 기본 정보 편집',
      onEdit: profileError ? undefined : startProfileEditing,
      iconSlots: headerIconSlots,
    };
  }, [
    cancelProfileEditing,
    accountForm,
    form,
    headerIconSlots,
    isEditing,
    isMutating,
    isSaving,
    profile?.isOwnProfile,
    profileError,
    saveProfile,
    startProfileEditing,
    surface,
  ]);
  useSsooSharedSurfacePageHeaderActions(sharedHeaderActions);
  const settingsHeaderActions = useMemo(() => {
    const feedback = saveError ?? error;
    return {
      ...sharedHeaderActions,
      feedbackSlot: surface === 'personal-settings' && accountProfile && accountForm && feedback
        ? <SurfaceError message={feedback} />
        : null,
    };
  }, [sharedHeaderActions, surface, accountProfile, accountForm, saveError, error]);
  const hasSettingsHeader = useSsooSettingsPageHeaderActions(settingsHeaderActions);

  if (isLoading && (surface === 'personal-settings' ? !accountProfile : !profile)) {
    return (
      <div className="flex min-h-[360px] items-center justify-center rounded-lg border border-ssoo-content-border bg-card text-body-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        유저 표면을 불러오는 중...
      </div>
    );
  }

  const profileStatus = profileError instanceof SharedApiError ? profileError.status : undefined;
  const invalidProfileTarget = profileServiceAvailable && surface === 'user-profile' && profileStatus === 400;
  const missingProfileTarget = profileServiceAvailable && profileStatus === 404;
  const profileAccessDenied = !profileServiceAvailable || profileStatus === 403;
  const profileUnavailable = <SsooErrorPanel
    error={profileError}
    kind={!profileServiceAvailable ? 'forbidden' : profileError ? undefined : 'not-found'}
    title={invalidProfileTarget ? '프로필 주소를 확인해 주세요' : missingProfileTarget ? '프로필을 찾을 수 없습니다' : profileAccessDenied ? '프로필 이용 권한이 필요합니다' : '프로필을 불러오지 못했습니다'}
    description={invalidProfileTarget ? '사용자 주소가 올바르지 않습니다. 주소를 확인하거나 홈에서 사용자를 다시 선택해 주세요.' : missingProfileTarget ? '요청한 프로필을 찾을 수 없습니다. 주소를 확인하거나 홈에서 사용자를 다시 선택해 주세요.' : !profileServiceAvailable ? '프로필 소개와 게시물은 협업 서비스(SNS) 이용 권한을 확인한 후 사용할 수 있습니다.' : undefined}
    onRetry={async () => { await platformAccess?.refresh(); invalidate(); await refresh(); }}
    actions={profileAccessDenied ? [{ label: '서비스 이용 확인 (Admin)', href: getPlatformAccessHref(PLATFORM_ACCESS_PATHS.services) }] : undefined}
  />;

  if (surface === 'personal-settings' && (!accountProfile || !accountForm)) {
    return (
      <SsooErrorPanel error={error} title="계정 정보를 불러오지 못했습니다" onRetry={refresh} />
    );
  }

  if (surface === 'personal-settings') {
    return (
      <UserSettingsSurface
        form={form}
        profileUnavailable={!profileServiceAvailable || profileError || !profile || !form ? profileUnavailable : null}
        accountProfile={accountProfile!}
        accountForm={accountForm!}
        passwordForm={passwordForm}
        passwordNotice={passwordNotice}
        passwordError={passwordError}
        isSaving={isSaving}
        isChangingPassword={isChangingPassword}
        error={hasSettingsHeader ? null : saveError ?? error}
        onChange={setForm}
        onAccountChange={setAccountForm}
        onPasswordChange={setPasswordForm}
        onChangePassword={() => void changePassword()}
      />
    );
  }

  if (!profile || !form || !profileServiceAvailable) return profileUnavailable;

  return (
    <>{discardDialog}{profileError ? profileUnavailable : null}<UserProfileSurfaceView
      profile={profile}
      form={form}
      aboutSlot={profile.isOwnProfile ? <ProfileExpertise key={profile.user.id} profile={profile} apiBaseUrl={apiBaseUrl} loadError={profileError} onChanged={async () => { invalidate(); await refresh(); }} /> : undefined}
      feedItems={feedItems}
      postHref={postHref}
      feedFooter={feedCursor ? <Button variant="outline" disabled={loadingMore || Boolean(profileError)} onClick={() => void loadMoreFeed()}>{loadingMore ? '불러오는 중…' : '게시물 더 보기'}</Button> : null}
      isEditing={isEditing}
      isMutating={isMutating || isSaving || Boolean(profileError)}
      error={saveError ?? error}
      activePanel={activePanel}
      onRefresh={!saveError && !profileError ? async () => { invalidate(); await refresh(); } : undefined}
      onPanelChange={setActivePanel}
      onChange={setForm}
      onToggleFollow={toggleFollow}
      onToggleReaction={toggleReaction}
      onToggleBookmark={toggleBookmark}
      onOpenProfile={onOpenProfile}
    /></>
  );
}

function UserSettingsSurface({
  form,
  profileUnavailable,
  accountProfile,
  accountForm,
  passwordForm,
  passwordNotice,
  passwordError,
  isSaving,
  isChangingPassword,
  error,
  onChange,
  onAccountChange,
  onPasswordChange,
  onChangePassword,
}: {
  form: ProfileFormState | null;
  profileUnavailable: ReactNode;
  accountProfile: AccountProfile;
  accountForm: AccountFormState;
  passwordForm: PasswordFormState;
  passwordNotice: string | null;
  passwordError: string | null;
  isSaving: boolean;
  isChangingPassword: boolean;
  error: string | null;
  onChange: (next: ProfileFormState) => void;
  onAccountChange: (next: AccountFormState) => void;
  onPasswordChange: (next: PasswordFormState) => void;
  onChangePassword: () => void;
}) {
  const passwordFeedbackRef = useRef<HTMLDivElement>(null);
  const profileIntroLabelId = useId();
  useEffect(() => {
    if (passwordError || passwordNotice) {
      passwordFeedbackRef.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [passwordError, passwordNotice]);

  return (
    <SsooWorkspaceSection layout="scroll" aria-label="개인 설정 내용">
    <fieldset disabled={isSaving} className="min-w-0 space-y-4">

      {error ? <SurfaceError message={error} /> : null}

      <div id="ssoo-user-settings-account" className="scroll-mt-4 rounded-lg border border-ssoo-content-border bg-card p-4" data-testid="account-profile-settings">
        <h2 className="text-body-md font-semibold text-ssoo-content-strong">계정 프로필</h2>
        <p className="mt-1 text-caption text-muted-foreground">로그인 ID {accountProfile.loginId} · 시스템 역할 {accountProfile.roleCode}</p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <TextField label="이름" value={accountForm.userName} onChange={(value) => onAccountChange({ ...accountForm, userName: value })} />
          <TextField label="부서" value={accountForm.departmentCode} onChange={(value) => onAccountChange({ ...accountForm, departmentCode: value })} />
          <TextField label="직책" value={accountForm.positionCode} onChange={(value) => onAccountChange({ ...accountForm, positionCode: value })} />
          <TextField label="전화번호" value={accountForm.phone} onChange={(value) => onAccountChange({ ...accountForm, phone: value })} />
          <div className="md:col-span-2">
            <TextField label="이메일" value={accountForm.email} onChange={(value) => onAccountChange({ ...accountForm, email: value })} />
          </div>
        </div>
      </div>

      {!form ? <div id="ssoo-user-settings-basic"><div id="ssoo-user-settings-profile-intro" />{profileUnavailable}</div> : <>
      {profileUnavailable}
      <fieldset disabled={Boolean(profileUnavailable)} className="min-w-0 space-y-4">
      <div className="rounded-lg border border-ssoo-content-border bg-card p-4">
        <div id="ssoo-user-settings-basic" className="scroll-mt-4" />
        <h2 className="text-body-md font-semibold text-ssoo-content-strong">기본 정보</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <TextField label="표시 이름" value={form.displayName} onChange={(value) => onChange({ ...form, displayName: value })} />
          <TextField label="아바타 이미지 URL" value={form.avatarUrl} onChange={(value) => onChange({ ...form, avatarUrl: value })} />
          <TextField label="커버 이미지 URL" value={form.coverImageUrl} onChange={(value) => onChange({ ...form, coverImageUrl: value })} />
          <TextField label="웹사이트 URL" value={form.websiteUrl} onChange={(value) => onChange({ ...form, websiteUrl: value })} />
          <TextField label="LinkedIn URL" value={form.linkedinUrl} onChange={(value) => onChange({ ...form, linkedinUrl: value })} />
        </div>
      </div>

      <div className="rounded-lg border border-ssoo-content-border bg-card p-4">
        <div id="ssoo-user-settings-profile-intro" className="scroll-mt-4" />
        <h2 id={profileIntroLabelId} className="text-body-md font-semibold text-ssoo-content-strong">프로필 소개</h2>
        <Textarea
          aria-labelledby={profileIntroLabelId}
          value={form.bio}
          onChange={(event) => onChange({ ...form, bio: event.target.value })}
          className="mt-3 min-h-28 w-full rounded-md border border-ssoo-content-border px-3 py-2 text-body-sm outline-none transition focus:border-transparent focus:ring-2 focus:ring-ssoo-primary"
        />
      </div>
      </fieldset></>}

      <section id="ssoo-user-settings-password" aria-label="비밀번호 변경" data-ssoo-credential-region="password-change" className="scroll-mt-4 rounded-lg border border-ssoo-content-border bg-card p-4" data-testid="change-password-settings">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-ssoo-primary" />
          <h2 className="text-body-md font-semibold text-ssoo-content-strong">비밀번호 변경</h2>
        </div>
        <p className="mt-1 text-caption text-muted-foreground">현재 비밀번호를 확인한 뒤 새 비밀번호로 변경합니다.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <label className="block" htmlFor="account-current-password"><span className="text-caption font-medium text-muted-foreground">현재 비밀번호</span><Input disabled={isChangingPassword} id="account-current-password" name="current-password" type="password" autoComplete="current-password" data-ssoo-input-intent="credential-current-password" value={passwordForm.currentPassword} onChange={(event) => onPasswordChange({ ...passwordForm, currentPassword: event.target.value })} data-testid="current-password" className="mt-1" /></label>
          <label className="block" htmlFor="account-new-password"><span className="text-caption font-medium text-muted-foreground">새 비밀번호</span><Input disabled={isChangingPassword} id="account-new-password" name="new-password" type="password" autoComplete="new-password" data-ssoo-input-intent="credential-new-password" value={passwordForm.newPassword} onChange={(event) => onPasswordChange({ ...passwordForm, newPassword: event.target.value })} data-testid="new-password" className="mt-1" /></label>
          <label className="block" htmlFor="account-confirm-password"><span className="text-caption font-medium text-muted-foreground">새 비밀번호 확인</span><Input disabled={isChangingPassword} id="account-confirm-password" name="confirm-new-password" type="password" autoComplete="new-password" data-ssoo-input-intent="credential-confirm-password" value={passwordForm.confirmPassword} onChange={(event) => onPasswordChange({ ...passwordForm, confirmPassword: event.target.value })} data-testid="confirm-password" className="mt-1" /></label>
        </div>
        <div ref={passwordFeedbackRef}>
        {passwordError ? <SsooErrorNotice message={passwordError} className="mt-3" /> : null}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          {passwordNotice ? <p className="text-body-sm text-ssoo-success">{passwordNotice}</p> : <span />}
          <Button type="button" onClick={onChangePassword} disabled={isChangingPassword} data-testid="change-password-submit">
            {isChangingPassword ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <KeyRound className="mr-2 h-4 w-4" />}
            비밀번호 변경
          </Button>
        </div>
        </div>
      </section>
    </fieldset>
    </SsooWorkspaceSection>
  );
}

function UserProfileSurfaceView({
  profile,
  form,
  feedItems,
  postHref,
  feedFooter,
  aboutSlot,
  isEditing,
  isMutating,
  error,
  onRefresh,
  activePanel,
  onPanelChange,
  onChange,
  onToggleFollow,
  onToggleReaction,
  onToggleBookmark,
  onOpenProfile,
}: {
  profile: UserProfileSurface;
  form: ProfileFormState;
  feedItems: FeedItem[];
  postHref: (id: string) => string;
  feedFooter: ReactNode;
  aboutSlot?: ReactNode;
  isEditing: boolean;
  isMutating: boolean;
  error: string | null;
  onRefresh?: () => Promise<void>;
  activePanel: 'posts' | 'about';
  onPanelChange: (panel: 'posts' | 'about') => void;
  onChange: (next: ProfileFormState) => void;
  onToggleFollow: () => void;
  onToggleReaction: (item: FeedItem) => void;
  onToggleBookmark: (item: FeedItem) => void;
  onOpenProfile?: (userId: string) => void;
}) {
  const displayName = profile.user.displayName || profile.user.userName;

  const viewPanelId = useId();
  return (
    <div className="space-y-4">
      {error ? <SurfaceError message={error} onRefresh={onRefresh} /> : null}

      <div className="overflow-hidden rounded-lg border border-ssoo-content-border bg-card">
        <div
          className={`h-36 bg-cover bg-center ${profile.coverImageUrl ? '' : 'bg-ssoo-primary'}`}
          style={profile.coverImageUrl ? { backgroundImage: `url(${profile.coverImageUrl})` } : undefined}
        />
        <div className="relative space-y-4 p-4 pt-0">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end">
              <div className="-mt-12 flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full border-4 border-primary-foreground bg-ssoo-primary text-2xl font-semibold text-primary-foreground shadow-lg">
                {profile.user.avatarUrl ? (
                  <img src={profile.user.avatarUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  getInitials(displayName)
                )}
              </div>
              <div className="min-w-0 pb-1">
                {isEditing ? (
                  <fieldset disabled={isMutating} className="min-w-0 space-y-2">
                    <SsooField label="표시 이름"><TextInput value={form.displayName} placeholder={profile.user.userName} onChange={(value) => onChange({ ...form, displayName: value })} /></SsooField>
                    <SsooField label="프로필 이미지 URL"><TextInput value={form.avatarUrl} placeholder="아바타 이미지 URL" onChange={(value) => onChange({ ...form, avatarUrl: value })} /></SsooField>
                  </fieldset>
                ) : (
                  <>
                    <h2 className="truncate text-heading-sm font-semibold text-ssoo-content-strong">{displayName}</h2>
                    <p className="text-body-sm text-muted-foreground">{profile.user.userName}</p>
                  </>
                )}
                {(profile.user.positionCode || profile.user.departmentCode) ? (
                  <p className="mt-1 flex items-center gap-1 text-body-sm text-muted-foreground">
                    <Briefcase className="h-3.5 w-3.5" />
                    {[profile.user.positionCode, profile.user.departmentCode].filter(Boolean).join(' · ')}
                  </p>
                ) : null}
              </div>
            </div>

            {!profile.isOwnProfile ? (
              <div className="flex flex-wrap gap-2">
                <SurfaceButton
                  variant={profile.followStats.isFollowing ? 'outline' : 'default'}
                  disabled={isMutating}
                  onClick={onToggleFollow}
                >
                  {profile.followStats.isFollowing ? <UserMinus className="mr-1.5 h-4 w-4" /> : <UserPlus className="mr-1.5 h-4 w-4" />}
                  {profile.followStats.isFollowing ? '팔로우 해제' : '팔로우'}
                </SurfaceButton>
              </div>
            ) : null}
          </div>

          {isEditing ? (
            <fieldset disabled={isMutating} className="grid gap-3 md:grid-cols-2">
              <div className="md:col-span-2"><SsooField label="프로필 소개">
                <Textarea
                  value={form.bio}
                  onChange={(event) => onChange({ ...form, bio: event.target.value })}
                  placeholder="프로필 소개"
                  className="min-h-24 w-full rounded-md border border-ssoo-content-border px-3 py-2 text-body-sm outline-none transition focus:border-transparent focus:ring-2 focus:ring-ssoo-primary"
                /></SsooField>
              </div>
              <SsooField label="커버 이미지 URL"><TextInput value={form.coverImageUrl} placeholder="커버 이미지 URL" onChange={(value) => onChange({ ...form, coverImageUrl: value })} /></SsooField>
              <SsooField label="LinkedIn URL"><TextInput value={form.linkedinUrl} placeholder="LinkedIn URL" onChange={(value) => onChange({ ...form, linkedinUrl: value })} /></SsooField>
              <SsooField label="웹사이트 URL"><TextInput value={form.websiteUrl} placeholder="웹사이트 URL" onChange={(value) => onChange({ ...form, websiteUrl: value })} /></SsooField>
            </fieldset>
          ) : profile.bio ? (
            <p className="whitespace-pre-wrap text-body-sm text-ssoo-content">{profile.bio}</p>
          ) : null}

          <div className="flex flex-wrap items-center gap-3 border-t border-ssoo-content-border pt-3 text-body-sm text-muted-foreground">
            <span><strong className="text-ssoo-content-strong">{profile.followStats.followersCount}</strong> 팔로워</span>
            <span><strong className="text-ssoo-content-strong">{profile.followStats.followingCount}</strong> 팔로잉</span>
            {profile.user.email ? <span className="flex items-center gap-1"><Mail className="h-3.5 w-3.5" />{profile.user.email}</span> : null}
            {profile.websiteUrl ? <ExternalLink href={profile.websiteUrl} icon={<Globe className="h-3.5 w-3.5" />}>웹사이트</ExternalLink> : null}
            {profile.linkedinUrl ? <ExternalLink href={profile.linkedinUrl} icon={<Linkedin className="h-3.5 w-3.5" />}>LinkedIn</ExternalLink> : null}
          </div>
        </div>
      </div>

      <SsooViewTabs ariaLabel="프로필 보기" panelId={viewPanelId} items={[{ id: 'posts', label: '게시물' }, { id: 'about', label: '소개' }]} activeItemId={activePanel} onItemSelect={item => onPanelChange(item.id as 'posts' | 'about')} />
      <div id={viewPanelId} role="tabpanel" aria-label={activePanel === 'posts' ? '게시물' : '소개'}>

      <div hidden={activePanel !== 'posts'} className="space-y-3">
          {feedItems.length === 0 ? (
            <div className="rounded-lg border border-dashed border-ssoo-content-border bg-card p-8 text-center text-body-sm text-muted-foreground">
              표시할 게시물이 없습니다.
            </div>
          ) : feedItems.map((item) => (
            <FeedCard
              key={item.post.id}
              item={item}
              href={postHref(item.post.id)}
              isMutating={isMutating}
              onOpenProfile={onOpenProfile}
              onToggleReaction={onToggleReaction}
              onToggleBookmark={onToggleBookmark}
            />
          ))}
          {feedFooter}
      </div>
      <div hidden={activePanel !== 'about'}>{aboutSlot ?? <AboutPanel profile={profile} />}</div>
      </div>
    </div>
  );
}

function AboutPanel({ profile }: { profile: UserProfileSurface }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-lg border border-ssoo-content-border bg-card p-4">
        <h2 className="text-body-md font-semibold text-ssoo-content-strong">스킬</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {profile.skills.length === 0 ? (
            <p className="text-body-sm text-muted-foreground">등록된 스킬이 없습니다.</p>
          ) : profile.skills.map((skill) => (
            <span key={skill.id} className="rounded-full border border-ssoo-content-border px-2.5 py-1 text-caption text-ssoo-content">
              {skill.skillName} · Lv.{skill.proficiencyLevel}
            </span>
          ))}
        </div>
      </div>

      <div className="rounded-lg border border-ssoo-content-border bg-card p-4">
        <h2 className="text-body-md font-semibold text-ssoo-content-strong">경력/프로젝트</h2>
        <div className="mt-3 space-y-3">
          {profile.careers.length === 0 ? (
            <p className="text-body-sm text-muted-foreground">등록된 경력이 없습니다.</p>
          ) : profile.careers.map((career) => (
            <div key={career.id} className="rounded-md border border-ssoo-content-border p-3">
              <p className="text-body-sm font-medium text-ssoo-content-strong">{career.projectName}</p>
              <p className="text-caption text-muted-foreground">{career.roleName}{career.companyName ? ` · ${career.companyName}` : ''}</p>
              {career.description ? <p className="mt-2 text-body-sm text-ssoo-content">{career.description}</p> : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function FeedCard({
  item,
  href,
  isMutating,
  onOpenProfile,
  onToggleReaction,
  onToggleBookmark,
}: {
  item: FeedItem;
  href: string;
  isMutating: boolean;
  onOpenProfile?: (userId: string) => void;
  onToggleReaction: (item: FeedItem) => void;
  onToggleBookmark: (item: FeedItem) => void;
}) {
  const authorName = item.author.displayName || item.author.userName;

  return (
    <SsooWorkspaceSection as="article" surface="panel">
      <div className="flex items-start gap-3">
        <Button variant="plain" size="plain"
          type="button"
          className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-ssoo-primary text-body-sm font-semibold text-primary-foreground"
          onClick={() => onOpenProfile?.(item.author.id)}
        >
          {item.author.avatarUrl ? <img src={item.author.avatarUrl} alt="" className="h-full w-full object-cover" /> : getInitials(authorName)}
        </Button>
        <div className="min-w-0 flex-1">
          <Button variant="plain" size="plain"
            type="button"
            className="max-w-full truncate text-left text-body-sm font-semibold text-ssoo-content-strong hover:text-ssoo-primary hover:underline"
            onClick={() => onOpenProfile?.(item.author.id)}
          >
            {authorName}
          </Button>
          <p className="text-caption text-muted-foreground">{getTimeAgo(item.post.createdAt)}</p>
        </div>
      </div>

      {item.post.title ? <h3 className="mt-3 text-body-md font-semibold text-ssoo-content-strong">{item.post.title}</h3> : null}
      <p className="mt-2 whitespace-pre-wrap text-body-sm text-ssoo-content">{item.post.content}</p>

      {item.tags.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-1">
          {item.tags.map((tag) => (
            <span key={tag} className="rounded-full bg-ssoo-content-bg px-2 py-0.5 text-caption text-muted-foreground">#{tag}</span>
          ))}
        </div>
      ) : null}

      <Button asChild variant="outline" size="sm"><a href={href}>SNS에서 게시물 보기</a></Button>
      {item.post.attachments?.length ? <p className="text-sm text-muted-foreground">첨부 이미지 {item.post.attachments.length}개 · 게시물 상세에서 열람</p> : null}
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-ssoo-content-border pt-2">
        <Button variant="plain" size="plain"
          type="button"
          disabled={isMutating}
          className={`inline-flex h-control-h-sm items-center rounded-md px-2 text-caption transition-colors ${item.isLiked ? 'ssoo-tone-danger' : 'text-muted-foreground hover:bg-ssoo-content-bg'}`}
          onClick={() => onToggleReaction(item)}
        >
          <Heart className={`mr-1 h-3.5 w-3.5 ${item.isLiked ? 'fill-current' : ''}`} />
          좋아요 {item.reactionCount}
        </Button>
        <Button variant="plain" size="plain"
          type="button"
          disabled={isMutating}
          className={`inline-flex h-control-h-sm items-center rounded-md px-2 text-caption transition-colors ${item.isBookmarked ? 'text-ssoo-primary' : 'text-muted-foreground hover:bg-ssoo-content-bg'}`}
          onClick={() => onToggleBookmark(item)}
        >
          <Bookmark className={`mr-1 h-3.5 w-3.5 ${item.isBookmarked ? 'fill-current' : ''}`} />
          저장
        </Button>
        <Button asChild variant="outline" size="sm"><a href={href}>댓글 {item.commentCount} · 공유</a></Button>
      </div>
    </SsooWorkspaceSection>
  );
}

function TextField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="text-caption font-medium text-muted-foreground">{label}</span>
      <TextInput value={value} onChange={onChange} />
    </label>
  );
}

function TextInput({
  value,
  placeholder,
  onChange,
}: {
  value: string;
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  return (
    <Input
      value={value}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      className="mt-1 h-control-h w-full rounded-md border border-ssoo-content-border px-3 text-body-sm outline-none transition focus:border-transparent focus:ring-2 focus:ring-ssoo-primary"
    />
  );
}

function SurfaceButton({
  children,
  variant = 'default',
  disabled,
  onClick,
}: {
  children: ReactNode;
  variant?: 'default' | 'outline';
  disabled?: boolean;
  onClick: () => void;
}) {
  const classes = variant === 'outline'
    ? 'border border-ssoo-content-border bg-card text-ssoo-content hover:bg-ssoo-content-bg'
    : 'bg-ssoo-primary text-primary-foreground hover:bg-ssoo-primary-hover';

  return (
    <Button variant="plain" size="plain"
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-control-h items-center rounded-md px-3 text-body-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${classes}`}
    >
      {children}
    </Button>
  );
}

function ExternalLink({
  href,
  icon,
  children,
}: {
  href: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:text-ssoo-primary hover:underline">
      {icon}
      {children}
    </a>
  );
}

function SurfaceError({ message, onRefresh }: { message: string; onRefresh?: () => Promise<void> }) {
  return (
    <SsooErrorNotice message={message} actions={onRefresh ? [{ label: '프로필 다시 조회', onClick: onRefresh }] : undefined} />
  );
}
