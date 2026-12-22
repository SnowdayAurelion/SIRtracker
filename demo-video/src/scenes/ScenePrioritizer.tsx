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

const ScenePrioritizerInner = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  return (
    <>
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundColor: "#111418",
          backgroundImage:
            "radial-gradient(circle at 60% 10%, rgba(245, 158, 11, 0.1), transparent 45%)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 56,
            top: 44,
            width: 1808,
            height: 844,
            borderRadius: 20,
            overflow: "hidden",
            border: "1px solid #333C4A",
            boxShadow: "0 30px 80px rgba(0, 0, 0, 0.52)",
            backgroundColor: "#FFFFFF",
          }}
        >
          <div
            style={{
              position: "relative",
              width: 1808,
              height: 844,
              transformOrigin: "62% 38%",
              scale: interpolate(frame, [0, durationInFrames], [1, 1.03], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.bezier(0.22, 1, 0.36, 1),
                output: "perceptual-scale",
              }),
            }}
          >
            <Video
              name="Priority sheet footage"
              src={staticFile("sheet-prioritizer.mp4")}
              trimBefore={5 * fps}
              playbackRate={0.05}
              muted
              cropTop={0.132}
              cropBottom={0.038}
              style={{
                position: "absolute",
                left: 0,
                top: -134,
                width: 1808,
                height: 1017,
              }}
            />

            {/* Highlight ring locked onto Importance column */}
            <Interactive.Div
              name="Importance column highlight"
              style={{
                position: "absolute",
                left: "60.0%",
                top: "3.2%",
                width: "5.4%",
                height: "83%",
                borderRadius: 10,
                border: "4px solid #F59E0B",
                boxShadow: "0 0 0 6px rgba(245, 158, 11, 0.24)",
                pointerEvents: "none",
                opacity: interpolate(
                  frame,
                  [0.9 * fps, 1.35 * fps, durationInFrames - 10, durationInFrames],
                  [0, 1, 1, 0],
                  {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                  },
                ),
              }}
            />
          </div>
        </div>

        <Sequence
          name="Priority Sheet callout"
          from={0}
          durationInFrames={durationInFrames}
          layout="none"
        >
          <div style={{ position: "absolute", left: 96, bottom: 52 }}>
            <GuidingCallout
              name="Priority Sheet headline"
              eyebrow="Step 2 · Priority Sheet"
              text="Rank topics by deadlines & importance"
              accentColor="#F59E0B"
            />
          </div>
        </Sequence>
      </div>
    </>
  );
};

export const ScenePrioritizer = Interactive.create({
  Component: ScenePrioritizerInner,
  layout: "absolute-fill",
});
