import { Composition, Folder } from "remotion";
import { SIRtrackerDemo } from "./SIRtrackerDemo";
import { SceneCalendarMapping } from "./scenes/SceneCalendarMapping";
import { SceneDataSync } from "./scenes/SceneDataSync";
import { SceneHeatmapPriority } from "./scenes/SceneHeatmapPriority";
import { SceneLearningEfficiency } from "./scenes/SceneLearningEfficiency";
import { SceneOpening } from "./scenes/SceneOpening";
import { SceneOutro } from "./scenes/SceneOutro";
import { ScenePrioritizer } from "./scenes/ScenePrioritizer";
import { SceneTimelineDemo } from "./scenes/SceneTimelineDemo";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="SIRtrackerDemo"
        component={SIRtrackerDemo}
        durationInFrames={1800}
        fps={30}
        width={1920}
        height={1080}
      />
      <Folder name="Scenes">
        <Composition
          id="WorkflowOverview"
          component={SceneOpening}
          durationInFrames={228}
          fps={30}
          width={1920}
          height={1080}
        />
        <Composition
          id="Step1MasterySheet"
          component={SceneLearningEfficiency}
          durationInFrames={240}
          fps={30}
          width={1920}
          height={1080}
        />
        <Composition
          id="Step2PrioritySheet"
          component={ScenePrioritizer}
          durationInFrames={228}
          fps={30}
          width={1920}
          height={1080}
        />
        <Composition
          id="Step3Calendar"
          component={SceneCalendarMapping}
          durationInFrames={240}
          fps={30}
          width={1920}
          height={1080}
        />
        <Composition
          id="AutomaticSync"
          component={SceneDataSync}
          durationInFrames={168}
          fps={30}
          width={1920}
          height={1080}
        />
        <Composition
          id="Step4StudyTimeline"
          component={SceneTimelineDemo}
          durationInFrames={324}
          fps={30}
          width={1920}
          height={1080}
        />
        <Composition
          id="Step5MasteryAndPriority"
          component={SceneHeatmapPriority}
          durationInFrames={276}
          fps={30}
          width={1920}
          height={1080}
        />
        <Composition
          id="Outro"
          component={SceneOutro}
          durationInFrames={180}
          fps={30}
          width={1920}
          height={1080}
        />
      </Folder>
    </>
  );
};
