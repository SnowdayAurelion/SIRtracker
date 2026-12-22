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

const SceneLearningEfficiencyInner = () => {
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
            "radial-gradient(circle at 20% 10%, rgba(96, 165, 250, 0.1), transparent 45%), radial-gradient(circle at 80% 90%, rgba(34, 197, 94, 0.08), transparent 45%)",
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
              transformOrigin: "50% 42%",
              scale: interpolate(frame, [0, durationInFrames], [1, 1.025], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.bezier(0.22, 1, 0.36, 1),
                output: "perceptual-scale",
              }),
            }}
          >
            <Video
              name="Mastery sheet footage"
              src={staticFile("sheet-learning-efficiency.mp4")}
              trimBefore={5 * fps}
              playbackRate={0.02}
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

            {/* Highlight frame: Session ratings */}
            <Interactive.Div
              name="Session log highlight box"
              style={{
                position: "absolute",
                left: "2.3%",
                top: "3.0%",
                width: "49.1%",
                height: "93%",
                borderRadius: 12,
                border: "4px solid #60A5FA",
                boxShadow: "0 0 0 6px rgba(96, 165, 250, 0.22)",
                pointerEvents: "none",
                opacity: interpolate(
                  frame,
                  [0, 12, 3.7 * fps, 4.2 * fps],
                  [0, 1, 1, 0],
                  {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                  },
                ),
              }}
            />

            {/* Highlight frame: Subject target goals */}
            <Interactive.Div
              name="Subject goals highlight box"
              style={{
                position: "absolute",
                left: "58.4%",
                top: "3.0%",
                width: "41.2%",
                height: "37%",
                borderRadius: 12,
                border: "4px solid #22C55E",
                boxShadow: "0 0 0 6px rgba(34, 197, 94, 0.22)",
                pointerEvents: "none",
                opacity: interpolate(
                  frame,
                  [3.8 * fps, 4.3 * fps, durationInFrames - 10, durationInFrames],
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
          name="Step 1 Phase 1 callout"
          from={0}
          durationInFrames={Math.round(4.0 * fps)}
          layout="none"
        >
          <div style={{ position: "absolute", left: 96, bottom: 52 }}>
            <GuidingCallout
              name="Rate sessions callout"
              eyebrow="Step 1 · Mastery Sheet"
              text="Rate each study session with stars"
              accentColor="#60A5FA"
            />
          </div>
        </Sequence>

        <Sequence
          name="Step 1 Phase 2 callout"
          from={Math.round(4.0 * fps)}
          durationInFrames={durationInFrames - Math.round(4.0 * fps)}
          layout="none"
        >
          <div style={{ position: "absolute", left: 96, bottom: 52 }}>
            <GuidingCallout
              name="Target goals callout"
              eyebrow="Step 1 · Subject Goals"
              text="Compare against your target goals"
              accentColor="#22C55E"
            />
          </div>
        </Sequence>
      </div>
    </>
  );
};

export const SceneLearningEfficiency = Interactive.create({
  Component: SceneLearningEfficiencyInner,
  layout: "absolute-fill",
});
