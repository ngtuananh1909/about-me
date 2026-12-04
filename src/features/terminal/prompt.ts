import { HOME } from './vfs';

/** The prompt for a working directory: `billy@arch:~$` at home, `billy@arch:~/projects$` below it. */
export function promptFor(cwd: string): string {
  const shown =
    cwd === HOME ? '~' : cwd.startsWith(`${HOME}/`) ? `~${cwd.slice(HOME.length)}` : cwd;
  return `billy@arch:${shown}$`;
}
