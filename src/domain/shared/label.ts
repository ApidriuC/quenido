import { cleanText } from '../account/credentials';
import { PATTERNS } from './patterns';
import type { ErrorCode } from './result';

export const cleanLabel = (name: string) => cleanText(name, 60);

export function labelIssue(text: string): ErrorCode | null {
  const name = cleanLabel(text);
  if (!name) return 'label_required';
  return PATTERNS.label.test(name) ? null : 'label_invalid';
}
