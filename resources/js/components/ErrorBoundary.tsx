import { Component, type ErrorInfo, type ReactNode } from 'react';

/** Shows a recovery screen instead of a blank page if rendering fails. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
    state = { error: null as Error | null };

    static getDerivedStateFromError(error: Error) {
        return { error };
    }

    componentDidCatch(error: Error, info: ErrorInfo) {
        console.error(error, info.componentStack);
    }

    render() {
        if (!this.state.error) return this.props.children;

        return (
            <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
                <p className="text-sm text-magenta">ERR :: {this.state.error.message}</p>
                <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="cut-sm border border-cyan/50 px-3 py-1.5 text-[11px] tracking-widest text-cyan uppercase hover:bg-cyan hover:text-void"
                >
                    Reload
                </button>
            </div>
        );
    }
}
