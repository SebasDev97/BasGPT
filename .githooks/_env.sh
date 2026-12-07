# Shared setup for the hooks in this directory; not a hook itself.
#
# Plain POSIX sh: hooks run under /bin/sh on macOS and Arch alike, whatever
# your login shell (zsh, fish, ...) is.

# Git GUIs and editors (VS Code, PhpStorm, Fork, Tower, ...) often start hooks
# without your shell profile, so node and php may be missing from PATH. Append
# the usual install locations; anything already on PATH still wins.
for dir in \
    "$HOME/Library/Application Support/Herd/bin" \
    "$HOME/.config/herd-lite/bin" \
    /opt/homebrew/bin \
    /usr/local/bin \
    "$HOME/.volta/bin" \
    "$HOME/.local/share/mise/shims" \
    "$HOME/.asdf/shims" \
    "$HOME/.local/share/fnm/aliases/default/bin"; do
    if [ -d "$dir" ]; then
        PATH="$PATH:$dir"
    fi
done
export PATH

# nvm only exists as a shell function; load it if node is still missing.
if ! command -v node >/dev/null 2>&1 && [ -s "${NVM_DIR:-$HOME/.nvm}/nvm.sh" ]; then
    . "${NVM_DIR:-$HOME/.nvm}/nvm.sh" >/dev/null 2>&1
fi

# Usage: require_tools node php
require_tools() {
    for tool in "$@"; do
        if ! command -v "$tool" >/dev/null 2>&1; then
            echo "git hook: '$tool' not found on PATH. Add its directory to .githooks/_env.sh, or skip the hook with --no-verify." >&2
            exit 1
        fi
    done
}
