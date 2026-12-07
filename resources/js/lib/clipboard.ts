/**
 * Copy text to the clipboard. The Clipboard API only exists in secure contexts
 * (HTTPS or localhost), so opening the app over plain HTTP on a LAN address
 * makes this fail.
 */
export async function copyText(text: string): Promise<void> {
    if (!('clipboard' in navigator)) {
        throw new Error('The clipboard is only available over HTTPS or on localhost.');
    }
    await navigator.clipboard.writeText(text);
}
