import { localeHome } from './locale.js';

const campaigns = {
  age_guess_1226: ['threads', 'age'],
  dating_3sec_1226: ['threads', 'date'],
  lighting_1226: ['threads', 'profile'],
  friends_lie_1226: ['x', 'profile'],
  gym_mirror_1226: ['x', 'outfit'],
};

export function practiceTopic(search) {
  const params = new URLSearchParams(search);
  const demo = params.get('demo');
  if (['age', 'profile', 'date', 'interview', 'outfit'].includes(demo)) return demo;
  const campaign = campaigns[params.get('utm_campaign')];
  if (Array.isArray(campaign) && params.get('utm_source') === campaign[0] && params.get('utm_medium') === 'social') {
    return campaign[1];
  }
  return null;
}

export function practiceLink(locale, topic) {
  const url = new URL(localeHome(locale), 'https://www.factsmack.com');
  url.searchParams.set('locale', locale);
  url.searchParams.set('demo', topic);
  url.searchParams.set('via', 'practice');
  return url.href;
}
