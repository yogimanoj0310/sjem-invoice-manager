export function sanitizeFirestoreData<T>(value: T): T {
  const sanitize = (current: unknown): unknown => {
    if (current === undefined || current === null) return null;
    if (Array.isArray(current)) return current.map(sanitize);
    if (typeof current === 'object') {
      return Object.fromEntries(
        Object.entries(current as Record<string, unknown>).map(([key, nestedValue]) => [key, sanitize(nestedValue)])
      );
    }
    return current;
  };

  return sanitize(value) as T;
}