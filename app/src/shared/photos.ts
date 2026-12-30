export interface Photo {
  /** An address inside Dockyard, or the picture itself */
  src: string;
  /** Who took it, and under which licence. Empty for the person's own. */
  by: string;
  licence: string;
  page: string;
  /** How bright it is where the text goes, from 0 to 1, if that is known */
  bright?: number;
  /** Why this one is here in place of the one that was asked for */
  note?: string;
}

const commons = (file: string) => `https://commons.wikimedia.org/wiki/File:${file.replaceAll(' ', '_')}_(Unsplash).jpg`;

/** The ones that come with Dockyard. All of them were given away under CC0. */
export const PHOTOS: readonly Photo[] = ([
  ['shore', 'Matthew Kane', 'Drone view of ocean waves 1', 0.49],
  ['swell', 'Austin Schmid', 'Blue ocean wave', 0.65],
  ['dusk', 'Kamil Manka', 'Ocean waves at Karwia beach', 0.70],
  ['stacks', 'Blair Fraser', 'Rough ocean crashing on beach', 0.72],
  ['embers', 'Mehmet Kürşat Değer', 'A mountain under the stars', 0.20],
  ['dunes', 'Jared Evans', 'Desert Skies', 0.30],
  ['tree', 'Jamie MacPherson', 'Man Tree Stars Cromarty', 0.19],
  ['trails', 'Jeff Golenski', 'Moving stars above Fryeburg', 0.44],
  ['redrock', 'Luke Pamer', 'Stars Hills Las Vegas', 0.03],
  ['clouds', 'Benjamin Child', 'Heavy cloud over mountains', 0.47],
  ['inlets', 'Roger Burkhard', 'Mountains and Lake in Bariloche', 0.72],
  ['highlands', 'Amy Hanley', 'Rural mountains with snow', 0.61],
] as const).map(([id, by, file, bright]) => ({ bright, src: `photos/${id}.webp`, by, licence: 'CC0', page: commons(file) }));
