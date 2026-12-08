import { describe, expect, it } from 'vitest';
import en from '../../src/locales/en.json';
import hi from '../../src/locales/hi.json';
import mr from '../../src/locales/mr.json';

const BANNED_PATTERNS = [
  /\bhash(es|ed|ing)?\b/i,
  /\bsha(-?256)?\b/i,
  /\baes(-?256)?\b/i,
  /\bpbkdf2\b/i,
  /encrypt/i,
  /indexeddb/i,
  /\bcsp\b/i,
  /\bpwa\b/i,
  /\bncii\b/i,
  /deepfake/i,
  /\bvaults?\b/i,
  /tamper/i,
  /\bchains?\b/i,
  /\bhardware\b/i,
];

function collectViolations(
  obj: unknown,
  prefix = '',
  violations: Array<{ key: string; match: string; value: string }> = [],
): Array<{ key: string; match: string; value: string }> {
  if (typeof obj === 'string') {
    for (const pattern of BANNED_PATTERNS) {
      const m = obj.match(pattern);
      if (m) {
        violations.push({ key: prefix, match: m[0], value: obj });
      }
    }
    return violations;
  }
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      if (prefix === '' && k === 'about') continue;
      const nextKey = prefix ? `${prefix}.${k}` : k;
      collectViolations(v, nextKey, violations);
    }
  }
  return violations;
}

describe('Plain-language i18n check (no banned technical terms outside about)', () => {
  it('en.json has zero banned technical terms outside about', () => {
    expect(collectViolations(en)).toEqual([]);
  });

  it('hi.json has zero banned technical terms outside about', () => {
    expect(collectViolations(hi)).toEqual([]);
  });

  it('mr.json has zero banned technical terms outside about', () => {
    expect(collectViolations(mr)).toEqual([]);
  });
});
