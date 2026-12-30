// What Google asks of structured data before it shows a richer result: https://developers.google.com/search/docs/appearance/structured-data
import { type Facts, typesOf } from './facts.ts';

type Need = string | string[]; // in a list, one of them is enough
interface Rule { needs: Need[]; better: string[]; note?: string }
const ARTICLE: Rule = { needs: [], better: ['headline', 'image', 'datePublished', 'dateModified', 'author'] };
const PLACE: Rule = { needs: ['name', 'address'], better: ['telephone', 'openingHoursSpecification', 'geo', 'url', 'image', 'priceRange'] };
export const RULES: Record<string, Rule> = {
  Article: ARTICLE, NewsArticle: ARTICLE, BlogPosting: ARTICLE, TechArticle: ARTICLE,
  Product: { needs: ['name', ['offers', 'review', 'aggregateRating']], better: ['image', 'description', 'brand', 'sku', 'offers', 'aggregateRating'] },
  Offer: { needs: [['price', 'priceSpecification']], better: ['priceCurrency', 'availability'] }, AggregateOffer: { needs: ['lowPrice', 'priceCurrency'], better: ['highPrice', 'offerCount'] },
  BreadcrumbList: { needs: ['itemListElement'], better: [] }, ListItem: { needs: ['position'], better: [] },
  FAQPage: { needs: ['mainEntity'], better: [], note: 'Google shows questions and answers only for well-known health and government sites. Others may still read them.' }, QAPage: { needs: ['mainEntity'], better: [] }, Question: { needs: ['name', ['acceptedAnswer', 'suggestedAnswer', 'answerCount']], better: [] },
  HowTo: { needs: ['name', 'step'], better: [], note: 'Google no longer shows steps in its results.' },
  Event: { needs: ['name', 'startDate', 'location'], better: ['endDate', 'image', 'description', 'offers', 'eventStatus', 'organizer'] },
  JobPosting: { needs: ['title', 'description', 'datePosted', 'hiringOrganization', ['jobLocation', 'applicantLocationRequirements']], better: ['validThrough', 'employmentType', 'baseSalary'] },
  LocalBusiness: PLACE, Restaurant: PLACE, Store: PLACE, Hotel: PLACE, Dentist: PLACE, MedicalClinic: PLACE,
  Organization: { needs: [], better: ['name', 'url', 'logo', 'sameAs', 'contactPoint'] }, WebSite: { needs: ['name', 'url'], better: [] }, Person: { needs: ['name'], better: ['url'] },
  Recipe: { needs: ['name', 'image'], better: ['author', 'prepTime', 'cookTime', 'recipeIngredient', 'recipeInstructions', 'aggregateRating', 'nutrition'] },
  VideoObject: { needs: ['name', 'thumbnailUrl', 'uploadDate'], better: ['description', 'duration', 'contentUrl'] },
  Review: { needs: ['author', 'reviewRating'], better: ['datePublished'] }, AggregateRating: { needs: ['ratingValue', ['ratingCount', 'reviewCount']], better: ['bestRating'] },
  SoftwareApplication: { needs: ['name', 'offers', ['aggregateRating', 'review']], better: ['applicationCategory', 'operatingSystem'] }, WebApplication: { needs: ['name', 'offers', ['aggregateRating', 'review']], better: ['applicationCategory', 'operatingSystem'] }, MobileApplication: { needs: ['name', 'offers', ['aggregateRating', 'review']], better: ['applicationCategory', 'operatingSystem'] },
  Course: { needs: ['name', 'description'], better: ['provider'] }, Dataset: { needs: ['name', 'description'], better: ['license', 'creator'] }, Book: { needs: ['name', 'author'], better: ['isbn'] },
};
const has = (o: Record<string, unknown>, k: string) => { const v = o[k]; return v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length); };
export function checkSchema(p: Facts): { missing: string[]; better: string[]; notes: string[]; types: string[] } {
  const out = { missing: new Set<string>(), better: new Set<string>(), notes: new Set<string>(), types: new Set<string>(p.micro) };
  for (const o of p.ld.flatMap((x) => x.things)) for (const t of typesOf(o)) {
    out.types.add(t);
    const r = Object.hasOwn(RULES, t) ? RULES[t]! : null;
    // One that only points to another by its name says the rest there
    if (!r || (has(o, '@id') && Object.keys(o).length <= 3)) continue;
    const name = typeof o.name === 'string' ? ` “${o.name.slice(0, 40)}”` : typeof o.headline === 'string' ? ` “${o.headline.slice(0, 40)}”` : '';
    const lack = r.needs.filter((n) => ![n].flat().some((k) => has(o, k)));
    if (lack.length) out.missing.add(`${t}${name}: ${lack.map((n) => [n].flat().join(' or ')).join(', ')}`);
    const more = r.better.filter((k) => !has(o, k));
    if (more.length) out.better.add(`${t}${name}: ${more.join(', ')}`);
    if (r.note) out.notes.add(r.note);
  }
  return { missing: [...out.missing], better: [...out.better], notes: [...out.notes], types: [...out.types] };
}
