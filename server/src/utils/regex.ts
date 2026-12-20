/** Escapes user input so it is matched literally inside a RegExp (no ReDoS or injection via "." or "(" ). */
export const escapeRegex = (input: string): string => input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
