export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({
    ok: true,
    service: "web",
    mode: process.env.NEXT_PUBLIC_MEMORA_MODE ?? "saas",
    timestamp: new Date().toISOString(),
  });
}
