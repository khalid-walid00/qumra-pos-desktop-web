import { useState } from "react";

interface ProductPatchProps {
  name: string;
  img?: string;
  size?: "sm" | "md" | "lg";
}

/** Square avatar for a product: shows the image if available, else the first two letters on a neutral background. */
export function ProductPatch({ name, img, size = "md" }: ProductPatchProps) {
  const dim = size === "lg" ? 96 : size === "sm" ? 44 : 64;
  const initials = (name || "").replace(/[^؀-ۿA-Za-z]/g, "").slice(0, 2);
  const [failed, setFailed] = useState(false);
  return (
    <div
      style={{
        width: dim,
        height: dim,
        borderRadius: 12,
        background: "var(--color-ink-100)",
        color: "var(--color-ink-500)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: 600,
        fontSize: dim * 0.3,
        flexShrink: 0,
        overflow: "hidden",
        position: "relative",
      }}
    >
      {img && !failed ? (
        <img
          src={img}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            display: "block",
          }}
        />
      ) : (
        initials || "—"
      )}
    </div>
  );
}
