import { AppSettings, Project } from '../types';

export interface CloudSyncSnapshot {
  version: string;
  syncedAt: string;
  deviceLabel: string;
  projects: Project[];
  settings: Partial<AppSettings>;
}

export interface CloudSyncResult {
  ok: boolean;
  message: string;
  snapshot?: CloudSyncSnapshot;
}

/**
 * Push a full Field <-> Shop JSON snapshot to a user-configured cloud sync endpoint
 * (e.g., Google Apps Script Web App or custom backend). No credentials are hardcoded.
 */
export async function pushCloudSnapshot(
  endpointUrl: string,
  token: string,
  snapshot: CloudSyncSnapshot
): Promise<CloudSyncResult> {
  const cleanUrl = endpointUrl.trim();
  if (!cleanUrl) return { ok: false, message: 'Enter a Cloud Sync Endpoint URL first.' };

  try {
    const url = new URL(cleanUrl);
    if (token.trim()) url.searchParams.set('token', token.trim());
    url.searchParams.set('action', 'insulation_pro_sync_push');

    const res = await fetch(url.toString(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(snapshot),
    });
    if (!res.ok) {
      return { ok: false, message: `Sync server returned HTTP ${res.status}.` };
    }
    const text = await res.text();
    try {
      const data = JSON.parse(text);
      if (data.ok === false) return { ok: false, message: data.error || 'Sync rejected by server.' };
    } catch {
      // Non-JSON 200 OK response is still accepted
    }
    return {
      ok: true,
      message: `Synced ${snapshot.projects.length} job${snapshot.projects.length === 1 ? '' : 's'} to cloud.`,
    };
  } catch (err: any) {
    return { ok: false, message: err?.message || 'Network error while pushing cloud snapshot.' };
  }
}

/**
 * Pull the latest Field <-> Shop JSON snapshot from a user-configured cloud sync endpoint.
 */
export async function pullCloudSnapshot(
  endpointUrl: string,
  token: string
): Promise<CloudSyncResult> {
  const cleanUrl = endpointUrl.trim();
  if (!cleanUrl) return { ok: false, message: 'Enter a Cloud Sync Endpoint URL first.' };

  try {
    const url = new URL(cleanUrl);
    if (token.trim()) url.searchParams.set('token', token.trim());
    url.searchParams.set('action', 'insulation_pro_sync_pull');

    const res = await fetch(url.toString(), { method: 'GET' });
    if (!res.ok) {
      return { ok: false, message: `Sync server returned HTTP ${res.status}.` };
    }
    const data = await res.json();
    const snap: CloudSyncSnapshot | undefined = data?.snapshot || (Array.isArray(data?.projects) ? data : undefined);
    if (!snap || !Array.isArray(snap.projects)) {
      return { ok: false, message: data?.error || 'No valid Insulation Pro snapshot found at endpoint.' };
    }
    return {
      ok: true,
      message: `Pulled ${snap.projects.length} job${snap.projects.length === 1 ? '' : 's'} from cloud.`,
      snapshot: snap,
    };
  } catch (err: any) {
    return { ok: false, message: err?.message || 'Network error while pulling cloud snapshot.' };
  }
}
