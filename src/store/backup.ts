import { validateSceneSpec } from '../schema/sceneSpec';
import {
  getBrandKit,
  listProjects,
  listTemplates,
  saveBrandKit,
  saveProject,
  saveTemplate,
  type BrandKitRecord,
  type ProjectRecord,
  type TemplateRecord,
} from './db';

export interface MotionForgeBackup {
  version: '1.0';
  exportedAt: string;
  projects: ProjectRecord[];
  templates: TemplateRecord[];
  brandKit: BrandKitRecord;
}

export async function exportAllProjectsBackup(): Promise<MotionForgeBackup> {
  const [projects, templates, brandKit] = await Promise.all([
    listProjects(),
    listTemplates(),
    getBrandKit(),
  ]);

  return {
    version: '1.0',
    exportedAt: new Date().toISOString(),
    projects,
    templates,
    brandKit,
  };
}

export async function importProjectsBackup(
  rawText: string
): Promise<{ importedProjects: number; importedTemplates: number }> {
  const parsed = JSON.parse(rawText) as Partial<MotionForgeBackup>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Format file backup tidak valid.');
  }

  let importedProjects = 0;
  let importedTemplates = 0;

  if (Array.isArray(parsed.projects)) {
    for (const item of parsed.projects) {
      if (!item || typeof item !== 'object' || !item.id || !item.name) continue;
      const check = validateSceneSpec(item.spec);
      if (!check.success) continue;
      await saveProject({
        id: String(item.id),
        name: String(item.name).slice(0, 120),
        prompt: item.prompt ? String(item.prompt).slice(0, 1000) : undefined,
        spec: check.data,
        createdAt: Number(item.createdAt) || Date.now(),
        updatedAt: Number(item.updatedAt) || Date.now(),
      });
      importedProjects++;
    }
  }

  if (Array.isArray(parsed.templates)) {
    for (const tpl of parsed.templates) {
      if (!tpl || typeof tpl !== 'object' || !tpl.id || !tpl.name) continue;
      const check = validateSceneSpec(tpl.spec);
      if (!check.success) continue;
      await saveTemplate({
        id: String(tpl.id),
        name: String(tpl.name).slice(0, 120),
        category: String(tpl.category || 'Custom'),
        spec: check.data,
        createdAt: Number(tpl.createdAt) || Date.now(),
      });
      importedTemplates++;
    }
  }

  if (parsed.brandKit && typeof parsed.brandKit === 'object') {
    const kit = parsed.brandKit;
    await saveBrandKit({
      id: 'default',
      brandName: String(kit.brandName || 'Brand Internal').slice(0, 80),
      primaryColor: /^#[0-9a-fA-F]{3,8}$/.test(String(kit.primaryColor)) ? String(kit.primaryColor) : '#2563eb',
      secondaryColor: /^#[0-9a-fA-F]{3,8}$/.test(String(kit.secondaryColor)) ? String(kit.secondaryColor) : '#0f172a',
      accentColor: /^#[0-9a-fA-F]{3,8}$/.test(String(kit.accentColor)) ? String(kit.accentColor) : '#38bdf8',
      defaultFont: String(kit.defaultFont || 'Plus Jakarta Sans').slice(0, 60),
      logoDataUrl:
        typeof kit.logoDataUrl === 'string' && kit.logoDataUrl.startsWith('data:image/')
          ? kit.logoDataUrl
          : undefined,
      updatedAt: Date.now(),
    });
  }

  return { importedProjects, importedTemplates };
}
