export type TrainingGuide = {
  id: 'effort' | 'volume' | 'rest';
  tint: string;
  title: string;
  summary: string;
  sections: readonly { title: string; text: string }[];
  takeaway: string;
  sources: readonly { label: string; url: string }[];
};

export const TRAINING_GUIDES: readonly TrainingGuide[] = [
  {
    id: 'effort',
    tint: '#F7E5D8',
    title: 'What does 1–10 effort mean?',
    summary: 'Put a number on how hard a session felt.',
    sections: [
      {
        title: 'What you’re rating',
        text: 'Effort is how hard the session felt to you. One is very easy, and ten is the hardest effort you can imagine. The same route can feel very different on two days. Both ratings can tell you something useful.',
      },
      {
        title: 'Try it on a walk or ride',
        text: 'Pay attention to how easily you can speak. At a moderate aerobic effort, you can usually talk in sentences but would struggle to sing. If you pause for breath after only a few words, the effort is probably vigorous.',
      },
      {
        title: 'Read it back in your log',
        text: 'Look at two similar sessions side by side. A 4 out of 10 and a 7 out of 10 tell different stories even if the distance and pace match. A short note about the route or how you felt can give that number context later.',
      },
    ],
    takeaway: 'Compare how similar sessions felt over time. A higher rating can be useful information on its own.',
    sources: [
      { label: 'CDC · How to Measure Physical Activity Intensity', url: 'https://www.cdc.gov/physical-activity-basics/measuring/index.html' },
    ],
  },
  {
    id: 'volume',
    tint: '#EEE5F6',
    title: 'How is training volume counted?',
    summary: 'See how sets, reps and weight add up in your Recap.',
    sections: [
      {
        title: 'Count each set',
        text: 'FitLens multiplies the weight you logged by the reps you completed in each set, then adds the sets together. For example, 8 reps at 20 kg counts as 160 kg of volume. Three of those sets add up to 480 kg.',
      },
      {
        title: 'What the total leaves out',
        text: 'Only sets with a logged weight and completed reps contribute to this number. Unweighted reps still count toward your rep total. Two sessions with the same volume can feel different if the exercises, pace or effort change.',
      },
      {
        title: 'Use it in your Recap',
        text: 'Compare like with like. Looking at the same exercise or a similar week usually tells you more than comparing the totals from two completely different routines. Check your sets and reps alongside the volume to see what changed.',
      },
    ],
    takeaway: 'Volume tells you how much logged weight you moved across your reps. Read it alongside the exercises and effort.',
    sources: [
      { label: 'Peterson et al. · Progression of Volume Load and Muscular Adaptation (2011)', url: 'https://pubmed.ncbi.nlm.nih.gov/21113614/' },
    ],
  },
  {
    id: 'rest',
    tint: '#DDEBE1',
    title: 'Where do rest days fit?',
    summary: 'Make room between hard sessions in a week you can keep.',
    sections: [
      {
        title: 'Give hard sessions some space',
        text: 'A rest day is a break from hard training. If you enjoy an easy walk, it can still fit into that day. Leaving a gap between hard sessions is one straightforward way to plan your week.',
      },
      {
        title: 'Your schedule can be flexible',
        text: 'In a small 12-week study, young men improved strength whether they lifted on consecutive days or spread their sessions out. Consecutive days may suit some schedules. Choose a rhythm that fits the sessions you do and how you feel afterward.',
      },
      {
        title: 'Look at the week in FitLens',
        text: 'When two similar hard sessions sit close together, check how the second felt. You could move one session, work a different muscle group or keep an easier day between them. Try one change and see how the next week feels.',
      },
    ],
    takeaway: 'Make space for recovery so the routine fits your week and feels repeatable.',
    sources: [
      { label: 'Yang et al. · Consecutive vs. Non-Consecutive Strength Training Days (2018)', url: 'https://pubmed.ncbi.nlm.nih.gov/29967584/' },
    ],
  },
];
