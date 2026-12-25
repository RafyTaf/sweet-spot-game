import type { CategoryDataset, CategoryEntry } from '../data';

export type MatchResult =
  | { kind: 'empty'; typed: string }
  | { kind: 'exact'; entry: CategoryEntry; typed: string; via?: 'plural' }
  | { kind: 'corrected'; entry: CategoryEntry; typed: string; distance?: number; via?: 'partial' }
  | { kind: 'tie'; options: CategoryEntry[]; typed: string }
  | { kind: 'none'; typed: string };

interface IndexedForm {
  form: string;
  compact: string;
  name: string;
  canon: boolean;
}

export interface MatcherIndex {
  byName: Map<string, CategoryEntry>;
  exact: Map<string, Set<string>>;
  forms: IndexedForm[];
  ambiguous: Map<string, string[]>;
}

const PHONETIC_FIRST_PAIRS = new Set([
  'c:k', 'k:c',
  'c:s', 's:c',
  'f:p', 'p:f',
  'j:g', 'g:j',
  's:z', 'z:s',
  'i:y', 'y:i',
  'v:w', 'w:v',
]);

export function stripAccents(s: string): string {
  return s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
}

export function normalize(s: string): string {
  let t = String(s ?? '');
  t = t.replace(/[\u2018\u2019\u02bc\u00b4`]/g, "'");
  t = stripAccents(t).toLowerCase();
  t = t.replace(/&/g, ' and ');
  t = t.replace(/[.'\u2019]/g, '');
  t = t.replace(/[^a-z0-9]+/g, ' ').trim();
  t = t.replace(/^the\s+/, '');
  t = t.replace(/\bst\b/g, 'saint');
  return t;
}

export function compact(n: string): string {
  return n.replace(/ /g, '');
}

// Optimal string alignment (Damerau-Levenshtein restricted) distance
export function osa(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  const d: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) d[i][0] = i;
  for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        v = Math.min(v, d[i - 2][j - 2] + 1);
      }
      d[i][j] = v;
    }
  }
  return d[m][n];
}

// Strict length-scaled edit limit based on the SHORTER of typed vs target.
// Prevents short 4-letter targets (Laos, Cuba, Peru) from swallowing 5-letter non-answers (Lagos),
// and prevents 6-letter targets (Poland) from swallowing 2-edit non-answers (Portland).
export function maxEdits(minLen: number): number {
  if (minLen <= 4) return 0;
  if (minLen <= 7) return 1;
  return 2;
}

export function singularForms(n: string): string[] {
  const out: string[] = [];
  const words = n.split(' ');
  const last = words[words.length - 1];
  const head = words.slice(0, -1).join(' ');
  const push = (w: string) => {
    if (w && w !== last) out.push((head ? head + ' ' : '') + w);
  };
  if (/ies$/.test(last) && last.length > 4) push(last.slice(0, -3) + 'y');
  if (/(ches|shes|sses|xes|zes)$/.test(last) && last.length > 4) push(last.slice(0, -2));
  if (/s$/.test(last) && !/ss$/.test(last) && last.length > 3) push(last.slice(0, -1));
  if (/es$/.test(last) && last.length > 4) push(last.slice(0, -2));
  return Array.from(new Set(out));
}

export function buildIndex(dataset: CategoryDataset): MatcherIndex {
  const byName = new Map<string, CategoryEntry>();
  const exact = new Map<string, Set<string>>();
  const forms: IndexedForm[] = [];

  const add = (form: string, name: string, canon: boolean) => {
    const n = normalize(form);
    if (!n) return;
    const comp = compact(n);
    for (const key of [n, comp]) {
      let set = exact.get(key);
      if (!set) {
        set = new Set<string>();
        exact.set(key, set);
      }
      set.add(name);
    }
    forms.push({ form: n, compact: comp, name, canon });
  };

  for (const entry of dataset.entries) {
    byName.set(entry.name, entry);
    add(entry.name, entry.name, true);
    for (const alias of entry.aliases || []) {
      add(alias, entry.name, false);
    }
  }

  const ambiguous = new Map<string, string[]>();
  for (const a of dataset.ambiguous || []) {
    const n = normalize(a.alias);
    if (!n) continue;
    const validOptions = a.options.filter((opt) => byName.has(opt));
    if (validOptions.length > 1) {
      ambiguous.set(n, validOptions);
      ambiguous.set(compact(n), validOptions);
    }
  }

  return { byName, exact, forms, ambiguous };
}

function lookupExact(index: MatcherIndex, n: string): { name?: string; tie?: string[] } | null {
  if (index.ambiguous.has(n)) return { tie: index.ambiguous.get(n)!.slice() };
  const s = index.exact.get(n);
  if (!s) {
    const c = compact(n);
    if (index.ambiguous.has(c)) return { tie: index.ambiguous.get(c)!.slice() };
    const s2 = index.exact.get(c);
    if (!s2) return null;
    return s2.size === 1 ? { name: Array.from(s2)[0] } : { tie: Array.from(s2) };
  }
  return s.size === 1 ? { name: Array.from(s)[0] } : { tie: Array.from(s) };
}

export function matchAnswer(index: MatcherIndex, raw: string): MatchResult {
  const typed = String(raw ?? '').trim();
  const n = normalize(typed);
  if (!n) return { kind: 'empty', typed };

  // 1. Exact / alias match (ignoring spaces, hyphens, accents, leading "the")
  let hit = lookupExact(index, n);
  if (hit?.name) {
    return { kind: 'exact', entry: index.byName.get(hit.name)!, typed };
  }
  if (hit?.tie) {
    const options = hit.tie.sort().map((nm) => index.byName.get(nm)!).filter(Boolean);
    return { kind: 'tie', options, typed };
  }

  // 2. Simple plural -> singular
  for (const s of singularForms(n)) {
    hit = lookupExact(index, s);
    if (hit?.name) {
      return { kind: 'exact', entry: index.byName.get(hit.name)!, typed, via: 'plural' };
    }
    if (hit?.tie) {
      const options = hit.tie.sort().map((nm) => index.byName.get(nm)!).filter(Boolean);
      return { kind: 'tie', options, typed };
    }
  }

  // 3. Typo edit-distance match
  const c = compact(n);
  const best = new Map<string, number>();

  if (c.length >= 5) {
    for (const f of index.forms) {
      // Short abbreviations / 4-letter names only match exactly
      if (f.compact.length <= 4) continue;

      const minLen = Math.min(c.length, f.compact.length);
      const maxLen = Math.max(c.length, f.compact.length);
      const limit = maxEdits(minLen);
      if (limit <= 0) continue;
      if (maxLen - minLen > limit) continue;

      const firstSame = f.compact[0] === c[0];
      const phoneticFirst = !firstSame && PHONETIC_FIRST_PAIRS.has(`${c[0]}:${f.compact[0]}`);

      // Allow first-letter mismatch when distance is 1 (e.g., Kroatia -> Croatia)
      // or when first letters are a phonetic pair (e.g., Kanada -> Canada) within limit.
      const dist = Math.min(osa(c, f.compact), osa(n, f.form));
      if (dist > limit) continue;
      if (!firstSame) {
        if (phoneticFirst) {
          if (dist > limit) continue;
        } else if (dist > 1) {
          continue;
        }
      }

      // Guard against excessive relative edit ratio
      if (dist / maxLen > 0.25) continue;

      const prev = best.get(f.name);
      if (prev === undefined || dist < prev) {
        best.set(f.name, dist);
      }
    }
  }

  if (best.size > 0) {
    let min = Infinity;
    for (const v of best.values()) min = Math.min(min, v);
    const names = Array.from(best.keys()).filter((k) => best.get(k) === min).sort();
    if (names.length === 1) {
      return { kind: 'corrected', entry: index.byName.get(names[0])!, typed, distance: min };
    }
    const options = names.slice(0, 4).map((nm) => index.byName.get(nm)!).filter(Boolean);
    return { kind: 'tie', options, typed };
  }

  // 4. Partial prefix match on canonical names (5+ chars, >= 45% coverage)
  if (c.length >= 5) {
    const hits = new Set<string>();
    for (const f of index.forms) {
      if (!f.canon) continue;
      if (f.compact.length > c.length && f.compact.startsWith(c)) {
        hits.add(f.name);
      }
    }
    const names = Array.from(hits).sort();
    if (names.length === 1) {
      const cn = compact(normalize(names[0]));
      if (c.length >= 0.45 * cn.length) {
        return { kind: 'corrected', entry: index.byName.get(names[0])!, typed, via: 'partial' };
      }
    } else if (names.length > 1 && names.length <= 4) {
      const options = names.map((nm) => index.byName.get(nm)!).filter(Boolean);
      return { kind: 'tie', options, typed };
    }
  }

  return { kind: 'none', typed };
}
