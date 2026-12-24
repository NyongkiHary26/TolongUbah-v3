# TolongUbah

**TolongUbah** adalah aplikasi web *all-in-one* berbasis *client-side* untuk mengonversi PDF, dokumen kantor (Word, Excel, CSV, PowerPoint, HTML) menjadi Markdown (`.md`), serta mentranskrip audio/video menjadi teks langsung di browser.

## Fitur Utama
- **Privasi Terjaga (100% Client-Side):** Berkas diproses langsung di perangkat pengguna tanpa diunggah ke server eksternal.
- **Konversi Dokumen & PDF:** Ubah PDF, DOCX, XLSX, CSV, PPTX, dan HTML ke format Markdown atau teks dengan cepat.
- **Transkrip Audio & Dikte Mikrofon:** Ubah rekaman audio/video ke teks menggunakan model AI Whisper di browser serta fitur rekam suara langsung.
- **Autentikasi & Keamanan:** Mendukung login Email dan Google OAuth (Supabase Auth), proteksi bot Cloudflare Turnstile CAPTCHA, serta *Row Level Security* (RLS) untuk Log Aktivitas Admin.
- **Tampilan Adaptif:** Mendukung mode terang/gelap (*Light/Dark Theme*), dwibahasa (Indonesia & Inggris), dan antarmuka responsif.

## Teknologi yang Digunakan
- HTML5, CSS3, Vanilla JavaScript (ES Modules)
- Transformers.js (Whisper ASR di browser)
- Supabase (Database, Auth, RLS)
- Cloudflare Turnstile (CAPTCHA)
