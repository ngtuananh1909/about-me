import { getCollection, getEntry } from 'astro:content';
import type { Locale } from '../../i18n/locales';
import { getRelatedProjects } from '../projects/related';
import { sortProjectViews, toProjectDetailView, toProjectView } from './project-view';
import type {
  AchievementView,
  ExperienceView,
  HobbyView,
  ProfileView,
  ProjectDetailView,
  ProjectView,
  SkillCategoryView,
} from './types';

/** All project slugs, for static route generation. */
export async function getProjectSlugs(): Promise<string[]> {
  const entries = await getCollection('projects');
  return entries.map((entry) => entry.id).sort();
}

export async function getProjects(locale: Locale): Promise<ProjectView[]> {
  const entries = await getCollection('projects');
  return sortProjectViews(entries.map((entry) => toProjectView(entry.id, entry.data, locale)));
}

export async function getFeaturedProjects(locale: Locale): Promise<ProjectView[]> {
  const projects = await getProjects(locale);
  return projects.filter((project) => project.featured);
}

export async function getProjectDetail(
  slug: string,
  locale: Locale,
): Promise<ProjectDetailView | undefined> {
  const entry = await getEntry('projects', slug);
  if (!entry) return undefined;
  const related = getRelatedProjects(await getProjects(locale), slug);
  return toProjectDetailView(entry.id, entry.data, locale, related);
}

export async function getProfile(locale: Locale): Promise<ProfileView> {
  const entry = await getEntry('profile', 'main');
  if (!entry) throw new Error('src/content/profile.yaml must define a "main" entry');
  const { data } = entry;
  return {
    name: data.name,
    nickname: data.nickname,
    roles: [...data.roles[locale]],
    intro: data.intro[locale],
    education: data.education[locale],
    portrait: data.portrait,
    portraitAlt: data.portraitAlt[locale],
    animeAvatar: data.animeAvatar,
    animeAvatarAlt: data.animeAvatarAlt?.[locale],
    githubLogin: data.githubLogin,
    codeforcesHandle: data.codeforcesHandle,
    links: { ...data.links },
    setup: {
      ...data.setup,
      screenshotAlt: data.setup.screenshotAlt?.[locale],
    },
    currentFocus: data.currentFocus?.[locale],
  };
}

export async function getSkillCategories(locale: Locale): Promise<SkillCategoryView[]> {
  const [entries, projects] = await Promise.all([getCollection('skills'), getProjects(locale)]);
  const bySlug = new Map(projects.map((project) => [project.slug, project]));
  return entries
    .sort((a, b) => a.data.order - b.data.order)
    .map((entry) => ({
      id: entry.id,
      title: entry.data.title[locale],
      description: entry.data.description[locale],
      skills: [...entry.data.skills],
      evidence: entry.data.evidence.flatMap((slug) => {
        const project = bySlug.get(slug);
        if (!project) throw new Error(`Skill "${entry.id}" cites unknown project "${slug}"`);
        return [project];
      }),
    }));
}

export async function getExperience(locale: Locale): Promise<ExperienceView[]> {
  const entries = await getCollection('experience');
  return entries
    .sort((a, b) => a.data.order - b.data.order)
    .map((entry) => ({
      id: entry.id,
      name: entry.data.name,
      role: entry.data.role[locale],
      period: entry.data.period,
      summary: entry.data.summary[locale],
      stack: [...entry.data.stack],
      repos: [...entry.data.repos],
    }));
}

export async function getAchievements(locale: Locale): Promise<AchievementView[]> {
  const entries = await getCollection('achievements');
  return entries
    .sort((a, b) => a.data.order - b.data.order)
    .map((entry) => ({
      id: entry.id,
      title: entry.data.title[locale],
      caption: entry.data.caption[locale],
      year: entry.data.year,
      image: entry.data.image,
      alt: entry.data.alt[locale],
      verification: entry.data.verification,
    }));
}

export async function getHobbies(locale: Locale): Promise<HobbyView[]> {
  const entries = await getCollection('hobbies');
  return entries
    .sort((a, b) => a.data.order - b.data.order)
    .map((entry) => ({
      id: entry.id,
      title: entry.data.title,
      description: entry.data.description[locale],
      image: entry.data.image,
      alt: entry.data.alt?.[locale],
    }));
}
