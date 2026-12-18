import { NextRequest, NextResponse } from "next/server";
import { createHash } from "crypto";
import { z } from "zod";

const GAS = process.env.GAS_WEB_APP_URL ?? "";
const SECRET = process.env.GAS_WEBHOOK_SECRET ?? "";

const schema = z.object({
  nama: z.string().trim().min(2).max(60),
  asal: z.string().trim().max(60).optional().default(""),
  isi: z.string().trim().min(5).max(1000),
  foto: z.string().max(450_000).startsWith("data:image/").optional(),
  website: z.string().optional(), // honeypot
});

let cache: { t: number; data: unknown } | null = null;
const hits = new Map<string, number[]>();

export async function GET() {
  if (cache && Date.now() - cache.t < 10_000) return NextResponse.json(cache.data);
  try {
    const r = await fetch(`${GAS}?secret=${encodeURIComponent(SECRET)}`, { cache: "no-store" });
    const data = await r.json();
    if (data.ok) cache = { t: Date.now(), data };
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ ok: false, items: [] }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "0";
  const ipHash = createHash("sha256").update(ip + SECRET).digest("hex").slice(0, 24);
  const now = Date.now();
  const recent = (hits.get(ipHash) ?? []).filter((t) => now - t < 600_000);
  if (recent.length >= 5)
    return NextResponse.json({ ok: false, error: "Terlalu sering mengirim. Coba lagi 10 menit lagi." }, { status: 429 });
  hits.set(ipHash, [...recent, now]);

  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success)
    return NextResponse.json({ ok: false, error: "Nama minimal 2 huruf dan isi catatan minimal 5 huruf." }, { status: 400 });
  if (p.data.website) return NextResponse.json({ ok: true }); // bot: pura-pura sukses

  try {
    const { website: _w, ...body } = p.data;
    const r = await fetch(GAS, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({ ...body, ipHash, secret: SECRET }),
    });
    return NextResponse.json(await r.json());
  } catch {
    return NextResponse.json({ ok: false, error: "Koneksi ke server gagal. Coba lagi." }, { status: 502 });
  }
}
