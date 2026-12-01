export function parseJsonObject<T extends Record<string, any> = Record<string, any>>(value: unknown): T {
  let current = value;
  for (let i = 0; i < 2; i++) {
    if (typeof current === 'string') {
      try {
        current = JSON.parse(current);
      } catch {
        return {} as T;
      }
    }
  }
  return current && typeof current === 'object' && !Array.isArray(current) ? (current as T) : ({} as T);
}
