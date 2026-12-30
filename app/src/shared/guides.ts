// Where somebody can get a database of their own, and how. The website has the same with pictures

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
    steps: ['Make an account, and a project. Any name is fine. Choose the region nearest to you.', 'Click Connect at the top of the project.', 'Click Copy snippet, and paste it below.'],
    note: 'It falls asleep when nobody uses it, and wakes by itself in a second or so.',
  },
  {
    id: 'supabase', name: 'Supabase', kind: 'PostgreSQL', says: 'If you have an account there already', free: '500 MB, no card', url: 'https://supabase.com/dashboard/new',
    steps: ['Make a project. Copy the database password that you choose there: you need it in a moment.', 'Click Connect at the top, and choose Session pooler. The direct one doesn’t work on every network.', 'Copy the address, paste it below, and put your password where it says [YOUR-PASSWORD].'],
    note: 'A free project pauses after a week without use. Then open it on their website and click Restore. Nothing is lost.',
  },
  {
    id: 'aiven', name: 'Aiven', kind: 'PostgreSQL', says: 'Always awake', free: '1 GB, no card', url: 'https://console.aiven.io/signup',
    steps: ['Make an account, then create a service: PostgreSQL, with the Free plan.', 'Wait until it says Running. That takes a few minutes.', 'On its Overview, copy the Service URI and paste it below.'],
    note: 'Dockyard shows you its certificate once and asks if you trust it, because Aiven signs its own.',
  },
  {
    id: 'tidb', name: 'TiDB Cloud', kind: 'MySQL', says: 'If you prefer MySQL', free: '5 GB, no card', url: 'https://tidbcloud.com/free-trial',
    steps: ['Make an account, and a Starter cluster.', 'Click Connect at the top right, then Generate Password.', 'Under Connect With choose General, copy the connection string and paste it below.'],
    note: 'It speaks MySQL, and falls asleep when nobody uses it.',
  },
  {
    id: 'atlas', name: 'MongoDB Atlas', kind: 'MongoDB', says: 'If you prefer MongoDB', free: '512 MB, no card', url: 'https://www.mongodb.com/cloud/atlas/register',
    steps: ['Make an account, and a Free cluster. It asks you to make a database user: keep its password.', 'Open Network Access and allow access from anywhere (0.0.0.0/0), so that all your computers get in.', 'Click Connect, then Drivers. Copy the address, paste it below, and put the password where it says <db_password>.'],
    note: 'It may pause after a month without use. Then click Resume on their website.',
  },
];
export const guideOf = (id: string) => `${LINKS.site}/guides/${id}`;
