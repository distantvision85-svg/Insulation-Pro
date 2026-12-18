import { Project, SavedItem } from '../types';

export interface QrLookupMatch {
  project: Project;
  item: SavedItem;
  matchType: 'exact-id' | 'tag-match';
}

export interface ParsedQrPayload {
  projectId?: string;
  itemId?: string;
  queryText: string;
}

/**
 * Parses either an Insulation Pro QR sticker payload (`INSPRO:<projectId>:<itemId>`
 * or JSON `{ projectId, itemId }`) or a freeform equipment/line tag (e.g. "FV-201", "6\" Steam").
 */
export function parseFieldQrPayload(raw: string): ParsedQrPayload {
  const trimmed = (raw || '').trim();
  if (!trimmed) return { queryText: '' };

  if (trimmed.toUpperCase().startsWith('INSPRO:')) {
    const parts = trimmed.split(':');
    return {
      projectId: parts[1] || undefined,
      itemId: parts[2] || undefined,
      queryText: parts.slice(3).join(':') || trimmed,
    };
  }

  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && (parsed.projectId || parsed.itemId || parsed.tag)) {
        return {
          projectId: parsed.projectId ? String(parsed.projectId) : undefined,
          itemId: parsed.itemId ? String(parsed.itemId) : undefined,
          queryText: String(parsed.tag || parsed.name || trimmed),
        };
      }
    } catch {
      // fall through to text match
    }
  }

  return { queryText: trimmed };
}

export function findMatchingProjectItems(
  rawQuery: string,
  projects: Project[]
): QrLookupMatch[] {
  const parsed = parseFieldQrPayload(rawQuery);
  const matches: QrLookupMatch[] = [];

  if (parsed.itemId) {
    for (const project of projects) {
      if (parsed.projectId && project.id !== parsed.projectId) continue;
      const item = project.items.find((i) => i.id === parsed.itemId);
      if (item) {
        matches.push({ project, item, matchType: 'exact-id' });
      }
    }
    if (matches.length > 0) return matches;
  }

  const needle = parsed.queryText.toLowerCase();
  if (!needle) return [];

  for (const project of projects) {
    for (const item of project.items) {
      const haystack = `${item.name} ${(item as any).notes || ''} ${project.name}`.toLowerCase();
      if (haystack.includes(needle)) {
        matches.push({ project, item, matchType: 'tag-match' });
      }
    }
  }

  return matches;
}
