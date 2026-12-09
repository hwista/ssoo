'use client';
import {
  SsooWorkspaceDialogHeader as DialogHeader,
  SsooWorkspaceDialogBody,
  SsooWorkspaceDialogFooter as DialogFooter,
  SsooWorkspaceDialogForm,
  SsooField,
  SsooFormGrid,
  SsooFormRegion,
  SsooErrorNotice,
  SsooEntityPickerField,
  SsooWorkspaceSection,
  SsooWorkspaceDialogContent,
  useSsooUnsavedChanges,
  useSsooWorkspaceConfirm,
  useSsooEditorExit,
} from '@ssoo/web-shell';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { UserCareer, UserProfileSurface } from '@ssoo/types/sns';
import { Button, Input, Textarea, Dialog, DialogTitle, DialogDescription } from '@ssoo/web-ui';
import { createSharedAxiosApiClient } from './axios-api-client';
import { getCommonSearchApiBaseUrl } from './search-routing';

interface Skill { id: string; skillName: string }
interface CareerDraft { projectName: string; roleName: string; companyName: string; startDate: string; endDate: string; description: string }
const blankCareer: CareerDraft = { projectName: '', roleName: '', companyName: '', startDate: '', endDate: '', description: '' };

/** The shared personal profile owns its editors; all writes stay in the SNS profile APIs. */
export function ProfileExpertise({ profile, apiBaseUrl, onChanged, loadError }: { profile: UserProfileSurface; apiBaseUrl?: string; onChanged: () => Promise<void>; loadError?: unknown }) {
  const api = useMemo(() => createSharedAxiosApiClient({ baseURL: getCommonSearchApiBaseUrl(apiBaseUrl) }), [apiBaseUrl]);
  const skillOwner = useMemo(() => ({ api, profileId: profile.user.id }), [api, profile.user.id]);
  const latestSkillOwner = useRef({ owner: skillOwner, generation: 0 });
  if (latestSkillOwner.current.owner !== skillOwner) latestSkillOwner.current = { owner: skillOwner, generation: latestSkillOwner.current.generation + 1 };
  type SkillRead = { owner: typeof skillOwner; skills: Skill[]; error: unknown; loading: boolean };
  const [skillRead, setSkillRead] = useState<SkillRead | null>(null);
  const latestSkillRead = useRef<SkillRead | null>(null);
  const skillRequest = useRef<{ owner: typeof skillOwner; controller: AbortController } | null>(null);
  const ownedSkills = useRef(profile.skills);
  ownedSkills.current = profile.skills;
  const ownsSkillRead = skillRead?.owner === skillOwner;
  const skills = ownsSkillRead ? skillRead.skills : [];
  const skillReadError = ownsSkillRead ? skillRead.error : null;
  const loading = !ownsSkillRead || skillRead.loading;
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const mutationBlocked = busy || Boolean(loadError);
  const working = useRef(false);
  const currentTarget = useRef({ id: profile.user.id, loadError, active: true });
  currentTarget.current = { ...currentTarget.current, id: profile.user.id, loadError };
  useEffect(() => {
    currentTarget.current.active = true;
    return () => { currentTarget.current.active = false; };
  }, []);
  const [skillId, setSkillId] = useState('');
  const [skillSelection, setSkillSelection] = useState<{ owner: typeof skillOwner; skill: Skill } | null>(null);
  const [skillChoiceError, setSkillChoiceError] = useState('');
  const skillTrigger = useRef<HTMLButtonElement>(null);
  const [skillPickerState, setSkillPickerState] = useState<{ owner: typeof skillOwner; open: boolean; query: string; applied: string; page: number } | null>(null);
  const skillPicker = skillPickerState?.owner === skillOwner ? skillPickerState : { owner: skillOwner, open: false, query: '', applied: '', page: 1 };
  const availableSkills = skills.filter(skill => !profile.skills.some(owned => owned.skillId === skill.id));
  const search = skillPicker.applied.trim().toLocaleLowerCase();
  const filteredSkills = search ? availableSkills.filter(skill => `${skill.skillName} ${skill.id}`.toLocaleLowerCase().includes(search)) : availableSkills;
  const skillPage = Math.min(skillPicker.page, Math.max(1, Math.ceil(filteredSkills.length / 20)));
  const selectedSkill = skills.find(skill => skill.id === skillId) ?? (skillSelection?.owner === skillOwner && skillSelection.skill.id === skillId ? skillSelection.skill : null);
  const selectableSkill = !loading && !skillReadError && availableSkills.some(skill => skill.id === skillId);
  const [level, setLevel] = useState(1);
  const [years, setYears] = useState(0);
  const [addingSkill, setAddingSkill] = useState(false);
  const [career, setCareer] = useState<{ id?: string; draft: CareerDraft; baseline: CareerDraft } | null>(null);
  const [notice, setNotice] = useState('');
  const { confirm, dialog } = useSsooWorkspaceConfirm();
  const careerDirty = Boolean(career && JSON.stringify(career.draft) !== JSON.stringify(career.baseline));
  useSsooUnsavedChanges(Boolean(skillId) || careerDirty || level !== 1 || years !== 0, busy);
  const careerExit = useSsooEditorExit({
    scopeKey: career ? `${profile.user.id}:career:${career.id ?? 'new'}` : null,
    dirty: careerDirty,
    busy,
    confirmation: { title: '경력 변경 폐기', description: '입력한 경력 변경을 버리고 닫을까요?', confirmLabel: '변경 버리고 닫기', cancelLabel: '계속 편집', destructive: true },
  });
  const closeCareer = () => careerExit.requestExit(() => setCareer(null));
  const loadSkills = useCallback(async () => {
    if (!currentTarget.current.active || latestSkillOwner.current.owner !== skillOwner) return;
    skillRequest.current?.controller.abort();
    const request = { owner: skillOwner, controller: new AbortController() };
    skillRequest.current = request;
    const previous = latestSkillRead.current;
    const next: SkillRead = { owner: skillOwner, skills: previous?.owner === skillOwner ? previous.skills : [], error: null, loading: true };
    latestSkillRead.current = next; setSkillRead(next); setError(null);
    const owns = () => currentTarget.current.active && latestSkillOwner.current.owner === skillOwner && skillRequest.current === request && !request.controller.signal.aborted;
    try {
      const response = await api.get<{ data: Skill[] }>('/sns/skills', { signal: request.controller.signal });
      if (!owns()) return;
      const result: SkillRead = { owner: skillOwner, skills: response.data.data, error: null, loading: false };
      latestSkillRead.current = result; setSkillRead(result);
    } catch (cause) {
      if (!owns()) return;
      const result: SkillRead = { ...next, error: cause, loading: false };
      latestSkillRead.current = result; setSkillRead(result);
    }
  }, [api, skillOwner]);
  useEffect(() => {
    void loadSkills();
    return () => {
      if (skillRequest.current?.owner === skillOwner) {
        skillRequest.current.controller.abort();
        skillRequest.current = null;
      }
    };
  }, [loadSkills, skillOwner]);
  const eligibleSkill = (id: string) => {
    const read = latestSkillRead.current;
    if (working.current || !currentTarget.current.active || currentTarget.current.id !== profile.user.id || currentTarget.current.loadError
      || latestSkillOwner.current.owner !== skillOwner || read?.owner !== skillOwner || read.loading || read.error
      || ownedSkills.current.some(owned => owned.skillId === id)) return undefined;
    return read.skills.find(skill => skill.id === id);
  };
  const change = async (run: () => Promise<unknown>, done: () => void) => {
    const canChange = () => currentTarget.current.active && currentTarget.current.id === profile.user.id && !currentTarget.current.loadError;
    if (working.current || !canChange()) return;
    working.current = true; setBusy(true); setError(null);
    try {
      await run();
      if (!currentTarget.current.active || currentTarget.current.id !== profile.user.id) return;
      done(); setNotice('프로필에 반영했습니다.'); await onChanged();
    }
    catch (cause) { setError(cause); }
    finally { working.current = false; setBusy(false); }
  };
  const editCareer = (item: UserCareer) => {
    const baseline = { projectName: item.projectName, roleName: item.roleName, companyName: item.companyName ?? '', description: item.description ?? '', startDate: item.startDate.slice(0, 10), endDate: item.endDate?.slice(0, 10) ?? '' };
    setCareer({ id: item.id, draft: { ...baseline }, baseline });
  };
  return <div className="space-y-4">{dialog}{careerExit.dialog}{notice ? <p role="status">{notice}</p> : null}{(error || (skillReadError && !skillPicker.open)) && !career ? <SsooErrorNotice error={error ?? skillReadError} actions={[{ label: '목록 다시 불러오기', onClick: () => void loadSkills() }]} /> : null}
    <SsooWorkspaceSection title="보유 기술" surface="panel" actions={<Button size="sm" variant="outline" onClick={() => { if (!addingSkill) void loadSkills(); setSkillPickerState(null); setAddingSkill(value => !value); }}>{addingSkill ? '추가 영역 접기' : '보유 기술 추가'}</Button>}>
      {profile.skills.length ? profile.skills.map(skill => <div key={skill.id} className="flex flex-wrap items-center justify-between gap-2"><p>{skill.skillName} · Lv.{skill.proficiencyLevel} · {skill.yearsOfExperience}년</p><Button size="sm" variant="outline" disabled={mutationBlocked} onClick={async () => { if (await confirm({ title: '보유 기술 제거', description: `${skill.skillName}을 내 보유 기술에서 제거할까요?`, confirmLabel: '보유 기술 제거', destructive: true })) void change(() => api.delete(`/sns/profiles/me/skills/${skill.skillId}`), () => {}); }}>보유 기술 제거</Button></div>) : <p className="text-sm text-muted-foreground">등록된 스킬이 없습니다.</p>}
      {addingSkill ? <form className="space-y-3" onSubmit={event => {
        event.preventDefault();
        if (working.current || mutationBlocked) return;
        if (!eligibleSkill(skillId)) {
          setSkillChoiceError(skillId ? '추가할 수 있는 기술인지 다시 확인해 주세요.' : '기술을 선택해 주세요.');
          skillTrigger.current?.focus();
          return;
        }
        void change(() => api.post('/sns/profiles/me/skills', { skillId, proficiencyLevel: level, yearsOfExperience: years }), () => { setSkillId(''); setSkillSelection(null); setSkillChoiceError(''); setSkillPickerState(null); setLevel(1); setYears(0); setAddingSkill(false); });
      }}>
        <SsooFormGrid columns={3}>
        <SsooEntityPickerField label="기술" required allowClearWhenRequired triggerRef={skillTrigger}
          scopeKey={`profile:${profile.user.id}:skill:${latestSkillOwner.current.generation}`} open={skillPicker.open}
          onOpenChange={open => setSkillPickerState({ owner: skillOwner, open, query: '', applied: '', page: 1 })}
          query={skillPicker.query} onQueryChange={query => setSkillPickerState({ ...skillPicker, query })}
          onSearch={applied => setSkillPickerState({ ...skillPicker, applied, page: 1 })} disabled={mutationBlocked}
          selection={skillId ? { key: skillId, title: selectedSkill?.skillName ?? `기술 #${skillId}` } : null}
          error={skillChoiceError || (skillId && !loading && !skillReadError && !selectableSkill ? '선택한 기술을 현재 후보에서 확인할 수 없습니다. 다시 선택해 주세요.' : undefined)}
          hint={!skillPicker.open && loading ? '기술 불러오는 중…' : undefined}
          onSelect={skill => {
            const candidate = eligibleSkill(skill.id);
            if (!candidate) { setSkillChoiceError('추가할 수 있는 기술인지 다시 확인해 주세요.'); return false; }
            setSkillId(candidate.id); setSkillSelection({ owner: skillOwner, skill: candidate }); setSkillChoiceError('');
          }}
          onClear={loading ? undefined : () => {
            if (working.current || currentTarget.current.loadError || latestSkillOwner.current.owner !== skillOwner || latestSkillRead.current?.loading) return false;
            setSkillId(''); setSkillSelection(null); setSkillChoiceError('');
          }}
          picker={{ items: filteredSkills.slice((skillPage - 1) * 20, skillPage * 20), itemKey: skill => skill.id,
            columnLabels: { title: '기술명' }, describe: skill => ({ title: skill.skillName, selectLabel: `${skill.skillName} 기술 ${skill.id} 선택` }),
            loading, loadingMessage: '기술 불러오는 중…', error: skillReadError,
            errorActions: [{ label: '목록 다시 불러오기', onClick: () => void loadSkills() }],
            empty: { message: availableSkills.length ? '검색 결과가 없습니다.' : '추가할 수 있는 기술이 없습니다.' },
            pagination: { page: skillPage, pageSize: 20, total: filteredSkills.length, onPageChange: page => setSkillPickerState({ ...skillPicker, page }) },
          }} />
        <SsooField label="숙련도 (1~5)"><Input type="number" value={level} min={1} max={5} required disabled={mutationBlocked} onChange={event => setLevel(Number(event.target.value))} /></SsooField>
        <SsooField label="경험 연수"><Input type="number" value={years} min={0} required disabled={mutationBlocked} onChange={event => setYears(Number(event.target.value))} /></SsooField>
        <SsooFormRegion><Button type="submit" disabled={mutationBlocked || !selectableSkill}>내 기술에 추가</Button></SsooFormRegion>
        </SsooFormGrid>
      </form> : null}
    </SsooWorkspaceSection>
    <SsooWorkspaceSection title="경력/프로젝트" surface="panel" actions={<Button size="sm" variant="outline" disabled={mutationBlocked} onClick={() => setCareer({ draft: { ...blankCareer }, baseline: { ...blankCareer } })}>경력 추가</Button>}>
      {profile.careers.length ? profile.careers.map(item => <div key={item.id} className="space-y-2"><p className="font-medium">{item.projectName}</p><p className="text-sm">{item.roleName}{item.companyName ? ` · ${item.companyName}` : ''} · {item.startDate.slice(0, 10)} ~ {item.endDate?.slice(0, 10) ?? '진행 중'}</p>{item.description ? <p className="text-sm whitespace-pre-wrap">{item.description}</p> : null}<div className="flex gap-2"><Button variant="outline" size="sm" disabled={mutationBlocked} onClick={() => editCareer(item)}>경력 수정</Button><Button variant="outline" size="sm" disabled={mutationBlocked} onClick={async () => { if (await confirm({ title: '경력 삭제', description: `${item.projectName} 경력을 삭제할까요?`, confirmLabel: '경력 삭제', destructive: true })) void change(() => api.delete(`/sns/profiles/me/careers/${item.id}`), () => {}); }}>경력 삭제</Button></div></div>) : <p className="text-sm text-muted-foreground">등록된 경력이 없습니다.</p>}
    </SsooWorkspaceSection>
    {career ? <Dialog open onOpenChange={open => { if (!open) void closeCareer(); }}><SsooWorkspaceDialogContent size="detail">
      <DialogHeader><DialogTitle>{career.id ? '경력 수정' : '경력 추가'}</DialogTitle><DialogDescription>개인 프로필의 경력입니다. 프로젝트 업무 원장은 변경하지 않습니다.</DialogDescription></DialogHeader>
      <SsooWorkspaceDialogForm onSubmit={event => { event.preventDefault(); const body = { ...career.draft, endDate: career.draft.endDate || undefined }; void change(() => career.id ? api.put(`/sns/profiles/me/careers/${career.id}`, body) : api.post('/sns/profiles/me/careers', body), () => setCareer(null)); }}>
      <SsooWorkspaceDialogBody><SsooFormGrid>
        {([{ key: 'projectName', label: '프로젝트명', max: 300 }, { key: 'roleName', label: '담당 역할', max: 100 }, { key: 'companyName', label: '회사', max: 200 }] as const).map(field => <SsooField key={field.key} label={field.label} required={field.key !== 'companyName'}><Input value={career.draft[field.key]} required={field.key !== 'companyName'} maxLength={field.max} disabled={mutationBlocked} onChange={event => setCareer({ ...career, draft: { ...career.draft, [field.key]: event.target.value } })} /></SsooField>)}
        <SsooField label="시작일" required><Input type="date" required value={career.draft.startDate} disabled={mutationBlocked} onChange={event => setCareer({ ...career, draft: { ...career.draft, startDate: event.target.value } })} /></SsooField>
        <SsooField label="종료일 (진행 중이면 비워 둠)"><Input type="date" min={career.draft.startDate} value={career.draft.endDate} disabled={mutationBlocked} onChange={event => setCareer({ ...career, draft: { ...career.draft, endDate: event.target.value } })} /></SsooField>
        <SsooField label="설명" span="full"><Textarea value={career.draft.description} maxLength={2000} disabled={mutationBlocked} onChange={event => setCareer({ ...career, draft: { ...career.draft, description: event.target.value } })} /></SsooField>
        </SsooFormGrid></SsooWorkspaceDialogBody>

        <DialogFooter feedback={<>{loadError ? <SsooErrorNotice message="프로필을 다시 확인할 때까지 저장할 수 없습니다. 입력한 내용은 유지됩니다." actions={[{ label: '프로필 다시 확인', onClick: onChanged }]} /> : null}
{error || skillReadError ? <SsooErrorNotice error={error ?? skillReadError} /> : null}</>}><Button type="button" variant="outline" disabled={busy} onClick={() => void closeCareer()}>취소</Button><Button type="submit" disabled={mutationBlocked || !career.draft.projectName.trim() || !career.draft.roleName.trim()}>경력 저장</Button></DialogFooter>
      </SsooWorkspaceDialogForm>
    </SsooWorkspaceDialogContent></Dialog> : null}
  </div>;
}
