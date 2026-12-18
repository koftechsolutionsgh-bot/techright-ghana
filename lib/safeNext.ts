/**
 * Where to send someone after signing in: only a path on this site. Anything else becomes "/", including "//host",
 * "/\host" and paths with tabs or newlines, which browsers would treat as a link to another site.
 */
export function safeNext(n: unknown): string {
  return typeof n === "string" && /^\/(?![/\\])/.test(n) && !/[\\\u0000-\u001f\u007f]/.test(n) ? n : "/";
}
