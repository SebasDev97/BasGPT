import { useQuery } from '@tanstack/react-query';
import type { ModelClient } from '../api/modelClient';

export interface Models {
    /** The models to offer. Always includes the default, even if the list failed to load. */
    models: string[];
    /** Why the list could not be loaded, if it could not. */
    error: string | null;
}

/** Load the model list once. */
export function useModels(client: ModelClient, defaultModel: string): Models {
    const { data: loaded = [], error } = useQuery({ queryKey: ['models'], queryFn: () => client.list() });

    return {
        models: loaded.includes(defaultModel) ? loaded : [defaultModel, ...loaded],
        error: error?.message ?? null,
    };
}
