import { existsSync } from "node:fs";
import path from "node:path";
import {
  ABOUT_HERO_ASSET_DIRECTORY,
  ABOUT_HERO_ASSET_FILES,
  ABOUT_HERO_FILM_META,
  type AboutHeroMedia,
} from "./about-hero.data";

/**
 * Server-only resolution of the owner's hero media.
 *
 * The About route is statically generated, so this runs once during the build:
 * the server HTML contains either the film, the approved still, or neither. It
 * deliberately imports `node:fs` and must never be imported by a client
 * component.
 *
 * Priority is scroll derivative → master → approved poster → code-native
 * optical plate. A poster without footage renders as a static hero with no
 * source and no playback control. No file is generated, copied or substituted
 * here.
 */

export function getAboutHeroMedia(): AboutHeroMedia {
  const directory = path.join(process.cwd(), "public", ABOUT_HERO_ASSET_DIRECTORY);

  const resolve = (file: string): string | null => {
    const onDisk = path.join(directory, file);
    return existsSync(onDisk) ? `/${ABOUT_HERO_ASSET_DIRECTORY}/${file}` : null;
  };

  const master = resolve(ABOUT_HERO_ASSET_FILES.desktop);
  const scrub = resolve(ABOUT_HERO_ASSET_FILES.scrub);
  const filmSource = scrub ?? master;
  const desktopPoster = resolve(ABOUT_HERO_ASSET_FILES.poster);

  return {
    film: filmSource
      ? {
          desktop: filmSource,
          master: master ?? undefined,
          mobile: resolve(ABOUT_HERO_ASSET_FILES.mobile) ?? undefined,
          poster: desktopPoster ?? undefined,
          posterConnected:
            resolve(ABOUT_HERO_ASSET_FILES.posterConnected) ?? undefined,
          posterMobile:
            resolve(ABOUT_HERO_ASSET_FILES.posterMobile) ?? undefined,
          fps: ABOUT_HERO_FILM_META.fps,
          frames: ABOUT_HERO_FILM_META.frames,
        }
      : null,
    poster: desktopPoster
      ? {
          desktop: desktopPoster,
          mobile:
            resolve(ABOUT_HERO_ASSET_FILES.posterMobile) ?? undefined,
        }
      : null,
  };
}
