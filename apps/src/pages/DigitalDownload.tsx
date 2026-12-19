import { Download, Home } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { API_BASE_URL } from '@/lib/api';

const DigitalDownload = () => {
  const { token } = useParams<{ token: string }>();
  const downloadUrl = token
    ? `${API_BASE_URL}/orders/digital-download/${encodeURIComponent(token)}`
    : undefined;

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <section className="w-full max-w-md space-y-5 rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-secondary">
          <Download className="h-8 w-8" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold">Download produk digital</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Tautan ini hanya berlaku untuk pesanan yang sudah dibayar dan kedaluwarsa setelah 30 hari.
          </p>
        </div>
        {downloadUrl ? (
          <a
            href={downloadUrl}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
          >
            <Download className="h-4 w-4" />
            Download file
          </a>
        ) : (
          <p className="text-sm text-destructive">Tautan download tidak valid.</p>
        )}
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <Home className="h-4 w-4" />
          Kembali ke katalog
        </Link>
      </section>
    </main>
  );
};

export default DigitalDownload;
