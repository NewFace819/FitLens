import React from 'react';
import { AbsoluteFill, Audio, interpolate, staticFile, useVideoConfig } from 'remotion';
import { linearTiming, TransitionSeries } from '@remotion/transitions';
import { fade } from '@remotion/transitions/fade';
import { slide } from '@remotion/transitions/slide';
import { ChapterBar } from './components/MotionPrimitives';
import { Scene1Hook } from './scenes/Scene1Hook';
import { Scene2Onboarding } from './scenes/Scene2Onboarding';
import { Scene3PlanLibrary } from './scenes/Scene3PlanLibrary';
import { Scene4CameraWorkout } from './scenes/Scene4CameraWorkout';
import { Scene5RunSteps } from './scenes/Scene5RunSteps';
import { Scene6CheckInRecap } from './scenes/Scene6CheckInRecap';
import { Scene7Outro } from './scenes/Scene7Outro';
import { VIDEO } from './theme';

export const TOTAL_PROMO_FRAMES =
  VIDEO.scenes.hook +
  VIDEO.scenes.onboarding +
  VIDEO.scenes.plan +
  VIDEO.scenes.camera +
  VIDEO.scenes.runSteps +
  VIDEO.scenes.checkin +
  VIDEO.scenes.outro -
  VIDEO.transitionFrames * 6;

export const FitLensPromo: React.FC = () => {
  const { durationInFrames } = useVideoConfig();
  const timing = linearTiming({ durationInFrames: VIDEO.transitionFrames });

  return (
    <AbsoluteFill>
      {/* Background music (FitLens Carefree CC-BY 4.0) with gentle fade in/out */}
      <Audio
        src={staticFile('bgm.mp3')}
        loop
        volume={f =>
          interpolate(
            f,
            [0, 45, durationInFrames - 75, durationInFrames],
            [0, 0.28, 0.28, 0],
            { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
          )
        }
      />

      <TransitionSeries>
        <TransitionSeries.Sequence durationInFrames={VIDEO.scenes.hook}>
          <Scene1Hook />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={timing} />

        <TransitionSeries.Sequence durationInFrames={VIDEO.scenes.onboarding}>
          <Scene2Onboarding />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={slide({ direction: 'from-right' })} timing={timing} />

        <TransitionSeries.Sequence durationInFrames={VIDEO.scenes.plan}>
          <Scene3PlanLibrary />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={timing} />

        <TransitionSeries.Sequence durationInFrames={VIDEO.scenes.camera}>
          <Scene4CameraWorkout />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={slide({ direction: 'from-bottom' })} timing={timing} />

        <TransitionSeries.Sequence durationInFrames={VIDEO.scenes.runSteps}>
          <Scene5RunSteps />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={timing} />

        <TransitionSeries.Sequence durationInFrames={VIDEO.scenes.checkin}>
          <Scene6CheckInRecap />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={timing} />

        <TransitionSeries.Sequence durationInFrames={VIDEO.scenes.outro}>
          <Scene7Outro />
        </TransitionSeries.Sequence>
      </TransitionSeries>

      <ChapterBar totalFrames={durationInFrames} />
    </AbsoluteFill>
  );
};
