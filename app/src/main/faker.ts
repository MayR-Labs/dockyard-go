// The people that don't exist. It is large, so it is read only when somebody wants one
import { base, de, en, en_GB, en_GH, en_IN, en_NG, en_US, en_ZA, es, Faker, fr, ja, type LocaleDefinition, pt_BR } from '@faker-js/faker';
import { type Answer, answers, type Field, persona, type Region } from '../shared/fake.ts';

const LOCALES: Record<Region, LocaleDefinition[]> = { NG: [en_NG], GH: [en_GH], ZA: [en_ZA], IN: [en_IN], US: [en_US], GB: [en_GB], DE: [de], FR: [fr], ES: [es], BR: [pt_BR], JP: [ja] };
export const fake = (fields: Field[], region: Region): Answer[] => { const f = new Faker({ locale: [...LOCALES[region], en, base] }); return answers(f, persona(f, region), fields); };
/** Words for a password that one can remember */
export const words = (): string[] => Object.values(en.word ?? {}).flat().filter((w): w is string => typeof w === 'string');
/** A page often asks for the rest of the same form, when a country has brought its states */
export function again(): (fields: Field[], region: Region) => Answer[] {
  let who: { f: Faker; p: ReturnType<typeof persona>; region: Region } | null = null;
  return (fields, region) => { if (who?.region !== region) { const f = new Faker({ locale: [...LOCALES[region], en, base] }); who = { f, p: persona(f, region), region }; } return answers(who.f, who.p, fields); };
}
