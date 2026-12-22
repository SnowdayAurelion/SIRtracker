import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { SceneCalendarMapping } from "./scenes/SceneCalendarMapping";
import { SceneDataSync } from "./scenes/SceneDataSync";
import { SceneHeatmapPriority } from "./scenes/SceneHeatmapPriority";
import { SceneLearningEfficiency } from "./scenes/SceneLearningEfficiency";
import { SceneOpening } from "./scenes/SceneOpening";
import { SceneOutro } from "./scenes/SceneOutro";
import { ScenePrioritizer } from "./scenes/ScenePrioritizer";
import { SceneTimelineDemo } from "./scenes/SceneTimelineDemo";

export const SIRtrackerDemo = () => {
  return (
    <TransitionSeries name="Study Session Tracker Demo">
      <TransitionSeries.Sequence name="Workflow Overview" durationInFrames={228}>
        <SceneOpening name="Workflow Overview" />
      </TransitionSeries.Sequence>

      <TransitionSeries.Transition
        presentation={fade()}
        timing={linearTiming({ durationInFrames: 12 })}
      />

      <TransitionSeries.Sequence
        name="Step 1: Mastery Sheet"
        durationInFrames={240}
      >
        <SceneLearningEfficiency name="Step 1: Mastery Sheet" />
      </TransitionSeries.Sequence>

      <TransitionSeries.Transition
        presentation={slide({ direction: "from-right" })}
        timing={linearTiming({ durationInFrames: 12 })}
      />

      <TransitionSeries.Sequence
        name="Step 2: Priority Sheet"
        durationInFrames={228}
      >
        <ScenePrioritizer name="Step 2: Priority Sheet" />
      </TransitionSeries.Sequence>

      <TransitionSeries.Transition
        presentation={fade()}
        timing={linearTiming({ durationInFrames: 12 })}
      />

      <TransitionSeries.Sequence
        name="Step 3: Google Calendar"
        durationInFrames={240}
      >
        <SceneCalendarMapping name="Step 3: Google Calendar" />
      </TransitionSeries.Sequence>

      <TransitionSeries.Transition
        presentation={fade()}
        timing={linearTiming({ durationInFrames: 12 })}
      />

      <TransitionSeries.Sequence name="Automatic Sync" durationInFrames={168}>
        <SceneDataSync name="Automatic Sync" />
      </TransitionSeries.Sequence>

      <TransitionSeries.Transition
        presentation={slide({ direction: "from-right" })}
        timing={linearTiming({ durationInFrames: 12 })}
      />

      <TransitionSeries.Sequence
        name="Step 4: Study Timeline"
        durationInFrames={324}
      >
        <SceneTimelineDemo name="Step 4: Study Timeline" />
      </TransitionSeries.Sequence>

      <TransitionSeries.Transition
        presentation={fade()}
        timing={linearTiming({ durationInFrames: 12 })}
      />

      <TransitionSeries.Sequence
        name="Step 5: Mastery & Priority"
        durationInFrames={276}
      >
        <SceneHeatmapPriority name="Step 5: Mastery & Priority" />
      </TransitionSeries.Sequence>

      <TransitionSeries.Transition
        presentation={fade()}
        timing={linearTiming({ durationInFrames: 12 })}
      />

      <TransitionSeries.Sequence name="Outro" durationInFrames={180}>
        <SceneOutro name="Outro" />
      </TransitionSeries.Sequence>
    </TransitionSeries>
  );
};
