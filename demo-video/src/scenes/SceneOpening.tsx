import { Video } from "@remotion/media";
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
        {/* 3 vertical background slices split directly through the centers of Arrow 1 (668px) and Arrow 2 (1252px) */}
        {/* Slice 1 (Left): Google Sheets — fades in with Step 1 */}
        <Interactive.Div
          name="Background slice 1: Google Sheets"
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: 668,
            height: 1080,
            overflow: "hidden",
            opacity: interpolate(frame, [0.55 * fps, 1.05 * fps], [0, 0.56], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.22, 1, 0.36, 1),
            }),
          }}
        >
          <Video
            name="Intro Sheets backdrop"
            src={staticFile("sheet-learning-efficiency.mp4")}
            trimBefore={5 * fps}
            playbackRate={0.02}
            muted
            objectFit="cover"
            style={{
              width: "100%",
              height: "100%",
              transformOrigin: "24% 48%",
              scale: interpolate(frame, [0.55 * fps, 228], [1.22, 1.28], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                output: "perceptual-scale"
              })
            }}
          />
        </Interactive.Div>

        {/* Slice 2 (Middle): Google Calendar — fades in with Step 2 */}
        <Interactive.Div
          name="Background slice 2: Google Calendar"
          style={{
            position: "absolute",
            left: 668,
            top: 0,
            width: 584,
            height: 1080,
            overflow: "hidden",
            opacity: interpolate(frame, [1.2 * fps, 1.7 * fps], [0, 0.78], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.22, 1, 0.36, 1),
            }),
          }}
        >
          <CanvasImage
            name="Intro Calendar backdrop"
            src={staticFile("calendar-preview.png")}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              objectPosition: "50% 42%",
              scale: interpolate(
                frame,
                [1.2 * fps, durationInFrames],
                [1.04, 1.1],
                {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                  output: "perceptual-scale",
                },
              ),
            }}
          />
        </Interactive.Div>

        {/* Slice 3 (Right): Local App — fades in with Step 3 */}
        <Interactive.Div
          name="Background slice 3: Local App"
          style={{
            position: "absolute",
            left: 1252,
            top: 0,
            width: 668,
            height: 1080,
            overflow: "hidden",
            opacity: interpolate(frame, [1.85 * fps, 2.35 * fps], [0, 0.78], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.22, 1, 0.36, 1),
            }),
          }}
        >
          <Video
            name="Intro App backdrop"
            src={staticFile("app-opening.mp4")}
            muted
            objectFit="cover"
            style={{
              width: "100%",
              height: "100%",
              scale: interpolate(
                frame,
                [1.85 * fps, durationInFrames],
                [1.06, 1.12],
                {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                  output: "perceptual-scale",
                },
              ),
            }}
          />
        </Interactive.Div>

        {/* Subtle vertical split hairlines aligned with Arrow 1 and Arrow 2 centers */}
        <div
          style={{
            position: "absolute",
            left: 668,
            top: 0,
            bottom: 0,
            width: 2,
            backgroundColor: "rgba(255, 255, 255, 0.16)",
            opacity: interpolate(frame, [1.2 * fps, 1.7 * fps], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            pointerEvents: "none",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 1252,
            top: 0,
            bottom: 0,
            width: 2,
            backgroundColor: "rgba(255, 255, 255, 0.16)",
            opacity: interpolate(frame, [1.85 * fps, 2.35 * fps], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            pointerEvents: "none",
          }}
        />

        {/* Light scrim keeping title legible while keeping background slices clear */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage:
              "radial-gradient(ellipse 68% 34% at 50% 27%, rgba(17, 20, 24, 0.78) 0%, rgba(17, 20, 24, 0.36) 65%, rgba(17, 20, 24, 0.15) 100%), linear-gradient(180deg, rgba(17, 20, 24, 0.35) 0%, rgba(17, 20, 24, 0.18) 55%, rgba(17, 20, 24, 0.42) 100%)",
            pointerEvents: "none",
          }}
        />

        <Interactive.Div
          name="Overview header"
          style={{
            position: "absolute",
            top: 256,
            left: 96,
            right: 96,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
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
              textShadow: "0 8px 32px rgba(0, 0, 0, 0.6)",
            }}
          >
            Study Session Tracker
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
              width: 48,
              textAlign: "center",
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
              width: 48,
              textAlign: "center",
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
