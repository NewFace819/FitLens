import React from 'react';
import { Composition } from 'remotion';
import { FitLensAppleStyle, APPLE_STYLE_FRAMES } from './FitLensAppleStyle';
import { FitLensEveryoneAnimated, EVERYONE_ANIMATED_FRAMES } from './FitLensEveryoneAnimated';
import { FitLensMasterAd, MASTER_TOTAL_FRAMES } from './FitLensMasterAd';
import { FitLensPromo, TOTAL_PROMO_FRAMES } from './FitLensPromo';
import { FitLensStoryAd, STORY_AD_FRAMES } from './FitLensStoryAd';
import { FitLensThreePeople, THREE_PEOPLE_FRAMES } from './FitLensThreePeople';
import { FitLensThreePeopleV2, THREE_PEOPLE_V2_FRAMES } from './FitLensThreePeopleV2';
import { FitnessForEveryone, V2_TOTAL_FRAMES } from './FitnessForEveryone';
import { VIDEO } from './theme';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="FitLensThreePeopleV2"
        component={FitLensThreePeopleV2}
        durationInFrames={THREE_PEOPLE_V2_FRAMES}
        fps={VIDEO.fps}
        width={VIDEO.width}
        height={VIDEO.height}
      />
      <Composition
        id="FitLensThreePeople"
        component={FitLensThreePeople}
        durationInFrames={THREE_PEOPLE_FRAMES}
        fps={VIDEO.fps}
        width={VIDEO.width}
        height={VIDEO.height}
      />
      <Composition
        id="FitLensAppleStyle"
        component={FitLensAppleStyle}
        durationInFrames={APPLE_STYLE_FRAMES}
        fps={VIDEO.fps}
        width={VIDEO.width}
        height={VIDEO.height}
      />
      <Composition
        id="FitLensStoryAd"
        component={FitLensStoryAd}
        durationInFrames={STORY_AD_FRAMES}
        fps={VIDEO.fps}
        width={VIDEO.width}
        height={VIDEO.height}
      />
      <Composition
        id="FitLensEveryoneAnimated"
        component={FitLensEveryoneAnimated}
        durationInFrames={EVERYONE_ANIMATED_FRAMES}
        fps={VIDEO.fps}
        width={VIDEO.width}
        height={VIDEO.height}
      />
      <Composition
        id="FitLensMasterAd"
        component={FitLensMasterAd}
        durationInFrames={MASTER_TOTAL_FRAMES}
        fps={VIDEO.fps}
        width={VIDEO.width}
        height={VIDEO.height}
      />
      <Composition
        id="FitnessForEveryone"
        component={FitnessForEveryone}
        durationInFrames={V2_TOTAL_FRAMES}
        fps={VIDEO.fps}
        width={VIDEO.width}
        height={VIDEO.height}
      />
      <Composition
        id="FitLensPromo"
        component={FitLensPromo}
        durationInFrames={TOTAL_PROMO_FRAMES}
        fps={VIDEO.fps}
        width={VIDEO.width}
        height={VIDEO.height}
      />
    </>
  );
};
