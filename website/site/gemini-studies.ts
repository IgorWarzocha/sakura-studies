import { geminiRun } from './study-usage';
import type { Rate } from './study-usage';

// Google standard text rates per million tokens on 29 November 2026.
// Landscape usage excludes the two diorama turns and includes any child runs.
const rates = {
  carbon: { input: 2, cacheRead: 0.1, output: 10 },
  neon: { input: 3, cacheRead: 0.15, output: 15 },
  hydrogen: { input: 1.5, cacheRead: 0.075, output: 7.5 },
} satisfies Record<string, Rate>;

export const geminiStudies = [
  {
    id: 'gemini-4-carbon',
    name: 'Gemini 4 Carbon',
    title: 'Sakura Hanami',
    kind: 'diorama',
    path: '/models/gemini-4-carbon/',
    run: geminiRun(rates.carbon, {
      input: 264320,
      cacheRead: 4152741,
      response: 164387,
      thinking: 36611,
    }),
  },
  {
    id: 'gemini-4-neon',
    name: 'Gemini 4 Neon',
    title: 'Sakura Sanctuary',
    kind: 'diorama',
    path: '/models/gemini-4-neon/',
    run: geminiRun(rates.neon, {
      input: 387231,
      cacheRead: 3541817,
      response: 120359,
      thinking: 28436,
    }),
  },
  {
    id: 'gemini-4-hydrogen',
    name: 'Gemini 4 Hydrogen',
    title: 'Sakura Sanctuary',
    kind: 'diorama',
    path: '/models/gemini-4-hydrogen/',
    run: geminiRun(rates.hydrogen, {
      input: 224300,
      cacheRead: 4286483,
      response: 89449,
      thinking: 29315,
    }),
  },
  {
    id: 'gemini-4-carbon-landscape',
    name: 'Gemini 4 Carbon',
    title: 'Yamazakura Valley',
    kind: 'landscape',
    path: '/models/gemini-4-carbon/landscape.html',
    // Parent landscape delta plus three independent Carbon child sessions.
    run: geminiRun(rates.carbon, {
      input: 551202,
      cacheRead: 12425643,
      response: 194631,
      thinking: 113373,
    }),
  },
  {
    id: 'gemini-4-neon-landscape',
    name: 'Gemini 4 Neon',
    title: 'Sakura Valley',
    kind: 'landscape',
    path: '/models/gemini-4-neon/landscape.html',
    run: geminiRun(rates.neon, {
      input: 124399,
      cacheRead: 4927464,
      response: 78086,
      thinking: 9247,
    }),
  },
  {
    id: 'gemini-4-hydrogen-landscape',
    name: 'Gemini 4 Hydrogen',
    title: 'Sakura Valley',
    kind: 'landscape',
    path: '/models/gemini-4-hydrogen/landscape.html',
    run: geminiRun(rates.hydrogen, {
      input: 136556,
      cacheRead: 7711461,
      response: 57158,
      thinking: 12988,
    }),
  },
] as const;
