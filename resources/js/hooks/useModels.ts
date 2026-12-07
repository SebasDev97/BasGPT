import { useEffect, useState } from 'react';
import type { ModelClient } from '../api/modelClient';

export interface Models {
    /** The models to offer. Always includes the default, even if the list failed to load. */
    models: string[];
    /** Why the list could not be loaded, if it could not. */
    error: string | null;
}

/** Load the model list once. */
export function useModels(client: ModelClient, defaultModel: string): Models {
    const [loaded, setLoaded] = useState<string[]>([]);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        client.list().then(
            (models) => {
                if (!cancelled) setLoaded(models);
            },
            (err: unknown) => {
                if (!cancelled) setError(err instanceof Error ? err.message : String(err));
            },
        );
        return () => {
            cancelled = true;
        };
    }, [client]);

    return { models: loaded.includes(defaultModel) ? loaded : [defaultModel, ...loaded], error };
}
