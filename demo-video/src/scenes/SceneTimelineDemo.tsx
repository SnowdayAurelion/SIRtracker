import { Video } from "@remotion/media";
import {
  Easing,
  Interactive,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { GuidingCallout } from "../components/GuidingCallout";

const SceneTimelineDemoInner = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  return (
    <>
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundColor: "#111418",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 56,
            top: 44,
            width: 1808,
            height: 992,
            borderRadius: 20,
            overflow: "hidden",
            border: "1px solid #333C4A",
            boxShadow: "0 30px 80px rgba(0, 0, 0, 0.52)",
            backgroundColor: "#111418",
          }}
        >
          <Video
            name="Timeline demo footage"
            src={staticFile("app-timeline-demo.mp4")}
            muted
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              transformOrigin: "50% 35%",
              scale: interpolate(
                frame,
                [0, 3.8 * fps, 5.2 * fps, durationInFrames],
                [1.01, 1.04, 1.01, 1.0],
                {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                  easing: Easing.bezier(0.22, 1, 0.36, 1),
                  output: "perceptual-scale",
                },
              ),
            }}
          />
        </div>

        <Sequence
          name="Step 4 Phase 1 callout"
          from={0}
          durationInFrames={Math.round(4.2 * fps)}
          layout="none"
        >
          <div style={{ position: "absolute", left: 96, bottom: 52 }}>
            <GuidingCallout
              name="Urgency and mastery callout"
              eyebrow="Step 4 · Study Timeline"
              text="Switch between urgency and mastery"
              accentColor="#60A5FA"
            />
          </div>
        </Sequence>

        <Sequence
          name="Step 4 Phase 2 callout"
          from={Math.round(4.2 * fps)}
          durationInFrames={durationInFrames - Math.round(4.2 * fps)}
          layout="none"
        >
          <div style={{ position: "absolute", left: 96, bottom: 52 }}>
            <GuidingCallout
              name="Timeline zoom callout"
              eyebrow="Step 4 · Study Timeline"
              text="Zoom smoothly"
              accentColor="#22C55E"
            />
          </div>
        </Sequence>
      </div>
    </>
  );
};

export const SceneTimelineDemo = Interactive.create({
  Component: SceneTimelineDemoInner,
  layout: "absolute-fill",
});
