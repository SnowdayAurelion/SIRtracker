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

const SceneHeatmapPriorityInner = () => {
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
            name="Mastery and priority footage"
            src={staticFile("app-heatmap-priority.mp4")}
            muted
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              transformOrigin: "50% 42%",
              scale: interpolate(
                frame,
                [0, 3.8 * fps, 4.4 * fps, durationInFrames],
                [1.01, 1.05, 1.01, 1.04],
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
          name="Step 5 Phase 1 callout"
          from={0}
          durationInFrames={Math.round(4.4 * fps)}
          layout="none"
        >
          <div style={{ position: "absolute", left: 96, bottom: 52 }}>
            <GuidingCallout
              name="Mastery view callout"
              eyebrow="Step 5 · Mastery View"
              text="Spot weak topics at a glance"
              accentColor="#22C55E"
            />
          </div>
        </Sequence>

        <Sequence
          name="Step 5 Phase 2 callout"
          from={Math.round(4.4 * fps)}
          durationInFrames={durationInFrames - Math.round(4.4 * fps)}
          layout="none"
        >
          <div style={{ position: "absolute", left: 96, bottom: 52 }}>
            <GuidingCallout
              name="Priority list callout"
              eyebrow="Step 5 · Priority List"
              text="See what to study next"
              accentColor="#EF4444"
            />
          </div>
        </Sequence>
      </div>
    </>
  );
};

export const SceneHeatmapPriority = Interactive.create({
  Component: SceneHeatmapPriorityInner,
  layout: "absolute-fill",
});
