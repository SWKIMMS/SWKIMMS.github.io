// Everything the page says lives here. Edit this file, then `npm run build`.
// Projects and logbook entries marked `sample: true` are drafts written from public or
// remembered facts: confirm or replace them before publishing.

export const profile = {
  name: 'Minseok Kim',
  handle: 'SWKIMMS',
  role: 'Computer Science undergraduate',
  city: 'Ansan, South Korea',
  timeZone: 'Asia/Seoul',
  // The hero sentence (first chapter) and the about statement.
  line: 'Computer Science student who works with robots, drawn to Physical AI, haptics and human–robot interaction.',
  statement:
    "I'm Minseok Kim, a Computer Science undergraduate who works with robots. I care most about the place where they meet people.",
  facts: [
    ['Studying', 'Computer Science, undergraduate'],
    ['Interested in', 'Physical AI, haptics, human–robot interaction'],
    ['Works with', 'PyTorch, Hugging Face, ROS 2, Linux'],
    ['Also builds with', 'Python, TypeScript, JavaScript, React, Next.js, Node.js, Figma'],
    ['Based in', 'Ansan, South Korea'],
  ] as [string, string][],
  github: 'https://github.com/SWKIMMS',
  // Leave empty to send "Say hello" to GitHub instead of an email.
  email: '',
};

/** The pinned hero story. The universe re-assembles into one formation per chapter. */
export const chapters = [
  { id: 'robots', formation: 'Spiral galaxy' },
  {
    id: 'physical-ai',
    formation: 'Lattice',
    title: 'Physical AI',
    text: 'Models that act in the real world, not only on a screen: structure, contact, weight.',
  },
  {
    id: 'haptics',
    formation: 'Pin field',
    title: 'Haptics',
    text: 'Touch tells a hand how hard to hold. I want robots to have that sense, and people to feel it back.',
  },
  {
    id: 'hri',
    formation: 'Binary system',
    title: 'Human–robot interaction',
    text: 'Two systems in orbit, a stream between them. A robot next to people has to be readable and worth trusting.',
  },
];

export interface Project {
  name: string;
  kind: string;
  year: string;
  summary: string;
  image: string;
  alt: string;
  position?: string;
  url?: string;
  sample?: boolean;
}

export const projects: Project[] = [
  {
    name: 'Tactile profile',
    kind: 'Live SVG',
    year: '2026',
    summary: 'My GitHub profile as a tactile pin array visitors can play. Every view is rendered on Cloudflare Workers.',
    image: '/work/tactile-profile.jpg',
    alt: 'Dark GitHub profile hero with the words Touch is an interface beside an isometric array of pins and a probe.',
    position: '72% 50%',
    url: 'https://github.com/SWKIMMS',
  },
  {
    name: 'VOID',
    kind: 'Web',
    year: '2026',
    summary: "The site for VOID, ERICA's first idea hackathon: a three.js hero, the schedule and the teams.",
    image: '/work/void.jpg',
    alt: 'VOID hackathon website with a large white cube of blocks and the event dates, November 7 to 8, 2026.',
    position: '78% 50%',
    url: 'https://hyvoid.kr/',
  },
  {
    name: 'Cheer Conquest',
    kind: 'Game',
    year: '2026',
    summary: 'A live cheer-map game for the ERICA Champions League. Phones in the crowd win territory for their college.',
    image: '/work/cheer.jpg',
    alt: 'Pixel-art battlefield map of the campus divided into college territories with small army units.',
    position: '50% 50%',
  },
  {
    name: 'Haptic cues',
    kind: 'Research',
    year: '2026',
    summary: 'Small web prototypes for sketching haptic cue patterns and the timing of feedback.',
    image: '/work/prototype-lab.jpg',
    alt: 'Prototype page titled Haptic Cue Sketchbook with a phone mock-up and four cue cards such as Confirm Tap.',
    position: '38% 50%',
    url: 'https://github.com/SWKIMMS/hri-haptics-prototype-lab',
  },
  {
    name: 'Paper notes',
    kind: 'Research',
    year: '2026',
    summary: 'A public reading system for HRI and haptics papers: summaries, critique and prototype questions.',
    image: '/work/paper-notes.jpg',
    alt: 'GitHub repository page for HRI and Haptics Paper Notes with its folder list and readme.',
    position: '24% 50%',
    url: 'https://github.com/SWKIMMS/hri-haptics-paper-notes',
  },
];

export type LogKind = 'Built' | 'Tried' | 'Talk' | 'Read';

export interface LogEntry {
  date: string; // shown as written
  sort: string; // YYYY-MM-DD, newest first
  kind: LogKind;
  title: string; // short: it is set very large
  note: string;
  url?: string;
  sample?: boolean;
}

export const logbook: LogEntry[] = [
  { sort: '2026-12-09', date: 'Dec 9, 2026', kind: 'Built', title: 'Tactile profile', note: 'Rebuilt my GitHub profile around a live tactile pin array.', url: 'https://github.com/SWKIMMS', sample: true },
  { sort: '2026-12-02', date: 'Dec 2, 2026', kind: 'Built', title: 'Cheer Conquest', note: 'Ran live at the ERICA Champions League e-sports event.', sample: true },
  { sort: '2026-11-07', date: 'Nov 7, 2026', kind: 'Built', title: 'VOID', note: "Site for ERICA's first idea hackathon, held November 7 and 8.", url: 'https://hyvoid.kr/', sample: true },
  { sort: '2026-06-01', date: '2026', kind: 'Read', title: 'Paper notes', note: 'Started a public notebook for HRI and haptics papers.', url: 'https://github.com/SWKIMMS/hri-haptics-paper-notes', sample: true },
];
