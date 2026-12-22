import type React from "react";
import {
  Easing,
  Interactive,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { SANS_FONT } from "../fonts";

type GuidingCalloutProps = {
  readonly eyebrow?: string;
  readonly text: string;
  readonly accentColor?: string;
  readonly fadeOutEnd?: boolean;
  readonly style?: React.CSSProperties;
};

const GuidingCalloutInner = ({
  eyebrow,
  text,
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
        flexDirection: "column",
        gap: 4,
        padding: "16px 26px",
        borderRadius: 14,
        backgroundColor: "rgba(17, 20, 24, 0.94)",
        border: "1px solid #333C4A",
        boxShadow: "0 12px 32px rgba(0, 0, 0, 0.42)",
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
      {eyebrow ? (
        <div
          style={{
            fontFamily: SANS_FONT,
            fontSize: 22,
            fontWeight: 600,
            color: accentColor,
            lineHeight: 1.2,
          }}
        >
          {eyebrow}
        </div>
      ) : null}
      <div
        style={{
          fontFamily: SANS_FONT,
          fontSize: 42,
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
  );
};

export const GuidingCallout = Interactive.create({
  Component: GuidingCalloutInner,
  layout: "none",
  schema: {
    eyebrow: { type: "string", default: "", description: "Eyebrow" },
    text: { type: "string", default: "Guiding label", description: "Headline" },
    accentColor: { type: "color", default: "#60A5FA", description: "Accent" },
    fadeOutEnd: {
      type: "boolean",
      default: true,
      description: "Fade out at end",
    },
  },
});
