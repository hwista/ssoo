import type { QueryKey } from '@tanstack/react-query';

export interface ProjectRecordResource {
  queryKey: QueryKey;
  isEditable: (response: unknown) => boolean;
}

/** The business owner identifies its record in its own cached list. */
export function projectRecordResource<T>(queryKey: QueryKey, matches: (record: T) => boolean): ProjectRecordResource {
  return {
    queryKey,
    isEditable: response => {
      if (!response || typeof response !== 'object' || !('data' in response) || !Array.isArray(response.data)) return false;
      return response.data.some(record => record && typeof record === 'object' && matches(record as T));
    },
  };
}
