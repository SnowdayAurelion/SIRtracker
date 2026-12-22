import {
  Easing,
  Interactive,
  Sequence,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { GuidingCallout } from "../components/GuidingCallout";
import { MONO_FONT, SANS_FONT } from "../fonts";

const SceneDataSyncInner = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const p1 = interpolate(frame, [16, 70], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.35, 0, 0.25, 1),
  });
  const p2 = interpolate(frame, [30, 84], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.35, 0, 0.25, 1),
  });
  const p3 = interpolate(frame, [44, 98], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.35, 0, 0.25, 1),
  });

  // Approximate cubic bezier positions for glowing data dots
  const dot = (y0: number, t: number) => {
    const x0 = 590;
    const x1 = 830;
    const x2 = 960;
    const x3 = 1190;
    const y3 = 440;
    const mt = 1 - t;
    const x =
      mt * mt * mt * x0 +
      3 * mt * mt * t * x1 +
      3 * mt * t * t * x2 +
      t * t * t * x3;
    const y =
      mt * mt * mt * y0 +
      3 * mt * mt * t * y0 +
      3 * mt * t * t * y3 +
      t * t * t * y3;
    return { x, y };
  };

  const d1 = dot(240, p1);
  const d2 = dot(440, p2);
  const d3 = dot(640, p3);

  return (
    <>
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundColor: "#111418",
          backgroundImage:
            "radial-gradient(circle at 68% 44%, rgba(96, 165, 250, 0.16), transparent 48%), radial-gradient(circle at 22% 44%, rgba(34, 197, 94, 0.1), transparent 48%)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage:
              "linear-gradient(rgba(51, 60, 74, 0.24) 1px, transparent 1px), linear-gradient(90deg, rgba(51, 60, 74, 0.24) 1px, transparent 1px)",
            backgroundSize: "64px 64px",
            opacity: 0.45,
          }}
        />

        {/* Animated SVG connector lines + flowing pulses */}
        <svg
          width={1920}
          height={1080}
          viewBox="0 0 1920 1080"
          style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
        >
          {/* Base dashed paths */}
          <path
            d="M 590 240 C 830 240 960 440 1190 440"
            stroke="#333C4A"
            strokeWidth={4}
            fill="none"
          />
          <path
            d="M 590 440 C 830 440 960 440 1190 440"
            stroke="#333C4A"
            strokeWidth={4}
            fill="none"
          />
          <path
            d="M 590 640 C 830 640 960 440 1190 440"
            stroke="#333C4A"
            strokeWidth={4}
            fill="none"
          />

          {/* Lit progress trails */}
          <path
            d="M 590 240 C 830 240 960 440 1190 440"
            stroke="#22C55E"
            strokeWidth={4}
            fill="none"
            strokeDasharray="720"
            strokeDashoffset={interpolate(frame, [16, 70], [720, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            })}
            opacity={0.85}
          />
          <path
            d="M 590 440 C 830 440 960 440 1190 440"
            stroke="#F59E0B"
            strokeWidth={4}
            fill="none"
            strokeDasharray="620"
            strokeDashoffset={interpolate(frame, [30, 84], [620, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            })}
            opacity={0.85}
          />
          <path
            d="M 590 640 C 830 640 960 440 1190 440"
            stroke="#60A5FA"
            strokeWidth={4}
            fill="none"
            strokeDasharray="720"
            strokeDashoffset={interpolate(frame, [44, 98], [720, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            })}
            opacity={0.85}
          />

          {/* Moving data pulses */}
          {p1 > 0 && p1 < 1 ? (
            <circle cx={d1.x} cy={d1.y} r={11} fill="#86EFAC" />
          ) : null}
          {p2 > 0 && p2 < 1 ? (
            <circle cx={d2.x} cy={d2.y} r={11} fill="#FCD34D" />
          ) : null}
          {p3 > 0 && p3 < 1 ? (
            <circle cx={d3.x} cy={d3.y} r={11} fill="#93C5FD" />
          ) : null}
        </svg>

        {/* Source Card 1: Mastery Sheet */}
        <Interactive.Div
          name="Mastery Sheet source"
          style={{
            position: "absolute",
            left: 80,
            top: 174,
            width: 510,
            height: 132,
            borderRadius: 20,
            backgroundColor: "#1A1F26",
            border: "2px solid #22C55E",
            boxShadow: "0 20px 50px rgba(0, 0, 0, 0.4)",
            display: "flex",
            alignItems: "center",
            gap: 22,
            padding: "0 30px",
            opacity: interpolate(frame, [0, 14], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            translate: interpolate(frame, [0, 18], ["-30px 0px", "0px 0px"], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.spring({ damping: 200 }),
            }),
          }}
        >
          <div
            style={{
              width: 60,
              height: 60,
              borderRadius: 16,
              backgroundColor: "rgba(34, 197, 94, 0.16)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: MONO_FONT,
              fontSize: 28,
              fontWeight: 700,
              color: "#86EFAC",
            }}
          >
            ★
          </div>
          <div>
            <div
              style={{
                fontFamily: SANS_FONT,
                fontSize: 32,
                fontWeight: 700,
                color: "#F3F4F6",
              }}
            >
              Mastery Sheet
            </div>
            <div
              style={{
                fontFamily: SANS_FONT,
                fontSize: 20,
                fontWeight: 500,
                color: "#B0B7C3",
                whiteSpace: "nowrap",
              }}
            >
              Google Sheets · Ratings &amp; goals
            </div>
          </div>
        </Interactive.Div>

        {/* Source Card 2: Priority Sheet */}
        <Interactive.Div
          name="Priority Sheet source"
          style={{
            position: "absolute",
            left: 80,
            top: 374,
            width: 510,
            height: 132,
            borderRadius: 20,
            backgroundColor: "#1A1F26",
            border: "2px solid #F59E0B",
            boxShadow: "0 20px 50px rgba(0, 0, 0, 0.4)",
            display: "flex",
            alignItems: "center",
            gap: 22,
            padding: "0 30px",
            opacity: interpolate(frame, [6, 20], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            translate: interpolate(frame, [6, 24], ["-30px 0px", "0px 0px"], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.spring({ damping: 200 }),
            }),
          }}
        >
          <div
            style={{
              width: 60,
              height: 60,
              borderRadius: 16,
              backgroundColor: "rgba(245, 158, 11, 0.16)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: MONO_FONT,
              fontSize: 28,
              fontWeight: 700,
              color: "#FCD34D",
            }}
          >
            %
          </div>
          <div>
            <div
              style={{
                fontFamily: SANS_FONT,
                fontSize: 32,
                fontWeight: 700,
                color: "#F3F4F6",
              }}
            >
              Priority Sheet
            </div>
            <div
              style={{
                fontFamily: SANS_FONT,
                fontSize: 20,
                fontWeight: 500,
                color: "#B0B7C3",
                whiteSpace: "nowrap",
              }}
            >
              Google Sheets · Deadlines &amp; ranking
            </div>
          </div>
        </Interactive.Div>

        {/* Source Card 3: Google Calendar */}
        <Interactive.Div
          name="Google Calendar source"
          style={{
            position: "absolute",
            left: 80,
            top: 574,
            width: 510,
            height: 132,
            borderRadius: 20,
            backgroundColor: "#1A1F26",
            border: "2px solid #60A5FA",
            boxShadow: "0 20px 50px rgba(0, 0, 0, 0.4)",
            display: "flex",
            alignItems: "center",
            gap: 22,
            padding: "0 30px",
            opacity: interpolate(frame, [12, 26], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            translate: interpolate(frame, [12, 30], ["-30px 0px", "0px 0px"], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.spring({ damping: 200 }),
            }),
          }}
        >
          <div
            style={{
              width: 60,
              height: 60,
              borderRadius: 16,
              backgroundColor: "rgba(96, 165, 250, 0.16)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: MONO_FONT,
              fontSize: 24,
              fontWeight: 700,
              color: "#93C5FD",
            }}
          >
            24
          </div>
          <div>
            <div
              style={{
                fontFamily: SANS_FONT,
                fontSize: 32,
                fontWeight: 700,
                color: "#F3F4F6",
              }}
            >
              Google Calendar
            </div>
            <div
              style={{
                fontFamily: SANS_FONT,
                fontSize: 20,
                fontWeight: 500,
                color: "#B0B7C3",
                whiteSpace: "nowrap",
              }}
            >
              Marked study sessions
            </div>
          </div>
        </Interactive.Div>

        {/* Destination Card: Local App */}
        <Interactive.Div
          name="Local App destination"
          style={{
            position: "absolute",
            left: 1190,
            top: 294,
            width: 560,
            height: 292,
            borderRadius: 26,
            backgroundColor: "#1A1F26",
            border: "2.5px solid #60A5FA",
            boxShadow: "0 28px 80px rgba(0, 0, 0, 0.55)",
            padding: "42px 44px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            scale: interpolate(frame, [90, 108, 126], [1, 1.04, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.spring({ damping: 160 }),
              output: "perceptual-scale",
            }),
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div
              style={{
                fontFamily: MONO_FONT,
                fontSize: 22,
                fontWeight: 700,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                color: "#93C5FD",
              }}
            >
              Local App
            </div>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 10,
                padding: "8px 18px",
                borderRadius: 999,
                backgroundColor: "rgba(34, 197, 94, 0.16)",
                border: "1px solid rgba(34, 197, 94, 0.55)",
                fontFamily: MONO_FONT,
                fontSize: 20,
                fontWeight: 700,
                color: "#86EFAC",
                opacity: interpolate(frame, [88, 108], [0.25, 1], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                }),
              }}
            >
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 999,
                  backgroundColor: "#22C55E",
                  display: "inline-block",
                }}
              />
              Connected · Synced
            </div>
          </div>

          <div
            style={{
              fontFamily: SANS_FONT,
              fontSize: 48,
              fontWeight: 700,
              color: "#F3F4F6",
              letterSpacing: "-0.025em",
              lineHeight: 1.1,
            }}
          >
            Study Session Tracker
          </div>

          <div
            style={{
              fontFamily: SANS_FONT,
              fontSize: 26,
              fontWeight: 500,
              color: "#B0B7C3",
            }}
          >
            Timeline · Mastery · Priorities
          </div>
        </Interactive.Div>

        <Sequence
          name="Sync bridge callout"
          from={0}
          durationInFrames={durationInFrames}
          layout="none"
        >
          <div style={{ position: "absolute", left: 96, bottom: 52 }}>
            <GuidingCallout
              name="Sync bridge headline"
              eyebrow="Automatic Sync"
              text="Google Sheets and Calendar flow into the local app"
              accentColor="#60A5FA"
            />
          </div>
        </Sequence>
      </div>
    </>
  );
};

export const SceneDataSync = Interactive.create({
  Component: SceneDataSyncInner,
  layout: "absolute-fill",
});
