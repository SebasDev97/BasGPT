interface ModelPickerProps {
    models: string[];
    value: string;
    onChange: (model: string) => void;
    disabled: boolean;
    /** Shown on hover when the model list could not be loaded. */
    error: string | null;
}

export default function ModelPicker({ models, value, onChange, disabled, error }: ModelPickerProps) {
    return (
        <select
            aria-label="Model"
            title={error ? `Could not load the model list: ${error}` : 'Model'}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            disabled={disabled}
            className={`cut-sm hud-label field-sizing-content h-9 max-w-48 truncate border bg-void px-2 text-cyan outline-none focus:border-cyan disabled:opacity-50 sm:max-w-none [&_option]:bg-void ${error ? 'border-magenta/50' : 'border-cyan/30'}`}
        >
            {models.map((model) => (
                <option key={model} value={model}>
                    {model}
                </option>
            ))}
        </select>
    );
}
