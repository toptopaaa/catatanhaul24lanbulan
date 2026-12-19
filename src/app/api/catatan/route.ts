import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createHash, randomUUID } from "crypto";
import { z } from "zod";

export const dynamic = "force-dynamic";

const URL_ = process.env.SUPABASE_URL ?? "";
const KEY = process.env.SUPABASE_PUBLISHABLE_KEY ?? "";

const schema = z.object({
  nama: z.string().trim().min(2).max(60),
  asal: z.string().trim().max(60).optional().default(""),
  isi: z.string().trim().min(5).max(1000),
  foto: z.string().max(450_000).startsWith("data:image/jpeg;base64,").optional(),
  website: z.string().optional(), // honeypot
});

const db = () => createClient(URL_, KEY, { auth: { persistSession: false } });
const belumSiap = () => {
  console.error("[catatan] SUPABASE_URL atau SUPABASE_PUBLISHABLE_KEY kosong. Isi di Vercel > Settings > Environment Variables, lalu Redeploy.");
};

let cache: { t: number; items: unknown[] } | null = null;

export async function GET() {
  if (cache && Date.now() - cache.t < 10_000) return NextResponse.json({ ok: true, items: cache.items });
  if (!URL_ || !KEY) {
    belumSiap();
    return NextResponse.json({ ok: false, items: [] }, { status: 500 });
  }
  const { data, error } = await db()
    .from("catatan")
    .select("id,nama,asal,isi,foto_url")
    .eq("status", "live")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) {
    console.error("[catatan] gagal membaca dari Supabase:", error.message);
    return NextResponse.json({ ok: false, items: [] }, { status: 502 });
  }
  cache = { t: Date.now(), items: data };
  return NextResponse.json({ ok: true, items: data });
}

export async function POST(req: NextRequest) {
  if (!URL_ || !KEY) {
    belumSiap();
    return NextResponse.json({ ok: false, error: "Server belum dikonfigurasi. Hubungi panitia." }, { status: 500 });
  }
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success)
    return NextResponse.json({ ok: false, error: "Nama minimal 2 huruf dan isi catatan minimal 5 huruf." }, { status: 400 });
  if (p.data.website) return NextResponse.json({ ok: true }); // bot: pura-pura sukses

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "0";
  const ipHash = createHash("sha256").update(ip + KEY).digest("hex").slice(0, 24);
  const id = randomUUID();
  const supabase = db();
  const fotoPath = `${id}.jpg`;
  const fotoUrl = p.data.foto ? `${URL_}/storage/v1/object/public/foto-catatan/${fotoPath}` : "";

  const { error } = await supabase.rpc("kirim_catatan", {
    p_id: id,
    p_nama: p.data.nama,
    p_asal: p.data.asal,
    p_isi: p.data.isi,
    p_foto_url: fotoUrl,
    p_ip_hash: ipHash,
  });
  if (error) {
    if (error.message.includes("rate_limit"))
      return NextResponse.json({ ok: false, error: "Terlalu sering mengirim. Coba lagi 10 menit lagi." }, { status: 429 });
    console.error("[catatan] gagal menyimpan ke Supabase:", error.message);
    return NextResponse.json({ ok: false, error: "Catatan belum tersimpan. Coba lagi sebentar." }, { status: 502 });
  }

  if (p.data.foto) {
    const buf = Buffer.from(p.data.foto.split(",")[1], "base64");
    const up = await supabase.storage.from("foto-catatan").upload(fotoPath, buf, { contentType: "image/jpeg" });
    if (up.error) console.error("[catatan] catatan tersimpan, tetapi foto gagal diunggah:", up.error.message);
  }
  return NextResponse.json({ ok: true });
}
