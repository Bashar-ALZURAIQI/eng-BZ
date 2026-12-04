import { ImageResponse } from "next/og";
import { messages } from "../../lib/messages";
import { site } from "../../lib/site";

export const dynamic = "force-static";

export function GET() {
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        position: "relative",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        padding: 78,
        background: "#080D18",
        color: "#F5F7FA",
      }}
    >
      <div
        style={{
          display: "flex",
          width: "100%",
          paddingBottom: 22,
          borderBottom: "1px solid #47607A",
          color: "#00D9FF",
          fontSize: 32,
        }}
      >
        {site.brand}
      </div>
      <div
        style={{
          display: "flex",
          fontSize: 26,
          color: "#D4AF37",
          marginTop: 86,
        }}
      >
        {messages.en.title}
      </div>
      <div
        style={{
          display: "flex",
          fontSize: 82,
          letterSpacing: "-0.06em",
          fontWeight: 700,
          marginTop: 10,
        }}
      >
        {messages.en.name}
      </div>
      <div
        style={{
          display: "flex",
          fontSize: 26,
          color: "#ADBED2",
          marginTop: 33,
        }}
      >
        Engineering · Research · Innovation
      </div>
      <svg
        style={{ position: "absolute", top: 152, right: 60 }}
        width="366"
        height="366"
        viewBox="0 0 366 366"
        fill="none"
      >
        <circle cx="183" cy="183" r="150" stroke="#294761" />
        <circle cx="183" cy="183" r="116" stroke="#294761" />
        <circle cx="183" cy="183" r="82" stroke="#294761" />
        <path d="M0 183h366M183 0v366M76 290 290 76" stroke="#294761" />
        <path
          d="M128 136h110v94H128z"
          transform="rotate(45 183 183)"
          stroke="#00D9FF"
          strokeWidth="2"
        />
        <circle cx="290" cy="76" r="4" fill="#D4AF37" />
        <path d="M172 183h22m-11-11v22" stroke="#00D9FF" strokeWidth="2" />
      </svg>
    </div>,
    { width: 1200, height: 630 },
  );
}
