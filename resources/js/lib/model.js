/**
 * Display names for an Ollama model name such as "devstral-small-2:24b":
 *   label: "devstral-small-2 24b"  (start screen)
 *   short: "devstral"              (label above replies)
 */
export function describeModel(name) {
    const model = name || 'model';
    return {
        name: model,
        label: model.replace(':latest', '').replace(':', ' '),
        short: model.split(/[:\-_.]/)[0],
    };
}
