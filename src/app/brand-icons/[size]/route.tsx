import { ImageResponse } from "next/og";

const sizes = { "180": 180, "192": 192, "512": 512 } as const;
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(sizes).map((size) => ({ size }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ size: string }> },
) {
  const { size } = await params;
  if (!Object.hasOwn(sizes, size)) return new Response(null, { status: 404 });
  const width = sizes[size as keyof typeof sizes];

  return new ImageResponse(
    <div
      style={{
        width,
        height: width,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#080D18",
      }}
    >
      <svg width={width} height={width} viewBox="0 0 100 100" fill="none">
        <path d="M15 33V16h17m53 51v17H68" stroke="#00D9FF" strokeWidth="2.5" />
        <path
          d="M24 61V30h13l7 6v5l-6 5 7 5v5l-7 5H24m0-15h14m13-16h17L51 61h17"
          stroke="#F5F7FA"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path
          d="M32 76h6v-2l-2-2h-2l-2 2v4l2 2h4m5 0v-8h4l2 2v6m12-8v9l-2 2h-3m5-9-2-2h-2l-2 2v3l2 2h2l2-2"
          stroke="#D4AF37"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M72 30h4v4h-4z" fill="#00D9FF" />
      </svg>
    </div>,
    { width, height: width },
  );
}
