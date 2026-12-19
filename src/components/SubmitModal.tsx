"use client";
import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from "react";
import type { Note } from "@/lib/types";

// Kompres di browser: sisi terpanjang 1200px, target sekitar 250 KB.
async function compress(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * s);
  c.height = Math.round(bmp.height * s);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  let q = 0.8;
  let out = c.toDataURL("image/jpeg", q);
  while (out.length > 340_000 && q > 0.4) {
    q -= 0.1;
    out = c.toDataURL("image/jpeg", q);
  }
  return out;
}

const reveal = (e: FocusEvent<HTMLElement>) => e.currentTarget.scrollIntoView({ block: "center" });
const meta = { color: "var(--meta)" };

export default function SubmitModal({ onClose, onDone }: { onClose: () => void; onDone: (item?: Note) => void }) {
  const [f, setF] = useState({ nama: "", asal: "", isi: "", website: "" });
  const [foto, setFoto] = useState("");
  const [fname, setFname] = useState("");
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [sent, setSent] = useState(false);
  const dlg = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    first.current?.focus();
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; prev?.focus(); };
  }, []);

  function onKey(e: KeyboardEvent) {
    if (e.key === "Escape") return onClose();
    if (e.key !== "Tab" || !dlg.current) return;
    const els = dlg.current.querySelectorAll<HTMLElement>("button:not(:disabled), input:not([tabindex='-1']):not([hidden]), textarea");
    const a = els[0];
    const z = els[els.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  }

  async function pick(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setErr("File harus berupa gambar (JPG atau PNG).");
    setErr("");
    setFoto(await compress(file));
    setFname(file.name);
  }

  async function submit() {
    if (f.nama.trim().length < 2) return setErr("Isi nama minimal 2 huruf.");
    if (f.isi.trim().length < 5) return setErr("Catatan minimal 5 huruf.");
    setBusy(true);
    setErr("");
    const r = await fetch("/api/catatan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...f, foto: foto || undefined }),
    })
      .then((x) => x.json())
      .catch(() => ({ ok: false, error: "Koneksi bermasalah. Periksa internet, lalu kirim lagi." }));
    setBusy(false);
    if (r.ok) { setSent(true); onDone(r.item); }
    else setErr(r.error || "Catatan belum terkirim. Coba lagi.");
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3">
      <div
        ref={dlg}
        role="dialog"
        aria-modal="true"
        aria-labelledby="judul-modal"
        onKeyDown={onKey}
        className="relative max-h-[92dvh] w-full max-w-xl overflow-y-auto p-5 shadow-2xl sm:p-8"
        style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: "var(--r-l)" }}
      >
        {sent ? (
          <div role="status" className="py-8 text-center">
            <h2 id="judul-modal" className="serif text-2xl">Catatan terkirim</h2>
            <p className="mx-auto mt-2 max-w-sm text-sm" style={meta}>Catatanmu sudah tampil di dinding, paling atas.</p>
            <button type="button" autoFocus onClick={onClose} className="btn btn-primary mt-6">Tutup</button>
          </div>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate>
            <button type="button" onClick={onClose} aria-label="Tutup" className="btn btn-ghost btn-icon absolute right-4 top-4">
              <span aria-hidden="true">×</span>
            </button>
            <h2 id="judul-modal" className="serif pr-14 text-2xl sm:text-3xl">Tulis catatan haul</h2>
            <p className="mt-1 text-sm" style={meta}>Tanpa login. Foto boleh dilewati.</p>

            <div className="mt-5 grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="nama" className="mb-1 block text-sm font-medium">Nama</label>
                  <input id="nama" ref={first} className="field" maxLength={60} autoComplete="name" value={f.nama} onFocus={reveal} onChange={(e) => setF({ ...f, nama: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="asal" className="mb-1 block text-sm font-medium">Asal (opsional)</label>
                  <input id="asal" className="field" maxLength={60} placeholder="Kota atau pondok" value={f.asal} onFocus={reveal} onChange={(e) => setF({ ...f, asal: e.target.value })} />
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                  <label htmlFor="isi" className="font-medium">Dawuh atau maqolah yang kamu catat</label>
                  <span className="tnum shrink-0" style={meta}>{f.isi.length}/1000</span>
                </div>
                <textarea id="isi" dir="auto" rows={4} maxLength={1000} className="field" value={f.isi} onFocus={reveal} onChange={(e) => setF({ ...f, isi: e.target.value })} />
              </div>

              <input className="sr-only" tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} />

              <div>
                <span className="mb-1 block text-sm font-medium">Foto catatan (opsional)</span>
                <div
                  onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
                  onDragLeave={() => setDrag(false)}
                  onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files[0]); }}
                  style={{ border: "2px solid var(--accent)", borderRadius: "var(--r-m)", background: drag ? "var(--hover)" : "transparent" }}
                >
                  <button type="button" onClick={() => picker.current?.click()} className="w-full px-4 py-7 text-center" style={{ color: "var(--text)" }}>
                    {foto ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={foto} alt="Pratinjau foto catatan" width={240} height={180} className="mx-auto max-h-36 w-auto" style={{ borderRadius: "var(--r-s)" }} />
                        <span className="mt-2 block truncate text-sm" style={meta}>{fname}. Klik untuk mengganti.</span>
                      </>
                    ) : (
                      <>
                        <svg className="mx-auto" width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="var(--accent)" strokeWidth="1.5" aria-hidden="true">
                          <path d="M10 4h15l7 7v25H10z" /><path d="M25 4v7h7" /><path d="M15 20h12M15 26h12M15 32h7" />
                        </svg>
                        <span className="mt-2 block text-lg font-medium">Seret foto ke sini</span>
                        <span className="block text-sm">atau <span className="underline">pilih dari galeri</span></span>
                        <span className="mt-2 block text-sm" style={meta}>JPG atau PNG. Diperkecil otomatis sampai sekitar 250 KB.</span>
                      </>
                    )}
                  </button>
                  <input ref={picker} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
                </div>
                {foto && (
                  <button type="button" className="btn btn-ghost mt-2" onClick={() => { setFoto(""); setFname(""); }}>Hapus foto</button>
                )}
              </div>
            </div>

            {err && <p role="alert" className="mt-4 text-sm font-medium" style={{ color: "var(--danger)" }}>{err}</p>}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
              <p className="max-w-[16rem] text-sm" style={meta}>Catatan langsung tampil di dinding.</p>
              <div className="flex gap-3">
                <button type="button" onClick={onClose} className="btn btn-ghost">Batal</button>
                <button type="submit" disabled={busy} className="btn btn-primary">{busy ? "Mengirim..." : "Kirim catatan"}</button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
