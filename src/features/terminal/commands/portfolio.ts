/**
 * Portfolio and navigation commands: projects, skills, neofetch, open, exit.
 * Pure functions that read `ctx.content` and emit lines or a `TerminalEffect`.
 */
import { formatMessage } from '../../../i18n/format';
import { localizePath } from '../../../i18n/paths';
import { APP_IDS, isAppId } from '../../desktop/app-meta';
import { error, type CommandContext, type OutputLine, type TerminalCommand } from '../registry';

function formatUptime(startedAt: Date, now: Date): string {
  const totalSeconds = Math.max(0, Math.floor((now.getTime() - startedAt.getTime()) / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}

function isSafeHttpsUrl(value: string | undefined): value is string {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function openTargets(ctx: CommandContext): string[] {
  const targets: string[] = [...APP_IDS, ...ctx.content.projects.map((p) => p.slug)];
  if (isSafeHttpsUrl(ctx.content.profile.github)) targets.push('github');
  if (isSafeHttpsUrl(ctx.content.profile.leetcode)) targets.push('leetcode');
  return targets;
}

const projects: TerminalCommand = {
  name: 'projects',
  summaryKey: 'projects',
  run(_args, ctx) {
    const { projects: items, text } = ctx.content;
    if (items.length === 0) {
      return { lines: [{ text: text.portfolio.noProjects, tone: 'muted' }] };
    }
    const slugWidth = Math.max(...items.map((p) => p.slug.length));
    const lines: OutputLine[] = items.map((p) => {
      const sample = p.sample ? ` [${text.portfolio.sampleTag}]` : '';
      return { text: `${p.slug.padEnd(slugWidth)}  ${p.title} (${p.kindLabel})${sample}` };
    });
    return { lines };
  },
};

const skills: TerminalCommand = {
  name: 'skills',
  summaryKey: 'skills',
  run(_args, ctx) {
    const lines: OutputLine[] = [];
    ctx.content.skills.forEach((group, index) => {
      if (index > 0) lines.push({ text: '' });
      lines.push({ text: group.title });
      lines.push({ text: `  ${group.skills.join(', ')}`, tone: 'muted' });
    });
    return { lines };
  },
};

const neofetch: TerminalCommand = {
  name: 'neofetch',
  summaryKey: 'neofetch',
  run(_args, ctx) {
    const { setup } = ctx.content.profile;
    const { neofetch: labels } = ctx.text;
    const rows: Array<[string, string]> = [
      [labels.os, setup.os],
      [labels.wm, setup.desktop],
      [labels.terminal, setup.terminal],
      [labels.shell, setup.shell],
      [labels.editor, setup.editor],
      [labels.host, labels.hostValue],
      [labels.uptime, formatUptime(ctx.startedAt, ctx.now())],
    ];
    const width = Math.max(...rows.map(([k]) => k.length));
    return {
      lines: [
        { text: labels.title },
        { text: '-'.repeat(labels.title.length), tone: 'muted' },
        ...rows.map(([k, v]) => ({ text: `${k.padEnd(width)}  ${v}` })),
      ],
    };
  },
};

const open: TerminalCommand = {
  name: 'open',
  summaryKey: 'open',
  complete: (partial, argIndex, ctx) =>
    argIndex === 0 ? openTargets(ctx).filter((target) => target.startsWith(partial)) : [],
  run(args, ctx) {
    const { text, content, locale } = ctx;
    const target = args[0]?.trim();
    const valid = openTargets(ctx);

    if (!target) {
      return {
        lines: [
          { text: text.open.usage },
          { text: formatMessage(text.open.targets, { targets: valid.join(', ') }), tone: 'muted' },
        ],
      };
    }

    if (isAppId(target)) {
      return {
        lines: [{ text: formatMessage(text.open.openingApp, { app: target }), tone: 'muted' }],
        effect: { type: 'open-app', appId: target },
      };
    }

    const project = content.projects.find((p) => p.slug === target);
    if (project) {
      return {
        lines: [
          { text: formatMessage(text.open.openingLink, { target: project.title }), tone: 'muted' },
        ],
        effect: { type: 'navigate', href: localizePath(`/projects/${project.slug}/`, locale) },
      };
    }

    if (target === 'github' && isSafeHttpsUrl(content.profile.github)) {
      return {
        lines: [
          { text: formatMessage(text.open.openingLink, { target: 'GitHub' }), tone: 'muted' },
        ],
        effect: { type: 'navigate', href: content.profile.github, external: true },
      };
    }

    if (target === 'leetcode' && isSafeHttpsUrl(content.profile.leetcode)) {
      return {
        lines: [
          { text: formatMessage(text.open.openingLink, { target: 'LeetCode' }), tone: 'muted' },
        ],
        effect: { type: 'navigate', href: content.profile.leetcode, external: true },
      };
    }

    return {
      lines: [
        error(formatMessage(text.open.unknown, { target })),
        { text: text.open.usage },
        { text: formatMessage(text.open.targets, { targets: valid.join(', ') }), tone: 'muted' },
      ],
    };
  },
};

const exit: TerminalCommand = {
  name: 'exit',
  summaryKey: 'exit',
  run(_args, ctx) {
    return {
      lines: [{ text: ctx.text.open.exitMessage, tone: 'muted' }],
      effect: { type: 'exit' },
    };
  },
};

const github: TerminalCommand = {
  name: 'github',
  summaryKey: 'github',
  run(_args, ctx) {
    const repoCount =
      ctx.content.stats?.github?.publicRepos ??
      ctx.content.projects.filter((p) => !p.sample).length;
    return {
      lines: [
        {
          text: formatMessage(ctx.text.portfolio.githubRepos, { count: repoCount }),
        },
        { text: ctx.content.profile.github, tone: 'muted' },
      ],
    };
  },
};

const codeforces: TerminalCommand = {
  name: 'codeforces',
  summaryKey: 'codeforces',
  run(_args, ctx) {
    const cf = ctx.content.stats?.codeforces;
    if (cf && cf !== 'not-configured') {
      return {
        lines: [
          { text: `${cf.handle}: ${cf.rating} (${cf.rank})` },
          { text: `Max: ${cf.maxRating} (${cf.maxRank})`, tone: 'muted' },
        ],
      };
    }
    return {
      lines: [
        { text: ctx.text.portfolio.codeforcesNotConfigured },
        ...(ctx.content.profile.leetcode
          ? [{ text: ctx.content.profile.leetcode, tone: 'muted' as const }]
          : []),
      ],
    };
  },
};

export const portfolioCommands: readonly TerminalCommand[] = [
  projects,
  skills,
  neofetch,
  open,
  exit,
  github,
  codeforces,
];
