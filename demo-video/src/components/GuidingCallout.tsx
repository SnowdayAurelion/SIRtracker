import type React from "react";
import {
  Easing,
  Interactive,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { MONO_FONT, SANS_FONT } from "../fonts";

type GuidingCalloutProps = {
  readonly eyebrow?: string;
  readonly text: string;
  readonly badge?: string;
  readonly accentColor?: string;
  readonly fadeOutEnd?: boolean;
  readonly style?: React.CSSProperties;
};

const GuidingCalloutInner = ({
  eyebrow,
  text,
  badge,
  accentColor = "#60A5FA",
  fadeOutEnd = true,
  style,
}: GuidingCalloutProps) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 20,
        padding: "18px 28px",
        borderRadius: 16,
        backgroundColor: "rgba(17, 20, 24, 0.92)",
        border: "1px solid #333C4A",
        boxShadow: "0 18px 50px rgba(0, 0, 0, 0.45)",
        backdropFilter: "blur(12px)",
        maxWidth: 1640,
        opacity: fadeOutEnd
          ? interpolate(
              frame,
              [0, 12, Math.max(13, durationInFrames - 12), Math.max(14, durationInFrames)],
              [0, 1, 1, 0],
              {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.bezier(0.22, 1, 0.36, 1),
              },
            )
          : interpolate(frame, [0, 14], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.22, 1, 0.36, 1),
            }),
        translate: interpolate(frame, [0, 16], ["0px 18px", "0px 0px"], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.spring({ damping: 200 }),
        }),
        scale: interpolate(frame, [0, 16], [0.96, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.spring({ damping: 200 }),
          output: "perceptual-scale",
        }),
        ...style,
      }}
    >
      <div
        style={{
          width: 6,
          alignSelf: "stretch",
          borderRadius: 999,
          backgroundColor: accentColor,
          flexShrink: 0,
        }}
      />
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {eyebrow ? (
          <div
            style={{
              fontFamily: MONO_FONT,
              fontSize: 22,
              fontWeight: 700,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: accentColor,
              lineHeight: 1.15,
            }}
          >
            {eyebrow}
          </div>
        ) : null}
        <div
          style={{
            fontFamily: SANS_FONT,
            fontSize: 44,
            fontWeight: 700,
            letterSpacing: "-0.02em",
            color: "#F3F4F6",
            lineHeight: 1.15,
            whiteSpace: "nowrap",
          }}
        >
          {text}
        </div>
      </div>
      {badge ? (
        <div
          style={{
            marginLeft: 8,
            padding: "8px 16px",
            borderRadius: 999,
            backgroundColor: "#222831",
            border: "1px solid #333C4A",
            fontFamily: MONO_FONT,
            fontSize: 24,
            fontWeight: 700,
            color: accentColor,
            whiteSpace: "nowrap",
            lineHeight: 1.1,
          }}
        >
          {badge}
        </div>
      ) : null}
    </div>
  );
};

export const GuidingCallout = Interactive.create({
  Component: GuidingCalloutInner,
  layout: "none",
  schema: {
    eyebrow: { type: "string", default: "", description: "Eyebrow" },
    text: { type: "string", default: "Guiding label", description: "Headline" },
    badge: { type: "string", default: "", description: "Badge" },
    accentColor: { type: "color", default: "#60A5FA", description: "Accent" },
    fadeOutEnd: {
      type: "boolean",
      default: true,
      description: "Fade out at end",
    },
  },
});
