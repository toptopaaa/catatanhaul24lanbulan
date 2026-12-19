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
const noStore = { headers: { "Cache-Control": "no-store" } };
const belumSiap = () =>
  console.error("[catatan] SUPABASE_URL atau SUPABASE_PUBLISHABLE_KEY kosong. Isi di Vercel > Settings > Environment Variables, lalu Redeploy.");

let cache: { t: number; items: unknown[] } | null = null;

// Terbaru di atas. Cache server hanya 3 detik supaya catatan baru cepat muncul.
export async function GET() {
  if (cache && Date.now() - cache.t < 3_000) return NextResponse.json({ ok: true, items: cache.items }, noStore);
  if (!URL_ || !KEY) {
    belumSiap();
    return NextResponse.json({ ok: false, items: [] }, { status: 500 });
  }
  const { data, error } = await db()
    .from("catatan")
    .select("id,nama,asal,isi,foto_url,created_at")
    .eq("status", "live")
    .order("created_at", { ascending: false })
    .limit(300);
  if (error) {
    console.error("[catatan] gagal membaca dari Supabase:", error.message);
    return NextResponse.json({ ok: false, items: [] }, { status: 502 });
  }
  cache = { t: Date.now(), items: data };
  return NextResponse.json({ ok: true, items: data }, noStore);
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
  const batas = NextResponse.json({ ok: false, error: "Terlalu banyak kiriman dari jaringan ini. Coba lagi beberapa menit lagi." }, { status: 429 });
  const supabase = db();

  // 1. Cek batas kirim dulu, supaya foto tidak diunggah untuk kiriman yang akan ditolak.
  const cek = await supabase.rpc("boleh_kirim", { p_ip_hash: ipHash });
  if (cek.error) {
    console.error("[catatan] cek batas gagal:", cek.error.message);
    return NextResponse.json({ ok: false, error: "Catatan belum tersimpan. Coba lagi sebentar." }, { status: 502 });
  }
  if (cek.data === false) return batas;

  // 2. Unggah foto (jika ada). Gagal di sini berarti belum ada yang tersimpan.
  const id = randomUUID();
  let fotoUrl = "";
  if (p.data.foto) {
    const path = `${id}.jpg`;
    const buf = Buffer.from(p.data.foto.split(",")[1], "base64");
    const up = await supabase.storage.from("foto-catatan").upload(path, buf, { contentType: "image/jpeg" });
    if (up.error) {
      console.error("[catatan] foto gagal diunggah:", up.error.message);
      return NextResponse.json({ ok: false, error: "Foto belum terunggah. Coba lagi, atau kirim tanpa foto." }, { status: 502 });
    }
    fotoUrl = `${URL_}/storage/v1/object/public/foto-catatan/${path}`;
  }

  // 3. Simpan. Status bawaan database adalah live, jadi langsung tampil.
  const { error } = await supabase.rpc("kirim_catatan", {
    p_id: id, p_nama: p.data.nama, p_asal: p.data.asal, p_isi: p.data.isi, p_foto_url: fotoUrl, p_ip_hash: ipHash,
  });
  if (error) {
    if (error.message.includes("rate_limit")) return batas;
    console.error("[catatan] gagal menyimpan ke Supabase:", error.message);
    return NextResponse.json({ ok: false, error: "Catatan belum tersimpan. Coba lagi sebentar." }, { status: 502 });
  }

  cache = null;
  const item = { id, nama: p.data.nama, asal: p.data.asal, isi: p.data.isi, foto_url: fotoUrl, created_at: new Date().toISOString() };
  return NextResponse.json({ ok: true, item }, noStore);
}
