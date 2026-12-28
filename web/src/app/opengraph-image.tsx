import { ImageResponse } from "next/og";

export const dynamic = "force-dynamic";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "DalalWall — India ↔ US Stock Market Bridge";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "linear-gradient(135deg, #09090b 0%, #111118 55%, #0c192c 100%)",
          padding: "64px",
          color: "#f4f4f5",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div
            style={{
              width: "52px",
              height: "52px",
              borderRadius: "12px",
              background: "linear-gradient(135deg, #f59e0b, #38bdf8)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "26px",
              fontWeight: 800,
              color: "#09090b",
            }}
          >
            DW
          </div>
          <div style={{ fontSize: "30px", fontWeight: 700, letterSpacing: "-0.02em" }}>
            Dalal<span style={{ color: "#38bdf8" }}>Wall</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "960px" }}>
          <div
            style={{
              fontSize: "62px",
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
            }}
          >
            Wall Street &amp; Dalal Street, in one currency lens.
          </div>
          <div style={{ fontSize: "26px", color: "#a1a1aa", lineHeight: 1.35 }}>
            Unified NSE + US screener · INR ↔ USD FX normalization · Overnight lag-1 ripple &amp; divergence tracker.
          </div>
        </div>

        <div style={{ display: "flex", gap: "20px", fontSize: "20px" }}>
          <div
            style={{
              padding: "10px 20px",
              borderRadius: "999px",
              background: "rgba(245,158,11,0.16)",
              color: "#fcd34d",
              border: "1px solid rgba(245,158,11,0.35)",
            }}
          >
            NSE Leaders · ₹ INR
          </div>
          <div
            style={{
              padding: "10px 20px",
              borderRadius: "999px",
              background: "rgba(56,189,248,0.16)",
              color: "#7dd3fc",
              border: "1px solid rgba(56,189,248,0.35)",
            }}
          >
            US Peers · $ USD
          </div>
          <div
            style={{
              padding: "10px 20px",
              borderRadius: "999px",
              background: "rgba(167,139,250,0.16)",
              color: "#c4b5fd",
              border: "1px solid rgba(167,139,250,0.35)",
            }}
          >
            Lag-1 β &amp; Z-Score Divergences
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
