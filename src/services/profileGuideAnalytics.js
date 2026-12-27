import { showGuidePractice } from './guidePractice.js';
import './guidePractice.css';
import { campaignFields, trackGa4Event } from './ga4.js';
import { setAnalyticsAudience } from './analyticsAudience.js';
import { normalizeLocale } from './locale.js';
import { supabase } from './supabaseClient.js';

const interviewLink = document.getElementById('interview-practice-link');
const dateLink = document.getElementById('date-practice-link');
const comparisonLink = document.getElementById('comparison-practice-link');
const link = comparisonLink ?? dateLink ?? interviewLink ?? document.getElementById('profile-practice-link');
const guideEventPrefix = comparisonLink ? 'comparison_guide' : dateLink ? 'date_guide' : interviewLink ? 'interview_guide' : 'profile_guide';
const { campaign_source, campaign_medium, campaign_name } = campaignFields(window, document);
if (link && campaign_source) {
  const destination = new URL(link.href);
  destination.searchParams.set('utm_source', campaign_source);
  destination.searchParams.set('utm_medium', campaign_medium);
  if (campaign_name) destination.searchParams.set('utm_campaign', campaign_name);
  link.href = destination.href;
}

async function classify() {
  setAnalyticsAudience({ ready: false });
  const session = await supabase?.auth.getSession();
  if (!session || session.error) return;
  const id = session.data.session?.user.id;
  if (!id) {
    setAnalyticsAudience({ ready: true });
    return;
  }
  const { data, error } = await supabase.from('profiles').select('role,handle').eq('id', id).maybeSingle();
  if (!error && data) setAnalyticsAudience({ ready: true, profile: data });
}

const dimensions = { locale: normalizeLocale(document.documentElement.lang) ?? 'en', ratingType: comparisonLink || interviewLink || dateLink ? 'outfit' : 'profile' };
link?.addEventListener('click', () => trackGa4Event(`${guideEventPrefix}_practice_clicked`, dimensions));
const ready = classify();
const figure = document.querySelector('figure[data-profile-practice]');
if (figure && link) showGuidePractice(figure, dimensions.locale, link, ready);
void ready.then(() => trackGa4Event(`${guideEventPrefix}_viewed`, dimensions)).catch(() => {});
