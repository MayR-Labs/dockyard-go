// Where somebody can get a database of their own, and how. Read in their own documentation on 30 December 2026.
// The website has the same, taken from here with its scripts/sync-app.mjs

import { LINKS } from './about.ts';

export interface Guide {
  id: string;
  name: string;
  kind: string;
  /** What it is good for, in a few words */
  says: string;
  /** What comes with it for nothing */
  free: string;
  url: string;
  steps: string[];
  /** Something that they will meet later */
  note: string;
}

export const GUIDES: readonly Guide[] = [
  {
    id: 'neon', name: 'Neon', kind: 'PostgreSQL', says: 'The quickest to set up', free: '1 GB, no card', url: 'https://console.neon.tech/signup',
    steps: ['Make an account, and a project. Any name is fine. Choose the region nearest to you.', 'Click Connect at the top of the project. Your connection string appears.', 'Copy it, and paste it below.'],
    note: 'It falls asleep five minutes after the last use, and wakes by itself when Dockyard needs it.',
  },
  {
    id: 'supabase', name: 'Supabase', kind: 'PostgreSQL', says: 'If you have an account there already', free: '500 MB', url: 'https://supabase.com/dashboard/new',
    steps: ['Make a project. Copy the database password that you choose there: you need it in a moment.', 'Click Connect at the top, and choose Session pooler. The direct one doesn’t work on every network.', 'Copy the address and paste it below. Put your password in place of the part in square brackets.'],
    note: 'A free project pauses after a week without use. Then wake it on their website. Everything is on your computers in the meantime.',
  },
  {
    id: 'aiven', name: 'Aiven', kind: 'PostgreSQL', says: 'A small server just for you', free: '1 GB, no card', url: 'https://console.aiven.io/signup',
    steps: ['Make an account, then create a service: PostgreSQL, with the Free plan.', 'Wait until it says Running. That takes a few minutes.', 'On its Overview, find the Service URI, copy it and paste it below.'],
    note: 'Aiven signs its own certificates, so Dockyard shows you this one once and asks if you trust it. If you don’t use it for a while Aiven may switch it off, and writes to you before. Switch it on again on their website.',
  },
  {
    id: 'tidb', name: 'TiDB Cloud', kind: 'MySQL', says: 'If you prefer MySQL', free: '5 GB, no card', url: 'https://tidbcloud.com/free-trial',
    steps: ['Make an account, and a Starter cluster.', 'Click Connect at the top right, then Generate Password.', 'Copy the connection string and paste it below. If you see a command or a list of host, user and password, copy all of it: Dockyard understands that too.'],
    note: 'The password is shown only once. If you lose it, click Reset Password in the same place.',
  },
  {
    id: 'atlas', name: 'MongoDB Atlas', kind: 'MongoDB', says: 'If you prefer MongoDB', free: '0.5 GB', url: 'https://www.mongodb.com/cloud/atlas/register',
    steps: ['Make an account, and create a cluster of the free kind, M0. It then asks you to make a database user: keep its password.', 'Open Network Access and allow access from anywhere (0.0.0.0/0), so that all your computers get in.', 'Click Connect, then Drivers. Copy the address and paste it below. Put the password of the database user in place of the part in angle brackets.'],
    note: 'It pauses after 30 days without use. Then resume it on their website.',
  },
];
export const guideOf = (id: string) => `${LINKS.site}/guides/${id}`;

// ---------- a storage for files ----------

export interface Store { id: 'r2' | 's3' | 'other'; name: string; says: string; url: string; steps: string[]; note: string }
/** Read in their own documentation on 2 January 2027 */
export const STORES: readonly Store[] = [
  {
    id: 'r2', name: 'Cloudflare R2', says: '10 GB a month are free, and so is every download', url: 'https://dash.cloudflare.com/?to=/:account/r2/overview',
    steps: ['Make an account, open R2 object storage, and make a bucket. Any name in small letters is fine. It is private, and stays so.', 'On the Overview of R2, under Account Details, click Manage next to API Tokens. Create an Account API token with “Object Read & Write”, for only that bucket.', 'You see the keys once. Paste them below, with the endpoint that ends in r2.cloudflarestorage.com.'],
    note: 'Above 10 GB Cloudflare takes a small price for each GB, and may ask for a card before that.',
  },
  {
    id: 's3', name: 'Amazon S3', says: 'If you have an account at Amazon Web Services', url: 'https://console.aws.amazon.com/s3/buckets',
    steps: ['Choose a region near you, then Create bucket, a general purpose one. Leave “Block all public access” on.', 'In IAM, make a user for Dockyard that may use only this bucket. The rule for that is below.', 'Open that user, then Security credentials, Access keys, Create access key. The secret is shown once.'],
    note: 'Amazon takes a price for what is stored and for what is downloaded.',
  },
  {
    id: 'other', name: 'Another one', says: 'Backblaze, Wasabi, Hetzner, MinIO on a server of yours: all that speak S3', url: '',
    steps: ['Make a private bucket there.', 'Make a key that may read, write, list and delete in that bucket.', 'Look for the address, which is often called the S3 endpoint, and the region.'],
    note: 'What it costs, your provider says.',
  },
];
/** What a key at Amazon has to be allowed, and nothing more */
export const bucketRule = (bucket: string): string => JSON.stringify({ Version: '2012-10-17', Statement: [
  { Effect: 'Allow', Action: ['s3:GetObject', 's3:PutObject', 's3:DeleteObject', 's3:AbortMultipartUpload', 's3:ListMultipartUploadParts'], Resource: `arn:aws:s3:::${bucket}/*` },
  { Effect: 'Allow', Action: ['s3:ListBucket', 's3:ListBucketMultipartUploads'], Resource: `arn:aws:s3:::${bucket}` },
] }, null, 2);
