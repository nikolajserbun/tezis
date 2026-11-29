import { Manrope, Nunito, Unbounded } from "next/font/google";
import "./concept.css";

const body = Manrope({ subsets: ["latin", "cyrillic"], variable: "--font-concept-body", display: "swap" });
const display = Unbounded({ subsets: ["latin", "cyrillic"], variable: "--font-concept-display", display: "swap" });
const playful = Nunito({ subsets: ["latin", "cyrillic"], variable: "--font-concept-play", display: "swap" });

export default function ConceptLayout({ children }: { children: React.ReactNode }) {
  return <div className={`concept-root ${body.variable} ${display.variable} ${playful.variable}`}>{children}</div>;
}
