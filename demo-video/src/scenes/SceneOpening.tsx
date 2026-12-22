import { Video } from "@remotion/media";
import {
  Easing,
  Interactive,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { MONO_FONT, SANS_FONT } from "../fonts";

const SceneOpeningInner = () => {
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
        {/* Subtle dimmed background peek of the live dashboard */}
        <Video
          name="Opening backdrop footage"
          src={staticFile("app-opening.mp4")}
          muted
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            opacity: 0.16,
            filter: "blur(10px)",
            scale: interpolate(frame, [0, durationInFrames], [1.04, 1.1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              output: "perceptual-scale",
            }),
          }}
        />

        {/* Dark vignette + subtle studio glow */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage:
              "radial-gradient(circle at 50% 18%, rgba(96, 165, 250, 0.18), transparent 55%), radial-gradient(circle at 80% 80%, rgba(34, 197, 94, 0.1), transparent 48%), linear-gradient(180deg, rgba(17, 20, 24, 0.72) 0%, rgba(17, 20, 24, 0.92) 100%)",
          }}
        />

        {/* Title block */}
        <Interactive.Div
          name="Overview header"
          style={{
            position: "absolute",
            top: 215,
            left: 96,
            right: 96,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 18,
            opacity: interpolate(frame, [0, 0.5 * fps], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.22, 1, 0.36, 1),
            }),
            translate: interpolate(
              frame,
              [0, 0.55 * fps],
              ["0px 24px", "0px 0px"],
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
              fontSize: 84,
              fontWeight: 700,
              letterSpacing: "-0.035em",
              color: "#F3F4F6",
              lineHeight: 1.05,
              textAlign: "center",
            }}
          >
            Study Session Tracker
          </div>
          <div
            style={{
              fontFamily: SANS_FONT,
              fontSize: 40,
              fontWeight: 500,
              color: "#B0B7C3",
              lineHeight: 1.25,
              textAlign: "center",
            }}
          >
            How the workflow fits together
          </div>
        </Interactive.Div>

        {/* 3-step workflow row */}
        <div
          style={{
            position: "absolute",
            top: 520,
            left: 96,
            right: 96,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 28,
          }}
        >
          {/* Step 1 card */}
          <Interactive.Div
            name="Workflow step 1"
            style={{
              width: 480,
              minHeight: 292,
              padding: "38px 36px",
              borderRadius: 22,
              backgroundColor: "rgba(26, 31, 38, 0.94)",
              border: "1.5px solid #333C4A",
              boxShadow: "0 24px 60px rgba(0, 0, 0, 0.45)",
              display: "flex",
              flexDirection: "column",
              gap: 14,
              opacity: interpolate(frame, [0.55 * fps, 1.0 * fps], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.bezier(0.22, 1, 0.36, 1),
              }),
              translate: interpolate(
                frame,
                [0.55 * fps, 1.1 * fps],
                ["0px 28px", "0px 0px"],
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
                width: 56,
                height: 56,
                borderRadius: 16,
                backgroundColor: "rgba(96, 165, 250, 0.16)",
                border: "1px solid rgba(96, 165, 250, 0.5)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: MONO_FONT,
                fontSize: 28,
                fontWeight: 700,
                color: "#93C5FD",
              }}
            >
              1
            </div>
            <div
              style={{
                fontFamily: SANS_FONT,
                fontSize: 40,
                fontWeight: 700,
                color: "#F3F4F6",
                letterSpacing: "-0.02em",
              }}
            >
              Log &amp; Prioritize
            </div>
            <div
              style={{
                fontFamily: SANS_FONT,
                fontSize: 28,
                fontWeight: 500,
                color: "#B0B7C3",
                lineHeight: 1.35,
              }}
            >
              Two Google Sheets
            </div>
          </Interactive.Div>

          {/* Arrow 1 */}
          <Interactive.Div
            name="Arrow 1"
            style={{
              fontFamily: SANS_FONT,
              fontSize: 48,
              fontWeight: 700,
              color: "#60A5FA",
              opacity: interpolate(frame, [1.05 * fps, 1.35 * fps], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
              translate: interpolate(
                frame,
                [1.05 * fps, 1.35 * fps],
                ["-12px 0px", "0px 0px"],
                {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                  easing: Easing.spring({ damping: 200 }),
                },
              ),
            }}
          >
            →
          </Interactive.Div>

          {/* Step 2 card */}
          <Interactive.Div
            name="Workflow step 2"
            style={{
              width: 480,
              minHeight: 292,
              padding: "38px 36px",
              borderRadius: 22,
              backgroundColor: "rgba(26, 31, 38, 0.94)",
              border: "1.5px solid #333C4A",
              boxShadow: "0 24px 60px rgba(0, 0, 0, 0.45)",
              display: "flex",
              flexDirection: "column",
              gap: 14,
              opacity: interpolate(frame, [1.2 * fps, 1.65 * fps], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.bezier(0.22, 1, 0.36, 1),
              }),
              translate: interpolate(
                frame,
                [1.2 * fps, 1.75 * fps],
                ["0px 28px", "0px 0px"],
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
                width: 56,
                height: 56,
                borderRadius: 16,
                backgroundColor: "rgba(245, 158, 11, 0.16)",
                border: "1px solid rgba(245, 158, 11, 0.5)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: MONO_FONT,
                fontSize: 28,
                fontWeight: 700,
                color: "#FCD34D",
              }}
            >
              2
            </div>
            <div
              style={{
                fontFamily: SANS_FONT,
                fontSize: 40,
                fontWeight: 700,
                color: "#F3F4F6",
                letterSpacing: "-0.02em",
              }}
            >
              Mark Sessions
            </div>
            <div
              style={{
                fontFamily: SANS_FONT,
                fontSize: 28,
                fontWeight: 500,
                color: "#B0B7C3",
                lineHeight: 1.35,
              }}
            >
              Google Calendar
            </div>
          </Interactive.Div>

          {/* Arrow 2 */}
          <Interactive.Div
            name="Arrow 2"
            style={{
              fontFamily: SANS_FONT,
              fontSize: 48,
              fontWeight: 700,
              color: "#22C55E",
              opacity: interpolate(frame, [1.7 * fps, 2.0 * fps], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
              translate: interpolate(
                frame,
                [1.7 * fps, 2.0 * fps],
                ["-12px 0px", "0px 0px"],
                {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                  easing: Easing.spring({ damping: 200 }),
                },
              ),
            }}
          >
            →
          </Interactive.Div>

          {/* Step 3 card */}
          <Interactive.Div
            name="Workflow step 3"
            style={{
              width: 480,
              minHeight: 292,
              padding: "38px 36px",
              borderRadius: 22,
              backgroundColor: "rgba(26, 31, 38, 0.94)",
              border: "1.5px solid #333C4A",
              boxShadow: "0 24px 60px rgba(0, 0, 0, 0.45)",
              display: "flex",
              flexDirection: "column",
              gap: 14,
              opacity: interpolate(frame, [1.85 * fps, 2.3 * fps], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.bezier(0.22, 1, 0.36, 1),
              }),
              translate: interpolate(
                frame,
                [1.85 * fps, 2.4 * fps],
                ["0px 28px", "0px 0px"],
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
                width: 56,
                height: 56,
                borderRadius: 16,
                backgroundColor: "rgba(34, 197, 94, 0.16)",
                border: "1px solid rgba(34, 197, 94, 0.5)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: MONO_FONT,
                fontSize: 28,
                fontWeight: 700,
                color: "#86EFAC",
              }}
            >
              3
            </div>
            <div
              style={{
                fontFamily: SANS_FONT,
                fontSize: 40,
                fontWeight: 700,
                color: "#F3F4F6",
                letterSpacing: "-0.02em",
              }}
            >
              Review Progress
            </div>
            <div
              style={{
                fontFamily: SANS_FONT,
                fontSize: 28,
                fontWeight: 500,
                color: "#B0B7C3",
                lineHeight: 1.35,
              }}
            >
              One local dashboard
            </div>
          </Interactive.Div>
        </div>
      </div>
    </>
  );
};

export const SceneOpening = Interactive.create({
  Component: SceneOpeningInner,
  layout: "absolute-fill",
});
