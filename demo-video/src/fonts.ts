import { loadFont as loadPlusJakartaSans } from "@remotion/google-fonts/PlusJakartaSans";
import { loadFont as loadJetBrainsMono } from "@remotion/google-fonts/JetBrainsMono";

export const { fontFamily: SANS_FONT } = loadPlusJakartaSans("normal", {
  weights: ["500", "600", "700"],
  subsets: ["latin"],
});

export const { fontFamily: MONO_FONT } = loadJetBrainsMono("normal", {
  weights: ["500", "700"],
  subsets: ["latin"],
});
