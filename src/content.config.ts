import { defineCollection } from 'astro:content';
import { file } from 'astro/loaders';
import {
  createAchievementSchema,
  createHobbySchema,
  createProfileSchema,
  createProjectSchema,
  experienceSchema,
  skillCategorySchema,
} from './lib/content/schemas';

const PORTFOLIO_PATH = 'src/content/portfolio.json';

function portfolioSection(section: string) {
  return (text: string) =>
    (JSON.parse(text) as Record<string, Record<string, Record<string, unknown>>>)[section] ?? {};
}

const projects = defineCollection({
  loader: file(PORTFOLIO_PATH, { parser: portfolioSection('projects') }),
  schema: ({ image }) => createProjectSchema(image),
});

const profile = defineCollection({
  loader: file(PORTFOLIO_PATH, { parser: portfolioSection('profile') }),
  schema: ({ image }) => createProfileSchema(image),
});

const skills = defineCollection({
  loader: file(PORTFOLIO_PATH, { parser: portfolioSection('skills') }),
  schema: skillCategorySchema,
});

const experience = defineCollection({
  loader: file(PORTFOLIO_PATH, { parser: portfolioSection('experience') }),
  schema: experienceSchema,
});

const achievements = defineCollection({
  loader: file(PORTFOLIO_PATH, { parser: portfolioSection('achievements') }),
  schema: ({ image }) => createAchievementSchema(image),
});

const hobbies = defineCollection({
  loader: file(PORTFOLIO_PATH, { parser: portfolioSection('hobbies') }),
  schema: ({ image }) => createHobbySchema(image),
});

export const collections = { projects, profile, skills, experience, achievements, hobbies };
