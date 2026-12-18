import { lookOf } from "../lib/look";
import { IconTile } from "../ui";

/** A service's mark: an icon tile in its own tint. */
export function ProviderMark({ providerId, size = "md" }: { providerId: string; size?: "sm" | "md" }) {
  const look = lookOf(providerId);
  return <IconTile icon={look.icon} tint={look.tint} size={size} />;
}
