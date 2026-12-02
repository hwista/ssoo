import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { skillsApi } from '@/lib/api/endpoints/skills';
export function useSkills(enabled = true) { return useQuery({ queryKey: ['sns', 'skills'], queryFn: () => skillsApi.list(), enabled }); }
export function useCreateSkill() {
  const client = useQueryClient();
  return useMutation({ mutationFn: skillsApi.create, onSuccess: () => client.invalidateQueries({ queryKey: ['sns', 'skills'] }) });
}
