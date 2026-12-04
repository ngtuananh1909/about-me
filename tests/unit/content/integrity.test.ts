import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { z } from 'astro/zod';
import { describe, expect, it } from 'vitest';
import {
  createAchievementSchema,
  createHobbySchema,
  createProfileSchema,
  createProjectSchema,
  experienceSchema,
  skillCategorySchema,
} from '../../../src/lib/content/schemas';
import {
  CONTENT_DIR,
  PORTFOLIO_FILE,
  collectStrings,
  readKeyed,
  readPortfolio,
  readProjectFiles,
  resolveImage,
} from './helpers';

const imageStub = () => z.string().min(1);
const projectSchema = createProjectSchema(imageStub);

const projects = readProjectFiles();
const bySlug = new Map(projects.map((project) => [project.slug, project]));

const FEATURED_ORDER = [
  'smart5',
  'deadline-slayer',
  'tool-check-tkb',
  'finpilot',
  'scrum',
  'form-filled',
  'my-hyprland',
];

describe('projects', () => {
  it('contains the eight migrated projects', () => {
    expect(projects.map((project) => project.slug)).toEqual(
      [...FEATURED_ORDER, 'billy-portfolio'].sort(),
    );
  });

  it.each(projects.map((project) => [project.slug, project] as const))(
    '%s parses against the project schema',
    (_slug, project) => {
      const result = projectSchema.safeParse(project.data);
      expect(result.success, result.success ? '' : JSON.stringify(result.error.issues)).toBe(true);
    },
  );

  it('orders featured projects 1 to 7 with exactly one feature card', () => {
    const featured = projects
      .map((project) => ({
        slug: project.slug,
        featured: (project.data.featured ?? null) as { order: number; size: string } | null,
      }))
      .filter((entry) => entry.featured)
      .sort((a, b) => a.featured!.order - b.featured!.order);
    expect(featured.map((entry) => entry.slug)).toEqual(FEATURED_ORDER);
    expect(featured.map((entry) => entry.featured!.order)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(featured.filter((entry) => entry.featured!.size === 'feature')).toHaveLength(1);
    expect(featured[0].featured!.size).toBe('feature');
  });

  it('keeps Smart5 as a published NCKH-Ethostech research project', () => {
    const smart5 = bySlug.get('smart5')!.data as {
      sample?: boolean;
      status?: string;
      links?: Record<string, string>;
      featured?: unknown;
    };
    expect(smart5.sample).toBe(false);
    expect(smart5.status).toBe('in-development');
    expect(smart5.links?.repo).toBe('https://github.com/NCKH-Ethostech');
    expect(smart5.featured).toBeDefined();
  });

  it('marks no projects as sample content', () => {
    const samples = projects.filter((project) => project.data.sample === true);
    expect(samples).toEqual([]);
  });

  it('never invents metrics or outcomes for projects without verified results', () => {
    for (const project of projects) {
      const results = project.data.results as { en?: string[] } | undefined;
      expect(results, `${project.slug} should not list results`).toBeUndefined();
    }
  });

  it('points cover images at files that exist', () => {
    for (const project of projects) {
      if (typeof project.data.cover === 'string') {
        expect(existsSync(resolveImage(project.file, project.data.cover))).toBe(true);
      }
    }
  });
});

describe('profile', () => {
  const profileEntries = readKeyed('profile.yaml');
  const profileFile = path.join(CONTENT_DIR, 'profile.yaml');
  const profile = profileEntries.main as Record<string, unknown>;

  it('parses against the profile schema', () => {
    const result = createProfileSchema(imageStub).safeParse(profile);
    expect(result.success, result.success ? '' : JSON.stringify(result.error.issues)).toBe(true);
  });

  it('uses the approved contact details and has no Codeforces handle', () => {
    const links = profile.links as Record<string, string>;
    expect(links.email).toBe('mailto:nta1909k7@gmail.com');
    expect(links.github).toBe('https://github.com/ngtuananh1909');
    expect(profile.codeforcesHandle).toBeUndefined();
    expect(links.codeforces).toBeUndefined();
    expect(links.linkedin).toBe('https://www.linkedin.com/in/billytuanh/');
    expect(links.resume).toBeUndefined();
  });

  it('uses a square headshot crop derived from the avatar4 photo', () => {
    const portrait = resolveImage(profileFile, profile.portrait as string);
    expect(existsSync(portrait)).toBe(true);
    const bytes = readFileSync(portrait);
    expect(bytes.subarray(0, 3).toString('hex')).toBe('ffd8ff'); // JPEG
    // JPEG SOF0/SOF2 marker holds height then width, big-endian.
    const sof = bytes.findIndex(
      (byte, i) => byte === 0xff && (bytes[i + 1] === 0xc0 || bytes[i + 1] === 0xc2),
    );
    const height = bytes.readUInt16BE(sof + 5);
    const width = bytes.readUInt16BE(sof + 7);
    expect(width).toBe(height);
    expect(width).toBeGreaterThanOrEqual(320);
  });

  it('keeps the original full-frame photo byte-identical to public/assets/avatar4.png', () => {
    const original = readFileSync('public/assets/avatar4.png');
    const copy = readFileSync(path.join(CONTENT_DIR, '../assets/profile/portrait.jpg'));
    expect(copy.equals(original)).toBe(true);
  });

  it('describes the current Arch Linux setup, not the old Ubuntu one', () => {
    const setup = profile.setup as Record<string, string>;
    expect(setup.os).toBe('Arch Linux');
    expect(setup.desktop).toBe('Hyprland');
    expect(JSON.stringify(profile)).not.toMatch(/ubuntu/i);
  });
});

describe('skills', () => {
  const entries = Object.entries(readKeyed('skills.yaml'));

  it('has the seven practical categories without proficiency percentages', () => {
    expect(entries.map(([id]) => id)).toEqual([
      'languages',
      'frontend',
      'backend',
      'databases',
      'systems-devops',
      'testing-practices',
      'algorithms',
    ]);
    for (const [, entry] of entries) {
      expect(skillCategorySchema.safeParse(entry).success).toBe(true);
      expect(JSON.stringify(entry)).not.toMatch(/\d+\s?%/);
    }
  });

  it('links evidence only to projects that exist', () => {
    for (const [id, entry] of entries) {
      for (const slug of (entry as { evidence: string[] }).evidence) {
        expect(bySlug.has(slug), `${id} evidence "${slug}"`).toBe(true);
      }
    }
  });
});

describe('experience', () => {
  const entries = Object.values(readKeyed('experience.yaml'));

  it('lists the three university team projects, never employment', () => {
    expect(entries).toHaveLength(3);
    for (const entry of entries) {
      expect(experienceSchema.safeParse(entry).success).toBe(true);
    }
    expect(entries.map((entry) => (entry as { name: string }).name)).toEqual([
      'Smart5',
      'SWT-TB',
      'SWT-CMN',
    ]);
  });
});

describe('achievements', () => {
  const entries = Object.values(readKeyed('achievements.yaml'));
  const file = path.join(CONTENT_DIR, 'achievements.yaml');

  it('has four certificate items with existing images', () => {
    expect(entries).toHaveLength(4);
    const schema = createAchievementSchema(imageStub);
    for (const entry of entries) {
      const parsed = schema.safeParse(entry);
      expect(parsed.success, parsed.success ? '' : JSON.stringify(parsed.error.issues)).toBe(true);
      expect(existsSync(resolveImage(file, (entry as { image: string }).image))).toBe(true);
    }
  });

  it('does not repeat the old "National" claims that the certificates contradict', () => {
    const text = collectStrings(entries).join('\n');
    expect(text).not.toMatch(/national/i);
    expect(text).not.toMatch(/quốc gia/i);
  });
});

describe('hobbies', () => {
  const entries = Object.values(readKeyed('hobbies.yaml'));
  const file = path.join(CONTENT_DIR, 'hobbies.yaml');

  it('lists the games and only references images that exist', () => {
    const schema = createHobbySchema(imageStub);
    expect(entries.map((entry) => (entry as { title: string }).title)).toEqual([
      'Genshin Impact',
      'Liên Quân Mobile',
      'Wuthering Waves',
    ]);
    for (const entry of entries) {
      expect(schema.safeParse(entry).success).toBe(true);
      const image = (entry as { image?: string }).image;
      if (image) expect(existsSync(resolveImage(file, image))).toBe(true);
    }
  });
});

// Review 1, I-4. The Billy Portfolio case study describes this site. It must not describe a
// feature before the route that delivers it exists, or a merge made too early would publish a
// claim that is false. `scripts/pending-routes.json` lists the routes that are still to come.
describe('claims about features that are not built yet', () => {
  const pending = JSON.parse(readFileSync('scripts/pending-routes.json', 'utf8')) as string[];
  const portfolioText = collectStrings(bySlug.get('billy-portfolio')!.data).join('\n');

  const claims = [
    {
      route: '/desktop/',
      feature: 'the Developer Mode desktop, terminal and window manager',
      pattern:
        /developer mode|desktop|terminal|window manager|hyprland|trình quản lý cửa sổ|hệ thống tệp ảo|chế độ developer/i,
    },
    {
      route: '/tools/qr/',
      feature: 'the QR tool',
      pattern: /\bQR\b/,
    },
  ];

  it.each(claims)('does not describe $feature while $route is still pending', (claim) => {
    // Guard: if the route is no longer pending the feature exists and the text may mention it.
    if (!pending.includes(claim.route)) return;
    expect(portfolioText).not.toMatch(claim.pattern);
  });

  it('still describes the parts that exist', () => {
    expect(portfolioText).toMatch(/command palette/i);
    expect(portfolioText).toMatch(/typed content layer/i);
  });
});

describe('cross-file rules', () => {
  const allProjects = projects.map((project) => project.data);
  const allStrings = collectStrings([
    allProjects,
    readKeyed('profile.yaml'),
    readKeyed('skills.yaml'),
    readKeyed('experience.yaml'),
    readKeyed('achievements.yaml'),
    readKeyed('hobbies.yaml'),
  ]);

  it('never contains a phone number or tel: link', () => {
    const text = allStrings.join('\n');
    expect(text).not.toMatch(/tel:/i);
    expect(text).not.toMatch(/\+?84[\s.-]?\d{3}[\s.-]?\d{3}[\s.-]?\d{3}/);
    expect(text).not.toMatch(/799\s?389\s?161/);
    expect(text).not.toMatch(/phone/i);
  });

  it('never contains the other, unapproved email address', () => {
    expect(allStrings.join('\n')).not.toContain('tuananh190907');
  });

  it('only uses https or mailto URLs', () => {
    const urls = allStrings.filter((value) => /^[a-z][a-z0-9+.-]*:/i.test(value));
    for (const url of urls) {
      expect(url, url).toMatch(/^(https:\/\/|mailto:)/);
    }
  });

  it('has a non-empty sources list on every project', () => {
    for (const project of projects) {
      expect((project.data.sources as string[]).length, project.slug).toBeGreaterThan(0);
    }
  });

  it('keeps the Smart5 repository private: no GitHub link mentions it', () => {
    expect(allStrings.some((value) => /github\.com\/[^\s]*smart5/i.test(value))).toBe(false);
  });

  it('parses portfolio.json with all six sections', () => {
    const portfolio = readPortfolio();
    for (const section of [
      'profile',
      'projects',
      'skills',
      'experience',
      'achievements',
      'hobbies',
    ]) {
      expect(portfolio[section], `${PORTFOLIO_FILE} missing ${section}`).toBeDefined();
    }
  });
});
