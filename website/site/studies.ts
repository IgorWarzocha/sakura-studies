import { geminiStudies } from './gemini-studies';
import type { StudyRun } from './study-usage';

export type StudyKind = 'diorama' | 'landscape';

type Study = {
  id: string;
  name: string;
  title: string;
  kind: StudyKind;
  path: string;
  run: StudyRun;
};

export const defaultStudy = {
  id: 'astra',
  name: 'Astra 6',
  title: 'Komorebi',
  kind: 'diorama',
  path: '/models/astra/',
  run: {
    source: 'pi',
    estimatedCostUsd: 7.318266,
    usage: { input: 152991, cacheRead: 2931456, output: 57138 },
  },
} as const;

// Pi estimates and token usage include delegated work, where applicable.
// A landscape fork's inherited diorama turns count only towards the diorama.
export const studies = [
  ...geminiStudies,
  {
    id: 'astra-6-2',
    name: 'Astra 6.2',
    title: 'Sakura Garden',
    kind: 'diorama',
    path: '/models/astra-6-2/',
    run: {
      source: 'pi',
      estimatedCostUsd: 7.904608,
      usage: { input: 233584, cacheRead: 7162240, output: 79276 },
    },
  },
  {
    id: 'sol-6-2',
    name: 'Sol 6.2',
    title: 'Sakura Sanctuary',
    kind: 'diorama',
    path: '/models/sol-6-2/',
    run: {
      source: 'pi',
      estimatedCostUsd: 0.9030456,
      usage: { input: 96911, cacheRead: 2740736, output: 43515 },
    },
  },
  defaultStudy,
  {
    id: 'sol',
    name: 'Sol 6',
    title: 'Hanami',
    kind: 'diorama',
    path: '/models/sol/',
    run: {
      source: 'pi',
      estimatedCostUsd: 0.8586508,
      usage: { input: 66352, cacheRead: 2211584, output: 28363 },
    },
  },
  {
    id: 'luna',
    name: 'Luna 6',
    title: 'Hana no Shima',
    kind: 'diorama',
    path: '/models/luna/',
    run: {
      source: 'pi',
      estimatedCostUsd: 0.04021076,
      usage: { input: 86744, cacheRead: 1783936, output: 27394 },
    },
  },
  {
    id: 'sol-6-1',
    name: 'Sol 6.1',
    title: 'Hanami',
    kind: 'diorama',
    path: '/models/sol-6-1/',
    run: {
      source: 'pi',
      estimatedCostUsd: 2.5321264,
      usage: { input: 475484, cacheRead: 4976384, output: 108352 },
    },
  },
  {
    id: 'terra-6-1',
    name: 'Terra 6.1',
    title: 'Sakura Sanctuary',
    kind: 'diorama',
    path: '/models/terra-6-1/',
    run: {
      source: 'pi',
      estimatedCostUsd: 0.1211836,
      usage: { input: 50268, cacheRead: 371712, output: 10466 },
    },
  },
  {
    id: 'terra-5-6',
    name: 'Terra 5.6',
    title: 'Hanami',
    kind: 'diorama',
    path: '/models/terra-5-6/',
    run: {
      source: 'pi',
      estimatedCostUsd: 0.629824,
      usage: { input: 74268, cacheRead: 1178240, output: 20470 },
    },
  },
  {
    id: 'luna-5-6',
    name: 'Luna 5.6',
    title: 'Kasumi',
    kind: 'diorama',
    path: '/models/luna-5-6/',
    run: {
      source: 'pi',
      estimatedCostUsd: 0.17078344,
      usage: { input: 107129, cacheRead: 1807616, output: 23178 },
    },
  },
  {
    id: 'sol-5-6',
    name: 'Sol 5.6',
    title: 'Hanami',
    kind: 'diorama',
    path: '/models/sol-5-6/',
    run: {
      source: 'pi',
      estimatedCostUsd: 1.6286016,
      usage: { input: 68870, cacheRead: 1931904, output: 29018 },
    },
  },
  {
    id: 'astra-6-2-landscape',
    name: 'Astra 6.2',
    title: 'Sakura Valley',
    kind: 'landscape',
    path: '/models/astra-6-2/landscape/',
    run: {
      source: 'pi',
      estimatedCostUsd: 5.981472,
      usage: { input: 141882, cacheRead: 7671040, output: 44450 },
    },
  },
  {
    id: 'sol-6-2-landscape',
    name: 'Sol 6.2',
    title: 'Sakura Valley',
    kind: 'landscape',
    path: '/models/sol-6-2-landscape/',
    run: {
      source: 'pi',
      estimatedCostUsd: 0.9615724,
      usage: { input: 140877, cacheRead: 3741184, output: 30570 },
    },
  },
  {
    id: 'astra-6-landscape',
    name: 'Astra 6',
    title: 'Sakura Valley',
    kind: 'landscape',
    path: '/models/astra-6-landscape/',
    run: {
      source: 'pi',
      estimatedCostUsd: 11.6314918,
      usage: { input: 347680, cacheRead: 6471040, output: 63660 },
    },
  },
  {
    id: 'sol-6-landscape',
    name: 'Sol 6',
    title: 'The Sakura Path',
    kind: 'landscape',
    path: '/models/sol-6-landscape/',
    run: {
      source: 'pi',
      estimatedCostUsd: 3.3291468,
      usage: { input: 207655, cacheRead: 12584064, output: 50104 },
    },
  },
  {
    id: 'luna-6-landscape',
    name: 'Luna 6',
    title: 'Hana no Shima',
    kind: 'landscape',
    path: '/models/luna-6-landscape/explore.html',
    run: {
      source: 'pi',
      estimatedCostUsd: 0.26411788,
      usage: { input: 149038, cacheRead: 8881664, output: 56677 },
    },
  },
  {
    id: 'sol-6-1-landscape',
    name: 'Sol 6.1',
    title: 'Sakura Valley',
    kind: 'landscape',
    path: '/models/sol-6-1-landscape/study.html',
    run: {
      source: 'pi',
      estimatedCostUsd: 3.4438844,
      usage: { input: 326134, cacheRead: 11599232, output: 98014 },
    },
  },
  {
    id: 'terra-6-1-landscape',
    name: 'Terra 6.1',
    title: 'Sakura Valley',
    kind: 'landscape',
    path: '/models/terra-6-1-landscape/landscape.html',
    run: {
      source: 'pi',
      estimatedCostUsd: 0.091929,
      usage: { input: 35791, cacheRead: 373760, output: 7490 },
    },
  },
] as const satisfies readonly Study[];

export type StudyId = (typeof studies)[number]['id'];

export function pickerLink(id: StudyId) {
  return `./?model=${id}`;
}
