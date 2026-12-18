import { LayoutParams, Project } from '../types';
import { NotepadEntry } from './notepadStore';
import { buildBlanketScheduleCsv, buildProjectBomCsv, computeProjectBom } from './projectBom';
import { buildCutListCsv } from './sheetNesting';
import { buildDxfContent } from './patternExport';
import { buildShopCutPacketHtml } from './shopPacketPrint';
import { downloadZipArchive, ZipEntryInput } from './zipBuilder';

function slugify(input: string): string {
  return (input || 'item')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'item';
}

export interface ProjectCncPackOptions {
  sheetWidth?: number;
  sheetLength?: number;
  photosById?: Record<string, string>;
  notepadEntries?: NotepadEntry[];
  notepadPhotosById?: Record<string, string>;
  unitSystem?: 'imperial' | 'metric';
}

export function buildProjectCncPackEntries(
  project: Project,
  options: ProjectCncPackOptions = {}
): ZipEntryInput[] {
  const {
    sheetWidth = 48,
    sheetLength = 96,
    photosById = {},
    notepadEntries = [],
    notepadPhotosById = {},
    unitSystem = 'imperial',
  } = options;

  const bom = computeProjectBom(project);
  const entries: ZipEntryInput[] = [];

  // 1. Printable Daylight Blueprint Shop Cut Packet (with Notepad entries)
  const packetHtml = buildShopCutPacketHtml(project, photosById, {
    notepadEntries,
    notepadPhotosById,
  });
  entries.push({ name: '00-Shop-Cut-Packet.html', data: packetHtml });

  // 2. Supply-House BOM CSV
  entries.push({ name: '01-Project-BOM.csv', data: buildProjectBomCsv(project) });

  // 3. Nested Sheet-Metal Cut List CSV
  entries.push({
    name: '02-Sheet-Nesting-Cut-List.csv',
    data: buildCutListCsv(project, sheetWidth, sheetLength),
  });

  // 4. Removable Blanket Sewing Schedule CSV (if applicable)
  if (bom.blanketSchedule.length > 0) {
    entries.push({
      name: '03-Blanket-Sewing-Schedule.csv',
      data: buildBlanketScheduleCsv(project),
    });
  }

  // 5. Individual R12 DXF files for every saved layout in the project
  const layoutItems = project.items.filter((it) => it.type === 'layout');
  layoutItems.forEach((item, idx) => {
    const params = (item.parameters || {}) as LayoutParams;
    if (!params.type) return;
    const dxf = buildDxfContent(params, item.results || [], item.ordinates || [], unitSystem);
    const num = String(idx + 1).padStart(2, '0');
    entries.push({
      name: `dxf/${num}-${slugify(item.name)}.dxf`,
      data: dxf,
    });
  });

  // 6. Manifest README
  const manifestLines = [
    `Insulation Pro — Project CNC Fabrication Pack`,
    `Project: ${project.name}`,
    `Client: ${project.client || 'N/A'}`,
    `Location: ${project.location || 'N/A'}`,
    `Exported: ${new Date().toISOString()}`,
    `Stock Sheet Size: ${sheetWidth}" x ${sheetLength}"`,
    `Included Layouts (DXF): ${layoutItems.length}`,
    `Included Notepad Entries: ${notepadEntries.length}`,
    ``,
    `Files:`,
    ...entries.map((e) => `  - ${e.name}`),
  ];
  entries.push({ name: 'README.txt', data: manifestLines.join('\n') });

  return entries;
}

export function downloadProjectCncPack(
  project: Project,
  options: ProjectCncPackOptions = {}
): number {
  const entries = buildProjectCncPackEntries(project, options);
  const dateTag = new Date().toISOString().slice(0, 10);
  downloadZipArchive(`${slugify(project.name)}-cnc-fab-pack-${dateTag}.zip`, entries);
  return entries.length;
}
