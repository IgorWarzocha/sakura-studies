export const pickerBase = 'https://gpt6-sakura-full-environment.lakebed.app/';
const studyBase = 'https://igorwarzocha.github.io/sakura-studies/';

export function studyUrl(path: `/models/${string}`): string {
  return new URL(path.slice(1), studyBase).href;
}
