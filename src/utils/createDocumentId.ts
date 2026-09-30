export function createDocumentId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${crypto.randomUUID()}`;
}