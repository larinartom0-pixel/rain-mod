export type WorkspaceSection = 'code' | 'sprites' | 'builder' | 'testing';

export type ModTemplateType = 'bepinex' | 'slugbase' | 'blank';

export type FileLanguage = 'csharp' | 'json' | 'xml' | 'yaml' | 'markdown' | 'batch';

export type FileGroup = 'code' | 'config' | 'github';

export interface ModFile {
  id: string;
  path: string;
  name: string;
  language: FileLanguage;
  group: FileGroup;
  content: string;
  updatedAt: string;
}

export interface ModSprite {
  id: string;
  name: string;
  path: string;
  width: number;
  height: number;
  kind: 'thumbnail' | 'atlas' | 'icon' | 'portrait';
  src: string;
  pixelArt: boolean;
  notes?: string;
}

export interface ModRelease {
  id: string;
  version: string;
  tag: string;
  date: string;
  summary: string;
  status: 'ready' | 'released' | 'testing';
}

export interface ModTestItem {
  id: string;
  label: string;
  checked: boolean;
  note?: string;
}

export interface BuilderConfig {
  refMode: 'nuget' | 'local-refs';
  targetFramework: 'net48';
  bepinexVersion: string;
  repoSlug: string;
  includePdb: boolean;
}

export interface RainWorldMod {
  id: string;
  modId: string;
  name: string;
  author: string;
  version: string;
  description: string;
  targetGameVersion: string;
  template: ModTemplateType;
  requirements: string[];
  createdAt: string;
  updatedAt: string;
  files: ModFile[];
  sprites: ModSprite[];
  releases: ModRelease[];
  testChecklist: ModTestItem[];
  testLog: string;
  builderConfig: BuilderConfig;
}
