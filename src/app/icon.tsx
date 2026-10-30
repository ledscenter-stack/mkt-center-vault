import { ImageResponse } from "next/og";
import { AppIconArt } from "@/components/brand/app-icon-art";

const variants = {
  "32": { size: 32, safeArea: false },
  "192": { size: 192, safeArea: false },
  "512": { size: 512, safeArea: false },
  maskable: { size: 512, safeArea: true },
} as const;

type VariantId = keyof typeof variants;

export function generateImageMetadata() {
  return (Object.keys(variants) as VariantId[]).map((id) => ({
    id,
    contentType: "image/png",
    size: { width: variants[id].size, height: variants[id].size },
  }));
}

export default async function Icon({ id }: { id: Promise<string | number> }) {
  const variant = variants[(await id) as VariantId] ?? variants["192"];
  return new ImageResponse(<AppIconArt size={variant.size} safeArea={variant.safeArea} />, {
    width: variant.size,
    height: variant.size,
  });
}
