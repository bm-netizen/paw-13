"use client";
// TODO 3: textarea, tombol Ringkas (mati saat memuat), teks status dengan perkiraan waktu,
//         tombol Batalkan (AbortController), hasil berlabel "Dibuat AI" yang bisa diedit, pesan galat untuk 502
import { useState, useRef, useEffect } from "react";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";
const KATEGORI = ["akademik", "kegiatan", "beasiswa", "lainnya"];
const MIN = 50;
const MAX = 4800; // 4000 + 100 * A, A = 8 (digit terakhir NIM 124140208)

function pesanGalat(kode) {
  if (kode === 502) return "Jawaban AI tidak bisa dipakai (formatnya tidak sesuai atau layanan AI error). Coba ringkas lagi.";
  if (kode === 503) return "Model AI belum berjalan atau tidak bisa dihubungi.";
  if (kode === 422) return `Teks harus ${MIN} sampai ${MAX} karakter.`;
  return `Terjadi galat (kode ${kode}).`;
}

export default function Ringkas() {
  const [teks, setTeks] = useState("");
  const [memuat, setMemuat] = useState(false);
  const [detik, setDetik] = useState(0);
  const [hasil, setHasil] = useState(null);
  const [diedit, setDiedit] = useState(false);
  const [galat, setGalat] = useState("");
  const kontrol = useRef(null);

  // hitung detik selama menunggu
  useEffect(() => {
    if (!memuat) return;
    setDetik(0);
    const t = setInterval(() => setDetik((d) => d + 1), 1000);
    return () => clearInterval(t);
  }, [memuat]);

  // kalau halaman ditutup, request yang masih jalan ikut dibatalkan
  useEffect(() => () => kontrol.current?.abort(), []);

  async function ringkas() {
    const k = new AbortController();
    kontrol.current = k;
    setMemuat(true);
    setGalat("");
    setHasil(null);
    setDiedit(false);
    try {
      const res = await fetch(`${API}/ringkas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teks }),
        signal: k.signal,
      });
      if (!res.ok) {
        setGalat(pesanGalat(res.status));
        return;
      }
      setHasil(await res.json());
    } catch (e) {
      if (e.name === "AbortError") return; // dibatalkan user, bukan galat
      setGalat("Tidak bisa terhubung ke server. Cek apakah FastAPI sudah jalan.");
    } finally {
      if (kontrol.current === k) setMemuat(false);
    }
  }

  function batalkan() {
    kontrol.current?.abort();
    setMemuat(false); // tombol Ringkas aktif lagi, tanpa pesan galat
  }

  function ubahPoin(i, nilai) {
    setHasil({ ...hasil, poin: hasil.poin.map((p, j) => (j === i ? nilai : p)) });
    setDiedit(true);
  }

  function ubahKategori(nilai) {
    setHasil({ ...hasil, kategori: nilai });
    setDiedit(true);
  }

  return (
    <main style={{ maxWidth: 640, margin: "2rem auto", padding: "0 1rem", fontFamily: "sans-serif" }}>
      <h1>Ringkas pengumuman</h1>

      <label htmlFor="teks">Tempel teks pengumuman di sini</label>
      <textarea
        id="teks"
        rows={8}
        maxLength={MAX}
        value={teks}
        onChange={(e) => setTeks(e.target.value)}
        disabled={memuat}
        style={{ display: "block", width: "100%", margin: "0.5rem 0" }}
      />
      <small>
        {teks.length}/{MAX} karakter (minimal {MIN})
      </small>

      <div style={{ margin: "1rem 0" }}>
        <button onClick={ringkas} disabled={memuat || teks.trim().length < MIN}>
          {memuat ? "Meringkas..." : "Ringkas"}
        </button>
        {memuat && (
          <button onClick={batalkan} style={{ marginLeft: 8 }}>
            Batalkan
          </button>
        )}
      </div>

      {memuat && (
        <p role="status">
          Sedang meringkas, sudah {detik} detik. Biasanya sekitar 3 sampai 15 detik.
        </p>
      )}

      {galat && (
        <p role="alert" style={{ color: "#b00020" }}>
          {galat}
        </p>
      )}

      {hasil && (
        <section style={{ border: "1px solid #ccc", padding: "1rem", borderRadius: 6 }}>
          <p>
            <strong>Dibuat AI</strong>
            {diedit ? " (sudah kamu edit)" : ""}
            <br />
            <small>AI bisa salah, cek lagi sebelum dipakai. Poin di bawah boleh kamu edit.</small>
          </p>
          {hasil.poin.map((p, i) => (
            <textarea
              key={i}
              rows={2}
              value={p}
              onChange={(e) => ubahPoin(i, e.target.value)}
              aria-label={`Poin ${i + 1}`}
              style={{ display: "block", width: "100%", marginBottom: 8 }}
            />
          ))}
          <label>
            Kategori:{" "}
            <select value={hasil.kategori} onChange={(e) => ubahKategori(e.target.value)}>
              {KATEGORI.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </label>
        </section>
      )}
    </main>
  );
}
