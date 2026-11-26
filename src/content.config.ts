import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import {
  createAchievementSchema,
  createHobbySchema,
  createProfileSchema,
  createProjectSchema,
  experienceSchema,
  skillCategorySchema,
} from './lib/content/schemas';

// One YAML file per project, so adding a project means adding a file in src/content/projects/.
const projects = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/projects' }),
  schema: ({ image }) => createProjectSchema(image),
});

// The remaining collections are keyed YAML files: the top-level key is the entry id.
const profile = defineCollection({
  loader: file('src/content/profile.yaml'),
  schema: ({ image }) => createProfileSchema(image),
});

const skills = defineCollection({
  loader: file('src/content/skills.yaml'),
  schema: skillCategorySchema,
});

const experience = defineCollection({
  loader: file('src/content/experience.yaml'),
  schema: experienceSchema,
});

const achievements = defineCollection({
  loader: file('src/content/achievements.yaml'),
  schema: ({ image }) => createAchievementSchema(image),
});

const hobbies = defineCollection({
  loader: file('src/content/hobbies.yaml'),
  schema: ({ image }) => createHobbySchema(image),
});

export const collections = { projects, profile, skills, experience, achievements, hobbies };
