/**
 * Botcake sends its field code as plain text, such as "{{user_full_name}}",
 * when it has no value to fill in. A name that still holds a code is not a
 * real name.
 */
const PLACEHOLDER = /\{\{[^{}]*\}\}/;

export function hasUnfilledPlaceholder(name: string): boolean {
    return PLACEHOLDER.test(name);
}
