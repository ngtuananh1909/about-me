import type { Dictionary } from '../../i18n';
import type { ProfileView } from './types';

export interface ContactLinkItem {
  key: 'email' | 'github' | 'leetcode' | 'linkedin' | 'discord' | 'facebook' | 'gravatar' | 'kofi';
  label: string;
  href: string;
}

/** Builds the ordered list of verified contact links from profile data and localized labels. */
export function buildContactLinks(
  links: ProfileView['links'],
  labels: Dictionary['footer'],
): ContactLinkItem[] {
  const candidates: Array<ContactLinkItem | false | undefined> = [
    { key: 'email', label: labels.email, href: links.email },
    { key: 'github', label: labels.github, href: links.github },
    links.leetcode ? { key: 'leetcode', label: labels.leetcode, href: links.leetcode } : false,
    links.linkedin ? { key: 'linkedin', label: labels.linkedin, href: links.linkedin } : false,
    links.discord ? { key: 'discord', label: labels.discord, href: links.discord } : false,
    links.facebook ? { key: 'facebook', label: labels.facebook, href: links.facebook } : false,
    links.gravatar ? { key: 'gravatar', label: labels.gravatar, href: links.gravatar } : false,
    links.kofi ? { key: 'kofi', label: labels.kofi, href: links.kofi } : false,
  ];
  return candidates.filter((item): item is ContactLinkItem => Boolean(item));
}
