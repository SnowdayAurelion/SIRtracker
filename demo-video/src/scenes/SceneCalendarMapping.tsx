import {
  Easing,
  Interactive,
  Sequence,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { GuidingCallout } from "../components/GuidingCallout";
import { SANS_FONT } from "../fonts";

const EVENT_TITLE = "CAD Pipelines";

const SceneCalendarMappingInner = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const typedCount = Math.floor(
    interpolate(frame, [16, 56], [0, EVENT_TITLE.length], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
  );
  const typedText = EVENT_TITLE.slice(0, typedCount);
  const showCaret = frame >= 10 && frame < 96 && Math.floor(frame / 10) % 2 === 0;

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
        {/* Clean light Google Calendar weekly viewport */}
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
            fontFamily: SANS_FONT,
          }}
        >
          {/* Top Calendar bar */}
          <div
            style={{
              height: 68,
              borderBottom: "1px solid #E0E3E7",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "0 28px",
              backgroundColor: "#F8FAFD",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 8,
                  backgroundColor: "#1A73E8",
                  color: "#FFFFFF",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 20,
                  fontWeight: 700,
                }}
              >
                24
              </div>
              <div
                style={{
                  fontSize: 24,
                  fontWeight: 600,
                  color: "#1F1F1F",
                  letterSpacing: "-0.01em",
                }}
              >
                Calendar
              </div>
              <div
                style={{
                  marginLeft: 18,
                  padding: "6px 16px",
                  borderRadius: 999,
                  border: "1px solid #DADCE0",
                  fontSize: 16,
                  fontWeight: 600,
                  color: "#3C4043",
                  backgroundColor: "#FFFFFF",
                }}
              >
                March 2026
              </div>
            </div>
            <div
              style={{
                padding: "7px 16px",
                borderRadius: 999,
                backgroundColor: "#E8F0FE",
                color: "#1967D2",
                fontSize: 15,
                fontWeight: 600,
              }}
            >
              Week
            </div>
          </div>

          {/* Day headers */}
          <div
            style={{
              height: 84,
              display: "flex",
              borderBottom: "1px solid #E0E3E7",
              backgroundColor: "#FFFFFF",
            }}
          >
            <div style={{ width: 92, borderRight: "1px solid #E0E3E7" }} />
            {[
              ["SUN", "22", false],
              ["MON", "23", false],
              ["TUE", "24", true],
              ["WED", "25", false],
              ["THU", "26", false],
              ["FRI", "27", false],
              ["SAT", "28", false],
            ].map(([day, num, active]) => (
              <div
                key={String(day)}
                style={{
                  flex: 1,
                  borderRight: "1px solid #E8EAED",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 4,
                }}
              >
                <span
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    letterSpacing: "0.06em",
                    color: active ? "#1A73E8" : "#70757A",
                  }}
                >
                  {day}
                </span>
                <span
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 999,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 22,
                    fontWeight: active ? 700 : 500,
                    backgroundColor: active ? "#1A73E8" : "transparent",
                    color: active ? "#FFFFFF" : "#3C4043",
                  }}
                >
                  {num}
                </span>
              </div>
            ))}
          </div>

          {/* Weekly grid rows */}
          <div style={{ position: "relative", height: 692, display: "flex" }}>
            {/* Time gutter */}
            <div
              style={{
                width: 92,
                borderRight: "1px solid #E0E3E7",
                backgroundColor: "#FFFFFF",
              }}
            >
              {["11 AM", "12 PM", "1 PM", "2 PM", "3 PM", "4 PM", "5 PM"].map(
                (label, idx) => (
                  <div
                    key={label}
                    style={{
                      height: 98,
                      paddingRight: 12,
                      display: "flex",
                      justifyContent: "flex-end",
                      alignItems: "flex-start",
                      paddingTop: idx === 0 ? 10 : 0,
                      marginTop: idx === 0 ? 0 : -10,
                      fontSize: 14,
                      fontWeight: 500,
                      color: "#70757A",
                    }}
                  >
                    {idx === 0 ? "" : label}
                  </div>
                ),
              )}
            </div>

            {/* 7 day columns */}
            <div
              style={{
                flex: 1,
                display: "flex",
                position: "relative",
              }}
            >
              {[0, 1, 2, 3, 4, 5, 6].map((col) => (
                <div
                  key={col}
                  style={{
                    flex: 1,
                    borderRight: "1px solid #E8EAED",
                    display: "flex",
                    flexDirection: "column",
                  }}
                >
                  {[0, 1, 2, 3, 4, 5, 6].map((row) => (
                    <div
                      key={row}
                      style={{
                        height: 98,
                        borderBottom: "1px solid #E8EAED",
                      }}
                    />
                  ))}
                </div>
              ))}

              {/* Subtle existing study sessions for context */}
              <div
                style={{
                  position: "absolute",
                  left: "calc(14.285% * 1 + 8px)",
                  top: 196,
                  width: "calc(14.285% - 16px)",
                  height: 94,
                  borderRadius: 10,
                  backgroundColor: "#E8F0FE",
                  border: "1px solid #C5D9FA",
                  padding: "10px 14px",
                  color: "#174EA6",
                }}
              >
                <div style={{ fontSize: 16, fontWeight: 700 }}>SP Agile</div>
                <div style={{ fontSize: 13, marginTop: 2 }}>1 – 2 PM</div>
              </div>

              <div
                style={{
                  position: "absolute",
                  left: "calc(14.285% * 4 + 8px)",
                  top: 392,
                  width: "calc(14.285% - 16px)",
                  height: 94,
                  borderRadius: 10,
                  backgroundColor: "#E6F4EA",
                  border: "1px solid #BCE1C7",
                  padding: "10px 14px",
                  color: "#0D652D",
                }}
              >
                <div style={{ fontSize: 16, fontWeight: 700 }}>CAD Memory</div>
                <div style={{ fontSize: 13, marginTop: 2 }}>3 – 4 PM</div>
              </div>

              {/* Newly saved event appearing on Tue Mar 24, 2:00 – 3:00 PM */}
              <Interactive.Div
                name="Saved calendar event"
                style={{
                  position: "absolute",
                  left: "calc(14.285% * 2 + 8px)",
                  top: 294,
                  width: "calc(14.285% - 16px)",
                  height: 96,
                  borderRadius: 12,
                  backgroundColor: "#1A73E8",
                  boxShadow: "0 12px 30px rgba(26, 115, 232, 0.35)",
                  padding: "12px 14px",
                  color: "#FFFFFF",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  opacity: interpolate(frame, [118, 134], [0, 1], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                  }),
                  scale: interpolate(frame, [118, 140], [0.86, 1], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                    easing: Easing.spring({ damping: 160 }),
                    output: "perceptual-scale",
                  }),
                }}
              >
                <div>
                  <div style={{ fontSize: 17, fontWeight: 700 }}>
                    CAD Pipelines
                  </div>
                  <div style={{ fontSize: 13, opacity: 0.9, marginTop: 2 }}>
                    2:00 – 3:00 PM
                  </div>
                </div>
                <div
                  style={{
                    alignSelf: "flex-start",
                    padding: "3px 10px",
                    borderRadius: 999,
                    backgroundColor: "#188038",
                    color: "#FFFFFF",
                    fontSize: 13,
                    fontWeight: 700,
                    opacity: interpolate(frame, [142, 158], [0, 1], {
                      extrapolateLeft: "clamp",
                      extrapolateRight: "clamp",
                    }),
                  }}
                >
                  Studied ✓
                </div>
              </Interactive.Div>

              {/* Soft backdrop dim while modal is open */}
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  backgroundColor: "rgba(32, 33, 36, 0.16)",
                  pointerEvents: "none",
                  opacity: interpolate(frame, [0, 12, 114, 130], [0, 1, 1, 0], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                  }),
                }}
              />

              {/* Google Calendar Create Event modal */}
              <Interactive.Div
                name="Google Calendar create event modal"
                style={{
                  position: "absolute",
                  left: 724,
                  top: 76,
                  width: 660,
                  borderRadius: 24,
                  backgroundColor: "#FFFFFF",
                  boxShadow: "0 24px 64px rgba(0, 0, 0, 0.28)",
                  border: "1px solid #E0E3E7",
                  overflow: "hidden",
                  opacity: interpolate(frame, [0, 12, 112, 128], [0, 1, 1, 0], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                    easing: Easing.bezier(0.22, 1, 0.36, 1),
                  }),
                  scale: interpolate(
                    frame,
                    [0, 16, 112, 128],
                    [0.94, 1, 1, 0.92],
                    {
                      extrapolateLeft: "clamp",
                      extrapolateRight: "clamp",
                      easing: Easing.spring({ damping: 200 }),
                      output: "perceptual-scale",
                    },
                  ),
                  translate: interpolate(
                    frame,
                    [112, 128],
                    ["0px 0px", "-120px 180px"],
                    {
                      extrapolateLeft: "clamp",
                      extrapolateRight: "clamp",
                      easing: Easing.bezier(0.4, 0, 0.2, 1),
                    },
                  ),
                }}
              >
                {/* Modal top bar */}
                <div
                  style={{
                    height: 54,
                    padding: "0 24px",
                    backgroundColor: "#F0F4F9",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    fontSize: 16,
                    fontWeight: 600,
                    color: "#444746",
                  }}
                >
                  <span>New Event</span>
                  <span style={{ fontSize: 22, color: "#5F6368" }}>×</span>
                </div>

                {/* Modal body */}
                <div
                  style={{
                    padding: "30px 36px 26px 36px",
                    display: "flex",
                    flexDirection: "column",
                    gap: 24,
                  }}
                >
                  {/* Add title input */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    <div
                      style={{
                        paddingBottom: 12,
                        borderBottom: "3px solid #1A73E8",
                        minHeight: 54,
                        display: "flex",
                        alignItems: "center",
                        fontSize: 34,
                        fontWeight: 500,
                        color: typedText ? "#1F1F1F" : "#80868B",
                      }}
                    >
                      {frame >= 60 ? (
                        <>
                          <span
                            style={{
                              padding: "2px 10px",
                              borderRadius: 8,
                              backgroundColor: "rgba(26, 115, 232, 0.14)",
                              color: "#174EA6",
                              fontWeight: 700,
                            }}
                          >
                            CAD
                          </span>
                          <span style={{ width: 10 }} />
                          <span
                            style={{
                              padding: "2px 10px",
                              borderRadius: 8,
                              backgroundColor: "rgba(24, 128, 56, 0.14)",
                              color: "#0D652D",
                              fontWeight: 700,
                            }}
                          >
                            Pipelines
                          </span>
                        </>
                      ) : (
                        <span>{typedText || "Add title"}</span>
                      )}
                      {showCaret ? (
                        <span
                          style={{
                            display: "inline-block",
                            width: 3,
                            height: 36,
                            backgroundColor: "#1A73E8",
                            marginLeft: 3,
                          }}
                        />
                      ) : null}
                    </div>

                    {/* Subject & Topic tags under event title */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 30,
                        paddingLeft: 4,
                        minHeight: 28,
                        opacity: interpolate(frame, [60, 72], [0, 1], {
                          extrapolateLeft: "clamp",
                          extrapolateRight: "clamp",
                        }),
                        translate: interpolate(
                          frame,
                          [60, 74],
                          ["0px -4px", "0px 0px"],
                          {
                            extrapolateLeft: "clamp",
                            extrapolateRight: "clamp",
                            easing: Easing.spring({ damping: 200 }),
                          },
                        ),
                      }}
                    >
                      <span
                        style={{
                          fontSize: 15,
                          fontWeight: 700,
                          color: "#174EA6",
                          backgroundColor: "#E8F0FE",
                          padding: "4px 12px",
                          borderRadius: 999,
                        }}
                      >
                        Subject
                      </span>
                      <span
                        style={{
                          fontSize: 15,
                          fontWeight: 700,
                          color: "#0D652D",
                          backgroundColor: "#E6F4EA",
                          padding: "4px 12px",
                          borderRadius: 999,
                        }}
                      >
                        Topic
                      </span>
                    </div>
                  </div>

                  {/* Date & time row */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 18,
                      color: "#3C4043",
                      fontSize: 22,
                      fontWeight: 500,
                    }}
                  >
                    <svg width={24} height={24} viewBox="0 0 24 24" fill="none">
                      <circle
                        cx="12"
                        cy="12"
                        r="9"
                        stroke="#5F6368"
                        strokeWidth="2"
                      />
                      <path
                        d="M12 7V12L15.5 14"
                        stroke="#5F6368"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>
                    <span>Tue, Mar 24 · 2:00 – 3:00 PM</span>
                  </div>

                  {/* Calendar name row (no color picker / no color codes) */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 18,
                      color: "#3C4043",
                      fontSize: 22,
                      fontWeight: 500,
                    }}
                  >
                    <svg width={24} height={24} viewBox="0 0 24 24" fill="none">
                      <rect
                        x="3"
                        y="5"
                        width="18"
                        height="16"
                        rx="3"
                        stroke="#5F6368"
                        strokeWidth="2"
                      />
                      <path
                        d="M3 10H21M8 3V7M16 3V7"
                        stroke="#5F6368"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>
                    <span>Study Sessions</span>
                  </div>

                  {/* Action buttons */}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "flex-end",
                      alignItems: "center",
                      gap: 16,
                      paddingTop: 8,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 20,
                        fontWeight: 600,
                        color: "#5F6368",
                        padding: "12px 18px",
                      }}
                    >
                      Cancel
                    </span>
                    <div
                      style={{
                        padding: "12px 34px",
                        borderRadius: 999,
                        backgroundColor: "#1A73E8",
                        color: "#FFFFFF",
                        fontSize: 20,
                        fontWeight: 700,
                        boxShadow: "0 4px 12px rgba(26, 115, 232, 0.35)",
                        scale: interpolate(
                          frame,
                          [98, 106, 114],
                          [1, 0.92, 1],
                          {
                            extrapolateLeft: "clamp",
                            extrapolateRight: "clamp",
                            output: "perceptual-scale",
                          },
                        ),
                      }}
                    >
                      Save
                    </div>
                  </div>
                </div>
              </Interactive.Div>
            </div>
          </div>
        </div>

        <Sequence
          name="Calendar callout"
          from={0}
          durationInFrames={durationInFrames}
          layout="none"
        >
          <div style={{ position: "absolute", left: 96, bottom: 52 }}>
            <GuidingCallout
              name="Calendar step headline"
              eyebrow="Step 3 · Google Calendar"
              text="Mark when you studied in Google Calendar"
              accentColor="#60A5FA"
            />
          </div>
        </Sequence>
      </div>
    </>
  );
};

export const SceneCalendarMapping = Interactive.create({
  Component: SceneCalendarMappingInner,
  layout: "absolute-fill",
});
