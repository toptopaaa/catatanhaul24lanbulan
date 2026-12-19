"use client";
import { useCallback, useEffect, useState } from "react";
import SubmitModal from "@/components/SubmitModal";
import ThemeToggle from "@/components/ThemeToggle";

type Note = { id: string; nama: string; asal: string; isi: string; foto_url: string };
type Status = "loading" | "ok" | "error";

export default function Home() {
  const [items, setItems] = useState<Note[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);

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
    const t = setInterval(() => document.visibilityState === "visible" && load(), 12_000);
    return () => clearInterval(t);
  }, [load]);

  const list = items.filter((n) => `${n.isi} ${n.nama} ${n.asal}`.toLowerCase().includes(q.trim().toLowerCase()));
  const meta = { color: "var(--meta)" };

  return (
    <>
      <header className="mx-auto max-w-6xl px-4 pt-4 sm:px-6 sm:pt-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="serif text-[clamp(1.75rem,7vw,2.75rem)] leading-tight" style={{ color: "var(--accent)" }}>Catatan Haul 24</h1>
            <p className="mt-1 text-base sm:text-lg">Catat sebelum lupa, bagikan biar berkah.</p>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed" style={meta}>Haul Akbar ke-24 KH. Muhammad Fathullah, Pondok Pesantren Al-Mubarok Lanbulan, Sampang, Madura</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            <button type="button" onClick={() => setOpen(true)} className="btn btn-primary hidden sm:inline-flex">Tulis catatan</button>
          </div>
        </div>
        <span className="rule mt-4" aria-hidden="true" />
      </header>

      <div className="sticky top-0 z-10 mt-4 border-y" style={{ borderColor: "var(--border)", background: "var(--bg)" }}>
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-x-3 gap-y-1 px-4 py-2 sm:flex sm:items-center sm:px-6">
          <label htmlFor="cari" className="sr-only shrink-0 text-sm font-medium sm:not-sr-only">Cari</label>
          <input id="cari" type="search" enterKeyHint="search" className="field min-w-0 flex-1" placeholder="Cari nama, asal, atau isi catatan" value={q} onChange={(e) => setQ(e.target.value)} />
          {status === "ok" && <span className="tnum shrink-0 text-right text-sm sm:text-left" style={meta}>{list.length} catatan</span>}
        </div>
      </div>

      <main className="mx-auto max-w-6xl px-4 pb-36 pt-5 sm:px-6 sm:pb-12">
        {status === "loading" && <p role="status" className="py-16 text-center text-base sm:py-20" style={meta}>Memuat catatan...</p>}

        {status === "error" && (
          <div role="alert" className="mx-auto max-w-sm py-14 text-center text-base sm:py-20">
            <p>Catatan belum bisa dimuat. Periksa koneksi internet, lalu coba lagi.</p>
            <button type="button" className="btn btn-ghost mt-5 w-full sm:w-auto" onClick={() => { setStatus("loading"); load(); }}>Muat ulang catatan</button>
          </div>
        )}

        {status === "ok" && items.length === 0 && (
          <div className="mx-auto max-w-sm py-14 text-center text-base sm:py-20">
            <p>Belum ada catatan yang tayang. Catatan baru muncul setelah diperiksa panitia.</p>
            <button type="button" className="btn btn-primary mt-5 w-full sm:w-auto" onClick={() => setOpen(true)}>Tulis catatan pertama</button>
          </div>
        )}

        {status === "ok" && items.length > 0 && list.length === 0 && (
          <div className="mx-auto max-w-sm py-14 text-center text-base sm:py-20">
            <p>Tidak ada catatan yang cocok dengan &quot;{q}&quot;.</p>
            <button type="button" className="btn btn-ghost mt-5 w-full sm:w-auto" onClick={() => setQ("")}>Hapus pencarian</button>
          </div>
        )}

        {list.length > 0 && (
          <div className="columns-1 gap-4 sm:columns-2 sm:gap-5 lg:columns-3">
            {list.map((n, i) => {
              const short = n.isi.length < 140;
              return (
                <article key={n.id} className="mb-4 break-inside-avoid overflow-hidden border sm:mb-5" style={{ borderColor: "var(--border)", background: "var(--card)", borderRadius: "var(--r-s)" }}>
                  {n.foto_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={n.foto_url} alt={`Foto catatan dari ${n.nama}`} width={1200} height={900} loading={i < 3 ? "eager" : "lazy"} className="aspect-[4/3] w-full object-cover" />
                  )}
                  <div className="p-4 sm:p-5">
                    <p dir="auto" className={`serif whitespace-pre-line ${short ? "text-[clamp(1.25rem,3.6vw,1.5rem)] leading-snug" : "text-[17px] leading-[1.75]"}`}>{n.isi}</p>
                    <span className="rule mt-4 sm:mt-5" aria-hidden="true" />
                    <p className="mt-3 text-[15px] leading-snug">
                      <span className="font-semibold">{n.nama}</span>
                      {n.asal && <span style={meta}>, {n.asal}</span>}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <div className="fab-bar pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center px-4 pt-8 sm:hidden" style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom))" }}>
        <button type="button" onClick={() => setOpen(true)} className="btn btn-primary btn-lg pointer-events-auto w-full max-w-sm shadow-lg">
          Tulis catatan
        </button>
      </div>

      {open && <SubmitModal onClose={() => setOpen(false)} onDone={load} />}
    </>
  );
}
