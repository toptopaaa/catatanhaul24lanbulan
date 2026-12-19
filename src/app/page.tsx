"use client";
import { useCallback, useEffect, useState } from "react";
import SubmitModal from "@/components/SubmitModal";
import ThemeToggle from "@/components/ThemeToggle";
import type { Note } from "@/lib/types";

type Status = "loading" | "ok" | "error";

function ago(iso: string) {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "baru saja";
  const rtf = new Intl.RelativeTimeFormat("id", { numeric: "auto" });
  if (s < 3600) return rtf.format(-Math.floor(s / 60), "minute");
  if (s < 86400) return rtf.format(-Math.floor(s / 3600), "hour");
  return rtf.format(-Math.floor(s / 86400), "day");
}

export default function Home() {
  const [items, setItems] = useState<Note[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [mine, setMine] = useState<Note[]>([]); // kiriman sendiri, tampil seketika sebelum daftar server menyusul

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/catatan").then((x) => x.json());
      if (!r.ok) throw new Error("gagal");
      setItems(r.items);
      setStatus("ok");
    } catch {
      setStatus((s) => (s === "ok" ? s : "error"));
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(() => document.visibilityState === "visible" && load(), 5_000);
    return () => clearInterval(t);
  }, [load]);

  const all = [...mine.filter((m) => !items.some((i) => i.id === m.id)), ...items];
  const list = all.filter((n) => `${n.isi} ${n.nama} ${n.asal}`.toLowerCase().includes(q.trim().toLowerCase()));
  const meta = { color: "var(--meta)" };

  return (
    <>
      <header className="mx-auto max-w-6xl px-4 pt-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="serif text-[clamp(1.75rem,6vw,2.75rem)] leading-tight" style={{ color: "var(--accent)" }}>Catatan Haul 24</h1>
            <p className="mt-1 text-[15px]">Catat sebelum lupa, bagikan biar berkah.</p>
            <p className="mt-1 text-sm" style={meta}>Haul Akbar ke-24 KH. Muhammad Fathullah, Pondok Pesantren Al-Mubarok Lanbulan, Sampang, Madura</p>
          </div>
          <div className="flex shrink-0 gap-2">
            <ThemeToggle />
            <button type="button" onClick={() => setOpen(true)} className="btn btn-primary hidden sm:inline-flex">Tulis catatan</button>
          </div>
        </div>
        <span className="rule mt-4" aria-hidden="true" />
      </header>

      <div className="sticky top-0 z-10 mt-4 border-y" style={{ borderColor: "var(--border)", background: "var(--bg)" }}>
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2">
          <label htmlFor="cari" className="shrink-0 text-sm font-medium">Cari</label>
          <input id="cari" type="search" className="field" placeholder="Nama, asal, atau isi catatan" value={q} onChange={(e) => setQ(e.target.value)} />
          {status === "ok" && <span className="tnum shrink-0 text-sm" style={meta}>{list.length} catatan</span>}
        </div>
      </div>

      <main className="mx-auto max-w-6xl px-4 pb-28 pt-5">
        {status === "loading" && <p role="status" className="py-20 text-center" style={meta}>Memuat catatan...</p>}

        {status === "error" && (
          <div role="alert" className="py-20 text-center">
            <p>Catatan belum bisa dimuat. Periksa koneksi internet, lalu coba lagi.</p>
            <button type="button" className="btn btn-ghost mt-4" onClick={() => { setStatus("loading"); load(); }}>Muat ulang catatan</button>
          </div>
        )}

        {status === "ok" && all.length === 0 && (
          <div className="py-20 text-center">
            <p>Belum ada catatan. Tulis yang pertama, langsung tampil di sini.</p>
            <button type="button" className="btn btn-primary mt-4" onClick={() => setOpen(true)}>Tulis catatan pertama</button>
          </div>
        )}

        {status === "ok" && all.length > 0 && list.length === 0 && (
          <div className="py-20 text-center">
            <p>Tidak ada catatan yang cocok dengan &quot;{q}&quot;.</p>
            <button type="button" className="btn btn-ghost mt-4" onClick={() => setQ("")}>Hapus pencarian</button>
          </div>
        )}

        {list.length > 0 && (
          <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((n, i) => {
              const short = n.isi.length < 140;
              return (
                <article key={n.id} className="overflow-hidden border" style={{ borderColor: "var(--border)", background: "var(--card)", borderRadius: "var(--r-s)" }}>
                  {n.foto_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={n.foto_url} alt={`Foto catatan dari ${n.nama}`} width={1200} height={900} loading={i < 3 ? "eager" : "lazy"} className="aspect-[4/3] w-full object-cover" />
                  )}
                  <div className="p-5">
                    <p dir="auto" className={`serif whitespace-pre-line ${short ? "text-[clamp(1.25rem,3.6vw,1.5rem)] leading-snug" : "text-[17px] leading-[1.7]"}`}>{n.isi}</p>
                    <span className="rule mt-5" aria-hidden="true" />
                    <p className="mt-3 text-sm">
                      <span className="font-semibold">{n.nama}</span>
                      {n.asal && <span style={meta}>, {n.asal}</span>}
                    </p>
                    <p className="tnum mt-1 text-xs" style={meta}>{ago(n.created_at)}</p>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <button type="button" onClick={() => setOpen(true)} className="btn btn-primary fixed right-4 shadow-md sm:hidden" style={{ bottom: "calc(1rem + env(safe-area-inset-bottom))" }}>
        Tulis catatan
      </button>

      {open && <SubmitModal onClose={() => setOpen(false)} onDone={(n) => { if (n) setMine((m) => [n, ...m]); load(); }} />}
    </>
  );
}
