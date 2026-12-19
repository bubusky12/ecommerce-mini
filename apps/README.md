# Toko WA - E-commerce dengan Auto-Check Pembayaran

Aplikasi e-commerce modern dengan fitur auto-verifikasi pembayaran QRIS.

## ✨ Fitur Utama

- 🛍️ Katalog produk dengan pencarian
- 🛒 Checkout dengan form lengkap
- 💳 Pembayaran via QRIS
- ✅ **Auto-check pembayaran** (deteksi otomatis dalam 5 detik)
- 📱 Konfirmasi via WhatsApp
- 🎨 UI modern dan responsive
- 👨‍💼 Admin dashboard untuk kelola produk

## 🚀 Teknologi

### Frontend
- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS
- React Router
- Axios

### Backend
- Node.js
- Express
- MySQL
- JWT Authentication
- Axios (untuk API eksternal)

## 📦 Instalasi

### 1. Clone Repository
```sh
git clone <YOUR_GIT_URL>
cd <YOUR_PROJECT_NAME>
```

### 2. Setup Backend
```sh
cd backend
npm install

# Jalankan server; backend membuat tabel saat startup
npm run dev
```

Backend akan berjalan di `http://localhost:3002`

### 3. Setup Frontend
```sh
# Kembali ke root folder
cd ..
npm install

# Jalankan development server
npm run dev
```

Frontend akan berjalan di `http://localhost:5173`

## ⚙️ Konfigurasi

### Backend Environment (.env)
```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=tokowa
JWT_SECRET=ganti-dengan-rahasia-acak-anda
PORT=3002

# Payment Notification API
NOTIFICATION_API_URL=https://notification.agakcw.my.id/notifications
NOTIFICATION_API_KEY=isi-kunci-api-anda

# Development Mode (set to 'true' if external API is down)
USE_MOCK_PAYMENT=false
```

### Database
Pastikan MySQL sudah berjalan dan buat database:
```sql
CREATE DATABASE tokowa;
```

## 💰 Fitur Auto-Check Pembayaran

Sistem akan otomatis mendeteksi pembayaran yang masuk dengan cara:

1. Customer melakukan checkout dan masuk ke halaman pembayaran
2. Sistem mulai polling ke API notifikasi setiap 5 detik
3. Jika pembayaran dengan amount yang sesuai terdeteksi, otomatis redirect ke halaman sukses
4. Customer juga bisa konfirmasi manual via WhatsApp

### API Notifikasi
- **Endpoint**: `https://notification.agakcw.my.id/notifications`
- **Method**: GET
- **Header**: `X-API-Key` dengan kunci API Anda
- **Response**: Array notifikasi pembayaran

Lihat dokumentasi lengkap di [PAYMENT_AUTO_CHECK.md](PAYMENT_AUTO_CHECK.md)

## 🧪 Testing

Lihat panduan testing lengkap di [TESTING_PAYMENT.md](TESTING_PAYMENT.md)

### Quick Test
```bash
# Test endpoint payment check
curl -X POST http://localhost:3002/api/payment/check-payment \
  -H "Content-Type: application/json" \
  -d "{\"amount\": 100000}"
```

## 📁 Struktur Project

```
.
├── backend/
│   ├── config/
│   │   └── database.js
│   ├── middleware/
│   ├── routes/
│   │   ├── auth.js
│   │   ├── products.js
│   │   ├── settings.js
│   │   ├── upload.js
│   │   └── payment.js          # ✨ Route payment check
│   ├── server.js
│   └── .env
├── src/
│   ├── components/
│   │   └── OrderForm.tsx        # ✨ Updated dengan auto-check
│   ├── pages/
│   │   ├── Index.tsx
│   │   ├── PaymentSuccess.tsx   # ✨ Halaman sukses pembayaran
│   │   └── admin/
│   ├── lib/
│   │   └── api.ts               # ✨ Added paymentAPI
│   └── App.tsx                  # ✨ Added route /payment-success
├── PAYMENT_AUTO_CHECK.md        # ✨ Dokumentasi fitur
└── TESTING_PAYMENT.md           # ✨ Panduan testing
```

## 🎯 Cara Pakai

### Untuk Customer
1. Buka aplikasi
2. Pilih produk yang ingin dibeli
3. Isi form checkout (nama, HP, alamat)
4. Scan QRIS dan bayar sesuai total
5. Tunggu beberapa detik, sistem akan otomatis mendeteksi pembayaran
6. Setelah berhasil, akan muncul halaman konfirmasi
7. Hubungi penjual via WhatsApp untuk konfirmasi pengiriman

### Untuk Admin
1. Login di `/admin/login`
2. Kelola produk (tambah, edit, hapus)
3. Upload gambar produk
4. Atur nomor WhatsApp

## 🔧 Troubleshooting

### Backend tidak bisa connect ke database
- Pastikan MySQL sudah berjalan
- Cek kredensial di `.env`
- Pastikan database sudah dibuat; backend membuat tabel saat startup

### Error 502: External API Down ⚠️
**Quick Fix**: Enable mock mode
```env
# Edit backend/.env
USE_MOCK_PAYMENT=true
```
Restart backend. Lihat [TROUBLESHOOTING_502.md](TROUBLESHOOTING_502.md) untuk detail.

### Auto-check tidak berjalan
- Cek console browser untuk error
- Pastikan backend berjalan di port 3002
- Test endpoint manual dengan curl

### CORS Error
- Pastikan backend sudah menggunakan `cors()` middleware
- Restart backend server

## 📝 API Endpoints

### Public
- `GET /api/products` - Get all products
- `GET /api/settings/:key` - Get setting value
- `POST /api/payment/check-payment` - Check payment status

### Admin (requires JWT)
- `POST /api/auth/login` - Admin login
- `POST /api/products` - Create product
- `PUT /api/products/:id` - Update product
- `DELETE /api/products/:id` - Delete product
- `POST /api/upload/image` - Upload image

## 🤝 Contributing

Feel free to submit issues and enhancement requests!

## 📄 License

MIT License

---

**URL**: https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## How can I deploy this project?

Simply open [Lovable](https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID) and click on Share -> Publish.

## Can I connect a custom domain to my Lovable project?

Yes, you can!

To connect a domain, navigate to Project > Settings > Domains and click Connect Domain.

Read more here: [Setting up a custom domain](https://docs.lovable.dev/features/custom-domain#custom-domain)
