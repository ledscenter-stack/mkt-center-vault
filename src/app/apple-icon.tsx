import { ImageResponse } from "next/og";
import { AppIconArt } from "@/components/brand/app-icon-art";

// Ícone da tela inicial do iPhone/iPad (o iOS aplica os cantos arredondados).
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(<AppIconArt size={180} />, size);
}
