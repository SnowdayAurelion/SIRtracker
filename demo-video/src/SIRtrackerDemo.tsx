import { Audio } from "@remotion/media";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { Track, staticFile } from "remotion";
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
    <>
      <TransitionSeries name="Study Session Tracker Demo">
        <TransitionSeries.Sequence
          name="Workflow Overview"
          durationInFrames={228}
        >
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

      <Track name="SFX Transitions">
        <Audio
          name="Slide to Step 2"
          src={staticFile("sfx/whoosh.wav")}
          from={442}
          volume={0.18}
          toneFrequency={1.05}
        />
        <Audio
          name="Sync pulses launch"
          src={staticFile("sfx/whoosh.wav")}
          from={900}
          volume={0.18}
          toneFrequency={0.98}
        />
        <Audio
          name="Slide to live app"
          src={staticFile("sfx/whoosh.wav")}
          from={1042}
          volume={0.2}
          toneFrequency={1.08}
        />
        <Audio
          name="Transition to outro"
          src={staticFile("sfx/page-turn.wav")}
          from={1618}
          volume={0.18}
        />
      </Track>

      <Track name="SFX UI">
        <Audio
          name="Intro Step 1 pop"
          src={staticFile("sfx/switch.wav")}
          from={17}
          volume={0.22}
          toneFrequency={0.94}
        />
        <Audio
          name="Intro Step 2 pop"
          src={staticFile("sfx/switch.wav")}
          from={36}
          volume={0.22}
          toneFrequency={1.02}
        />
        <Audio
          name="Intro Step 3 pop"
          src={staticFile("sfx/switch.wav")}
          from={56}
          volume={0.22}
          toneFrequency={1.12}
        />
        <Audio
          name="Step 1 highlight shift"
          src={staticFile("sfx/switch.wav")}
          from={336}
          volume={0.16}
          toneFrequency={1.0}
        />
        <Audio
          name="Step 2 importance highlight"
          src={staticFile("sfx/switch.wav")}
          from={471}
          volume={0.16}
          toneFrequency={1.06}
        />
        <Audio
          name="Calendar Subject/Topic tags"
          src={staticFile("sfx/switch.wav")}
          from={720}
          volume={0.18}
          toneFrequency={1.1}
        />
        <Audio
          name="Calendar Save click"
          src={staticFile("sfx/mouse-click.wav")}
          from={762}
          volume={0.28}
        />
        <Audio
          name="Timeline color toggle click"
          src={staticFile("sfx/mouse-click.wav")}
          from={1095}
          volume={0.26}
        />
        <Audio
          name="Priority Table tab click"
          src={staticFile("sfx/mouse-click.wav")}
          from={1497}
          volume={0.26}
        />
      </Track>

      <Track name="SFX Accents">
        <Audio
          name="Calendar event saved chime"
          src={staticFile("sfx/ding.wav")}
          from={782}
          volume={0.16}
          toneFrequency={1.05}
        />
        <Audio
          name="Local app synced chime"
          src={staticFile("sfx/ding.wav")}
          from={980}
          volume={0.18}
          toneFrequency={1.12}
        />
      </Track>
    </>
  );
};
