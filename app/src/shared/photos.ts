export interface Photo {
  /** An address inside Dockyard, or the picture itself */
  src: string;
  /** Who took it, and under which licence. Empty for the person's own. */
  by: string;
  licence: string;
  page: string;
  /** Why this one is here in place of the one that was asked for */
  note?: string;
}

const commons = (file: string) => `https://commons.wikimedia.org/wiki/File:${file.replaceAll(' ', '_')}_(Unsplash).jpg`;

/** The ones that come with Dockyard. All of them were given away under CC0. */
export const PHOTOS: readonly Photo[] = ([
  ['shore', 'Matthew Kane', 'Drone view of ocean waves 1'],
  ['swell', 'Austin Schmid', 'Blue ocean wave'],
  ['dusk', 'Kamil Manka', 'Ocean waves at Karwia beach'],
  ['stacks', 'Blair Fraser', 'Rough ocean crashing on beach'],
  ['embers', 'Mehmet Kürşat Değer', 'A mountain under the stars'],
  ['dunes', 'Jared Evans', 'Desert Skies'],
  ['tree', 'Jamie MacPherson', 'Man Tree Stars Cromarty'],
  ['trails', 'Jeff Golenski', 'Moving stars above Fryeburg'],
  ['redrock', 'Luke Pamer', 'Stars Hills Las Vegas'],
  ['clouds', 'Benjamin Child', 'Heavy cloud over mountains'],
  ['inlets', 'Roger Burkhard', 'Mountains and Lake in Bariloche'],
  ['highlands', 'Amy Hanley', 'Rural mountains with snow'],
] as const).map(([id, by, file]) => ({ src: `photos/${id}.webp`, by, licence: 'CC0', page: commons(file) }));
