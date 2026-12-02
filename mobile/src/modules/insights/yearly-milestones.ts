import { formatCompactDuration } from './monthly-recap-model';
import { activityStoryContext, type RecapMoment } from './yearly-moments';

export type YearMilestone = {
  moment: RecapMoment;
  label: string;
  metric?: string;
  recordLabels?: string[];
};

const MAX_MILESTONES = 5;

export function describeMilestone({ moment, label, recordLabels = [label] }: YearMilestone) {
  const distance = recordLabels.includes('Farthest distance');
  const elevation = recordLabels.includes('Biggest climb');
  const visibleMetric = distance && elevation ? 'both' : distance ? 'distance' : elevation ? 'elevation' : 'none';
  const context = activityStoryContext(moment, visibleMetric);
  if (context) return context;
  const duration = moment.duration > 0 ? formatCompactDuration(moment.duration) : '';
  const durationNote = duration ? ' The session lasted ' + duration + '.' : '';
  switch (label) {
    case 'First photo memory':
      return 'This was the first activity photo you saved that year.' + durationNote;
    case 'Latest photo memory':
      return 'This was the last activity photo you saved that year.' + durationNote;
    case 'First logged activity':
      return 'This is where your activity log for the year began.' + durationNote;
    case 'Latest logged activity':
      return 'This was the last activity you logged that year.' + durationNote;
    case 'Longest session':
      return moment.photo ? 'This is the photo you saved from your longest session of the year.' : 'This was the most time you recorded in a single session that year.';
    case 'Farthest distance':
      return 'This outing reached your longest logged distance that year.' + durationNote;
    case 'Biggest climb':
      return 'This was your highest recorded climb that year.' + durationNote;
    default:
      return duration ? 'You spent ' + duration + ' on this activity.' + (moment.photo ? ' This is the photo you saved from the day.' : '')
        : moment.photo ? 'A photo you saved with this activity.' : 'A day from your activity log.';
  }
}

export function selectYearMilestones(
  moments: readonly RecapMoment[],
  featured: readonly (RecapMoment | undefined)[] = [],
) {
  const chronological = [...moments].sort((a, b) => a.date.localeCompare(b.date));
  if (!chronological.length) return [];

  const photos = chronological.filter(moment => moment.photo);
  const memories = photos.length ? photos : chronological;
  const keyOf = (moment: RecapMoment) => moment.date + '/' + moment.id;
  const cards = new Map<string, YearMilestone>();
  const add = (moment: RecapMoment | undefined, label: string, metric?: string) => {
    if (!moment) return;
    const key = keyOf(moment);
    const existing = cards.get(key);
    if (!existing && cards.size < MAX_MILESTONES) {
      cards.set(key, { moment, label, metric });
    } else if (existing && metric) {
      existing.recordLabels = [...(existing.recordLabels ?? [existing.label]), label];
      existing.metric = [existing.metric, metric].filter(Boolean).join(' · ');
      existing.label = existing.recordLabels.filter(record => record !== 'Activity highlight').join(' · ');
    }
  };

  const record = (field: 'duration' | 'distanceKm' | 'elevationM') => {
    let best: RecapMoment | undefined;
    let max = 0;
    for (const moment of chronological) {
      const value = moment[field];
      if (typeof value !== 'number' || !Number.isFinite(value) || value <= max) continue;
      max = value;
      best = moment;
    }
    return best;
  };
  const longest = record('duration');
  const farthest = record('distanceKm');
  const climb = record('elevationM');

  add(memories[0], photos.length ? 'First photo memory' : 'First logged activity');
  if (chronological.length === 1) return [...cards.values()];
  for (const moment of featured) add(moment, 'Activity highlight');
  if (longest) add(longest, 'Longest session', formatCompactDuration(longest.duration));
  if (farthest?.distanceKm) {
    add(farthest, 'Farthest distance', farthest.distanceKm.toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' km');
  }
  if (climb?.elevationM) {
    add(climb, 'Biggest climb', climb.elevationM.toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' m');
  }
  add(memories.at(-1), photos.length ? 'Latest photo memory' : 'Latest logged activity');
  const kinds = new Set([...cards.values()].map(({ moment }) => moment.kind));
  for (const moment of photos) {
    if (kinds.has(moment.kind)) continue;
    kinds.add(moment.kind);
    add(moment, 'Activity highlight');
  }
  for (const moment of photos) add(moment, 'Photo memory');
  return [...cards.values()].sort((a, b) => a.moment.date.localeCompare(b.moment.date));
}
