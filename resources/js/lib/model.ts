export interface ModelNames {
    name: string;
    label: string;
    short: string;
}

/**
 * Display names for an Ollama model name such as "devstral-small-2:24b":
 *   label: "devstral-small-2 24b"  (start screen)
 *   short: "devstral"              (label above replies)
 */
export function describeModel(name: string | undefined): ModelNames {
    const model = name || 'model';
    return {
        name: model,
        label: model.replace(':latest', '').replace(':', ' '),
        short: model.split(/[:\-_.]/)[0] ?? model,
    };
}
