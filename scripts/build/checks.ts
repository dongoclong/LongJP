/**
 * Integrity checks run on every build (architecture.md §5, specs.md S6):
 * requires graph (targets exist, no cycles), rule membership, ID snapshot, content migrations.
 */
import type { MigrationContent } from '@nihongo/shared/content';
import type { BuildState } from './model';

export function checkLinks(state: BuildState): void {
  for (const [key, link] of state.links) {
    if (state.items.has(link.toId)) continue;
    if (link.kind === 'requires') {
      state.report.errors.push(`${link.fromId} requires ${link.toId}, which is not in this build`);
    } else {
      state.report.warnings.push(
        `${link.fromId} → ${link.toId} (${link.kind}): target not in this build, link dropped`,
      );
    }
    state.links.delete(key);
  }

  for (const [key, ri] of state.ruleItems) {
    if (!state.items.has(ri.ruleId)) {
      state.report.warnings.push(
        `${ri.itemId} names rule ${ri.ruleId}, which is not in this build`,
      );
      state.ruleItems.delete(key);
    } else if (!state.items.has(ri.itemId)) {
      state.report.warnings.push(
        `rule ${ri.ruleId} lists ${ri.itemId} (${ri.role}), which is not in this build`,
      );
      state.ruleItems.delete(key);
    }
  }
}

/** Returns one cycle per strongly connected loop found in the requires graph (empty = acyclic). */
export function findRequireCycles(edges: { fromId: string; toId: string }[]): string[][] {
  const next = new Map<string, string[]>();
  for (const e of edges) next.set(e.fromId, [...(next.get(e.fromId) ?? []), e.toId]);
  const state = new Map<string, 'visiting' | 'done'>();
  const cycles: string[][] = [];
  const stack: string[] = [];

  const visit = (node: string) => {
    state.set(node, 'visiting');
    stack.push(node);
    for (const to of next.get(node) ?? []) {
      const s = state.get(to);
      if (s === 'visiting') cycles.push([...stack.slice(stack.indexOf(to)), to]);
      else if (s === undefined) visit(to);
    }
    stack.pop();
    state.set(node, 'done');
  };
  for (const node of [...next.keys()].sort()) if (!state.has(node)) visit(node);
  return cycles;
}

export function checkRequireCycles(state: BuildState): void {
  const requires = [...state.links.values()].filter((l) => l.kind === 'requires');
  for (const cycle of findRequireCycles(requires)) {
    state.report.errors.push(`requires cycle: ${cycle.join(' → ')}`);
  }
}

/**
 * IDs present in the previous accepted build must still exist, unless a content migration moves
 * them (specs.md S6). Deprecated items stay in the build, so they never disappear.
 */
export function checkIdSnapshot(
  state: BuildState,
  previous: string[] | null,
  migrations: MigrationContent[],
): { missing: string[]; added: string[] } {
  const current = new Set(state.items.keys());
  for (const m of migrations) {
    for (const pair of [...m.renames, ...m.merges]) {
      if (!current.has(pair.to))
        state.report.errors.push(`migration ${m.id}: target ${pair.to} is not in this build`);
    }
  }
  if (previous === null) return { missing: [], added: [...current].sort() };
  const migrated = new Set(
    migrations.flatMap((m) => [...m.renames, ...m.merges].map((p) => p.from)),
  );
  const prev = new Set(previous);
  const missing = previous.filter((id) => !current.has(id) && !migrated.has(id));
  for (const id of missing) {
    state.report.errors.push(
      `ID ${id} disappeared since the last accepted build – add a migration or deprecated: true (specs.md S6)`,
    );
  }
  return { missing, added: [...current].filter((id) => !prev.has(id)).sort() };
}

export const parseSnapshot = (text: string) =>
  text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));

export const formatSnapshot = (ids: Iterable<string>) =>
  `# Item IDs of the last accepted content build (specs.md S6). Update only with: pnpm content:build --accept-ids\n${[...ids].sort().join('\n')}\n`;
