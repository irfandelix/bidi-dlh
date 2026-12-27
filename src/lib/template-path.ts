import path from 'path';

const SAFE_SEGMENT = /^[a-zA-Z0-9][a-zA-Z0-9 _()-]*$/;

/**
 * Resolves a DOCX template path strictly inside `<baseDir>/src/templates`.
 * Returns null if `stage` or `type` contains traversal characters or escapes the templates root.
 */
export function resolveSafeTemplatePath(
  stage: unknown,
  type: unknown,
  baseDir: string = process.cwd()
): string | null {
  if (typeof stage !== 'string' || typeof type !== 'string') return null;
  const cleanStage = stage.trim();
  const cleanType = type.trim();
  if (!cleanStage || !cleanType) return null;
  if (cleanStage.includes('..') || cleanType.includes('..')) return null;
  if (cleanStage.includes('/') || cleanStage.includes('\\')) return null;
  if (cleanType.includes('/') || cleanType.includes('\\')) return null;
  if (!SAFE_SEGMENT.test(cleanStage) || !SAFE_SEGMENT.test(cleanType)) return null;

  const templatesRoot = path.resolve(baseDir, 'src', 'templates');
  const resolved = path.resolve(templatesRoot, cleanStage, `${cleanType}.docx`);
  if (!resolved.startsWith(templatesRoot + path.sep)) return null;
  return resolved;
}
