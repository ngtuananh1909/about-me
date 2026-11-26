import {
  Activity,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChartColumn,
  Check,
  Command,
  Download,
  FolderCode,
  Gamepad2,
  Globe,
  ImageIcon,
  Languages,
  LayoutGrid,
  LogOut,
  Mail,
  Menu,
  Monitor,
  Moon,
  QrCode,
  Search,
  SearchX,
  SquareTerminal,
  Sun,
  Terminal,
  UserRound,
  X,
} from 'lucide-react';
import type { ComponentType } from 'react';
import { GithubIcon } from './brand-icons';

export interface IconProps {
  size?: number;
  className?: string;
  strokeWidth?: number;
}

/** Icons used by Astro components. React features import from lucide-react directly. */
export const iconRegistry = {
  activity: Activity,
  'arrow-left': ArrowLeft,
  'arrow-right': ArrowRight,
  'arrow-up-right': ArrowUpRight,
  chart: ChartColumn,
  check: Check,
  command: Command,
  download: Download,
  'folder-code': FolderCode,
  gamepad: Gamepad2,
  github: GithubIcon,
  globe: Globe,
  image: ImageIcon,
  languages: Languages,
  'layout-grid': LayoutGrid,
  'log-out': LogOut,
  mail: Mail,
  menu: Menu,
  monitor: Monitor,
  moon: Moon,
  'qr-code': QrCode,
  search: Search,
  'search-x': SearchX,
  'square-terminal': SquareTerminal,
  sun: Sun,
  terminal: Terminal,
  person: UserRound,
  close: X,
} satisfies Record<string, ComponentType<IconProps>>;

export type IconName = keyof typeof iconRegistry;
