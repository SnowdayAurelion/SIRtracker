import {
  CanvasImage,
  Easing,
  Interactive,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { MONO_FONT, SANS_FONT } from "../fonts";

const SceneOutroInner = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <>
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundColor: "#111418",
          backgroundImage:
            "radial-gradient(circle at 22% 52%, rgba(96, 165, 250, 0.14), transparent 48%)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "88px 104px",
          gap: 72,
          overflow: "hidden",
        }}
      >
        {/* Left: Light-mode preview card */}
        <Interactive.Div
          name="Light mode preview card"
          style={{
            width: 840,
            height: 510,
            borderRadius: 22,
            overflow: "hidden",
            border: "1px solid #333C4A",
            boxShadow: "0 36px 90px rgba(0, 0, 0, 0.58)",
            backgroundColor: "#FFFFFF",
            flexShrink: 0,
            position: "relative",
            opacity: interpolate(frame, [0, 0.5 * fps], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.22, 1, 0.36, 1),
            }),
            rotate: interpolate(frame, [0, 0.7 * fps], ["-4deg", "-1.5deg"], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.spring({ damping: 200 }),
            }),
            translate: interpolate(
              frame,
              [0, 0.7 * fps],
              ["-40px 24px", "0px 0px"],
              {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.spring({ damping: 200 }),
              },
            ),
            scale: interpolate(frame, [0, 0.7 * fps], [0.94, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.spring({ damping: 200 }),
              output: "perceptual-scale",
            }),
          }}
        >
          <CanvasImage
            name="Light mode app screenshot"
            src={staticFile("app-light-preview.png")}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
            }}
          />
          <div
            style={{
              position: "absolute",
              right: 20,
              bottom: 20,
              padding: "8px 16px",
              borderRadius: 999,
              backgroundColor: "rgba(17, 20, 24, 0.88)",
              border: "1px solid #333C4A",
              fontFamily: MONO_FONT,
              fontSize: 20,
              fontWeight: 700,
              color: "#F3F4F6",
            }}
          >
            Light &amp; Dark mode
          </div>
        </Interactive.Div>

        {/* Right: Simple, understated GitHub link */}
        <Interactive.Div
          name="Outro text group"
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
            gap: 20,
            opacity: interpolate(frame, [6, 0.65 * fps], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.22, 1, 0.36, 1),
            }),
            translate: interpolate(
              frame,
              [6, 0.7 * fps],
              ["28px 0px", "0px 0px"],
              {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.spring({ damping: 200 }),
              },
            ),
          }}
        >
          <div
            style={{
              fontFamily: SANS_FONT,
              fontSize: 74,
              fontWeight: 700,
              letterSpacing: "-0.035em",
              color: "#F3F4F6",
              lineHeight: 1.08,
            }}
          >
            Study Session Tracker
          </div>

          <div
            style={{
              fontFamily: SANS_FONT,
              fontSize: 38,
              fontWeight: 500,
              color: "#B0B7C3",
              lineHeight: 1.3,
            }}
          >
            Check it out on GitHub
          </div>

          <div
            style={{
              marginTop: 4,
              fontFamily: MONO_FONT,
              fontSize: 28,
              fontWeight: 500,
              color: "#93C5FD",
              letterSpacing: "-0.01em",
            }}
          >
            github.com/SnowdayAurelion/SIRtracker
          </div>
        </Interactive.Div>
      </div>
    </>
  );
};

export const SceneOutro = Interactive.create({
  Component: SceneOutroInner,
  layout: "absolute-fill",
});
