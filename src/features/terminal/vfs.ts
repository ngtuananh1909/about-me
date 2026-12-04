/**
 * The terminal's file system: a small read-only tree built from the portfolio's own content, plus
 * the path rules the commands share. Pure functions with no DOM.
 *
 * Nothing can be written. Nodes are plain data, no command receives anything it could change, and
 * folders use a Map, so a name such as "constructor" or "__proto__" finds nothing through the
 * prototype chain.
 */
import type { Dictionary } from '../../i18n';
import type { StatsSnapshot } from '../developer-stats/types';

export const HOME = '/home/billy';

export interface VfsFile {
  kind: 'file';
  name: string;
  content: string;
}

export interface VfsDir {
  kind: 'dir';
  name: string;
  children: Map<string, VfsNode>;
}

export type VfsNode = VfsFile | VfsDir;

/** Everything the tree is built from. The page fills it from the content collections. */
export interface VfsContent {
  profile: {
    name: string;
    nickname: string;
    roles: string[];
    intro: string;
    education: string;
    /** The `mailto:` address; the file shows the plain address. */
    email: string;
    github: string;
    leetcode?: string;
    setup: {
      os: string;
      desktop: string;
      terminal: string;
      shell: string;
      editor: string;
      dotfilesRepo: string;
    };
  };
  projects: Array<{
    slug: string;
    title: string;
    summary: string;
    kindLabel: string;
    statusLabel?: string;
    stack: string[];
    repo?: string;
    demo?: string;
    /** Mock content for a private project: the file says so. */
    sample: boolean;
  }>;
  skills: Array<{ id: string; title: string; description: string; skills: string[] }>;
  achievements: Array<{ id: string; title: string; caption: string; year?: string }>;
  stats?: StatsSnapshot;
  text: Dictionary['desktop']['terminal'];
}

// A project slug or skill id becomes a file name, so it must not be able to name another place.
const SAFE_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/i;

function assertSafeName(kind: string, value: string): string {
  if (!SAFE_NAME.test(value)) throw new Error(`Unsafe ${kind} for a file name: "${value}"`);
  return value;
}

const file = (name: string, content: string): VfsFile => ({ kind: 'file', name, content });

function dir(name: string, children: VfsNode[] = []): VfsDir {
  return { kind: 'dir', name, children: new Map(children.map((child) => [child.name, child])) };
}

/** Names in a folder, sorted without regard to case so the listing reads the same everywhere. */
export function listNames(node: VfsDir): string[] {
  return [...node.children.keys()].sort((a, b) => {
    const left = a.toLowerCase();
    const right = b.toLowerCase();
    return left < right ? -1 : left > right ? 1 : a < b ? -1 : a > b ? 1 : 0;
  });
}

function readme(content: VfsContent): string {
  const { profile, text } = content;
  const email = profile.email.replace(/^mailto:/i, '');
  return [
    `# ${profile.name} (${profile.nickname})`,
    profile.roles.join(' · '),
    '',
    profile.intro,
    '',
    `${text.labels.education}: ${profile.education}`,
    `${text.labels.email}: ${email}`,
    `${text.labels.github}: ${profile.github}`,
    ...(profile.leetcode ? [`${text.labels.leetcode}: ${profile.leetcode}`] : []),
    '',
    text.files.readmeFooter,
    '',
  ].join('\n');
}

function projectFile(project: VfsContent['projects'][number], text: VfsContent['text']): string {
  const { labels } = text;
  return [
    `# ${project.title}`,
    '',
    project.summary,
    '',
    `${labels.kind}: ${project.kindLabel}`,
    ...(project.statusLabel ? [`${labels.status}: ${project.statusLabel}`] : []),
    ...(project.stack.length > 0 ? [`${labels.stack}: ${project.stack.join(', ')}`] : []),
    ...(project.repo ? [`${labels.repository}: ${project.repo}`] : []),
    ...(project.demo ? [`${labels.demo}: ${project.demo}`] : []),
    ...(project.sample ? ['', labels.sample] : []),
    '',
  ].join('\n');
}

function skillFile(skill: VfsContent['skills'][number]): string {
  return [
    skill.title,
    '='.repeat(Array.from(skill.title).length),
    '',
    skill.description,
    '',
    ...skill.skills.map((name) => `- ${name}`),
    '',
  ].join('\n');
}

function setupFile(content: VfsContent): string {
  const { setup } = content.profile;
  const { files } = content.text;
  return [
    files.setupTitle,
    '',
    `${files.setupOs}: ${setup.os}`,
    `${files.setupDesktop}: ${setup.desktop}`,
    `${files.setupTerminal}: ${setup.terminal}`,
    `${files.setupShell}: ${setup.shell}`,
    `${files.setupEditor}: ${setup.editor}`,
    '',
  ].join('\n');
}

function achievementsFile(content: VfsContent): string {
  const { achievements, text } = content;
  return [
    text.files.achievementsTitle,
    '='.repeat(Array.from(text.files.achievementsTitle).length),
    '',
    ...achievements.map(
      (item) => `- ${item.title}${item.year ? ` (${item.year})` : ''}: ${item.caption}`,
    ),
    '',
  ].join('\n');
}

/** Build the whole tree: `/home/billy/{README.md, projects/, skills/, dotfiles/, achievements.txt}`. */
export function buildVirtualFs(content: VfsContent): VfsDir {
  const { text } = content;
  const home = dir('billy', [
    file('README.md', readme(content)),
    dir(
      'projects',
      content.projects.map((project) =>
        file(`${assertSafeName('project slug', project.slug)}.md`, projectFile(project, text)),
      ),
    ),
    dir(
      'skills',
      content.skills.map((skill) =>
        file(`${assertSafeName('skill id', skill.id)}.txt`, skillFile(skill)),
      ),
    ),
    dir('dotfiles', [
      file(
        'README.md',
        [
          text.files.dotfilesReadme.replace('{url}', content.profile.setup.dotfilesRepo),
          text.files.dotfilesSetup,
          '',
        ].join('\n'),
      ),
      file('setup.txt', setupFile(content)),
    ]),
    file('achievements.txt', achievementsFile(content)),
  ]);
  return dir('/', [dir('home', [home])]);
}

/**
 * Turn what the visitor typed into one absolute path with no `.`, `..`, empty or trailing parts.
 * `~` and `~/…` mean the home folder; `..` never goes above the root. Another user's `~name` is a
 * name like any other.
 */
export function resolvePath(cwd: string, target: string): string {
  let base = cwd;
  let rest = target;
  if (target === '~' || target.startsWith('~/')) {
    base = HOME;
    rest = target.slice(1);
  } else if (target.startsWith('/')) {
    base = '/';
  }

  const segments: string[] = [];
  for (const part of `${base}/${rest}`.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') segments.pop();
    else segments.push(part);
  }
  return `/${segments.join('/')}`;
}

/** The last part of a path, or "/" for the root. */
export function pathBasename(path: string): string {
  if (path === '/') return '/';
  const parts = path.split('/').filter(Boolean);
  return parts[parts.length - 1] ?? '/';
}

/** The node at a normalized absolute path, or null. Dot segments are not understood here. */
export function lookup(root: VfsDir, path: string): VfsNode | null {
  if (!path.startsWith('/')) return null;
  let node: VfsNode = root;
  for (const part of path.split('/')) {
    if (part === '') continue;
    if (part === '.' || part === '..') return null;
    if (node.kind !== 'dir') return null;
    const next: VfsNode | undefined = node.children.get(part);
    if (!next) return null;
    node = next;
  }
  return node;
}
