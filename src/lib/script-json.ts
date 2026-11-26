const ESCAPES: Record<string, string> = {
  '<': '\\u003c',
  '>': '\\u003e',
  '&': '\\u0026',
  '\u2028': '\\u2028',
  '\u2029': '\\u2029',
};

/**
 * JSON that is safe to place inside <script type="application/json">. The characters that could end
 * the element, open a comment or be read as markup are written as unicode escapes, which JSON.parse
 * turns back into the original text. Never write JSON.stringify output into a script tag directly.
 */
export function toScriptJson(value: unknown): string {
  return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, (character) => ESCAPES[character]);
}
