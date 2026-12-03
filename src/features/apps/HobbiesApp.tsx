import { Gamepad2, Sparkles } from 'lucide-react';
import type { Dictionary } from '../../i18n';
import { formatMessage } from '../../i18n/format';
import { openImageViewer } from '../../lib/image-viewer';
import type { AnimeAvatar, DesktopHobbyItem } from '../desktop/types';

export interface HobbiesAppProps {
  hobbies: readonly DesktopHobbyItem[];
  strings: Dictionary['desktop']['hobbiesApp'];
  avatarPlaceholder: string;
  animeAvatar?: AnimeAvatar;
}

export function HobbiesApp({ hobbies, strings, avatarPlaceholder, animeAvatar }: HobbiesAppProps) {
  return (
    <div className="flex h-full min-h-0 flex-col gap-gutter-md overflow-y-auto p-gutter-md text-on-surface">
      <div className="flex items-center gap-gutter-sm">
        <Gamepad2 size={18} aria-hidden="true" className="text-primary" />
        <h2 className="font-display text-title-md font-semibold">{strings.heading}</h2>
      </div>

      <ul className="grid gap-gutter-sm sm:grid-cols-2">
        {hobbies.map((hobby) => (
          <li
            key={hobby.id}
            className="flex flex-col gap-gutter-sm rounded-md border border-outline-variant bg-surface-container p-gutter-md"
          >
            {hobby.image && (
              <button
                type="button"
                aria-label={formatMessage(strings.viewImage, { title: hobby.title })}
                onClick={(event) =>
                  openImageViewer(
                    {
                      src: hobby.image!.fullSrc,
                      alt: hobby.image!.alt,
                      title: hobby.title,
                      caption: hobby.description,
                    },
                    event.currentTarget,
                  )
                }
                className="overflow-hidden rounded-control border border-outline-variant bg-surface-container-lowest focus-visible:outline-2 focus-visible:outline-primary"
              >
                <img
                  src={hobby.image.thumbSrc}
                  alt={hobby.image.alt}
                  className="aspect-video w-full object-cover"
                />
              </button>
            )}
            <h3 className="font-display text-title-sm font-semibold text-on-surface">
              {hobby.title}
            </h3>
            <p className="text-body-sm text-on-surface-variant">{hobby.description}</p>
          </li>
        ))}

        <li className="flex flex-col justify-between gap-gutter-sm rounded-md border border-dashed border-outline-variant bg-surface-container-lowest p-gutter-md">
          <div className="flex items-center gap-2">
            <Sparkles size={16} aria-hidden="true" className="text-primary" />
            <h3 className="font-display text-title-sm font-semibold text-on-surface">
              {strings.animeHeading}
            </h3>
          </div>
          {animeAvatar ? (
            <img
              src={animeAvatar.src}
              alt={animeAvatar.alt}
              className="h-28 w-28 rounded-control border border-outline-variant object-cover"
            />
          ) : (
            <p className="text-body-sm text-on-surface-variant">{avatarPlaceholder}</p>
          )}
        </li>
      </ul>
    </div>
  );
}
