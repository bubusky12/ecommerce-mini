import { useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Download, Home, MessageCircle } from "lucide-react";
import { formatPrice } from "@/data/products";
import { API_BASE_URL } from "@/lib/api";

const PaymentSuccess = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const orderData = location.state;

  useEffect(() => {
    // Redirect if no order data
    if (!orderData) {
      navigate("/");
    }
  }, [orderData, navigate]);

  if (!orderData) {
    return null;
  }

  const handleWhatsAppContact = () => {
    const message = orderData.productType === 'digital'
      ? `Halo, saya sudah membayar produk digital ${orderData.productName}. Order ID: ${orderData.orderId}.`
      : `Halo, saya sudah melakukan pembayaran untuk:

*${orderData.productName}*
Jumlah: ${orderData.quantity}
Total: ${formatPrice(orderData.totalPrice)}

Nama: ${orderData.customerName}
HP: ${orderData.customerPhone}
Alamat: ${orderData.customerAddress}
${orderData.notes ? `Catatan: ${orderData.notes}` : ""}

Mohon diproses. Terima kasih!`;

    const encodedMessage = encodeURIComponent(message);
    const whatsappUrl = `https://wa.me/${orderData.whatsappNumber}?text=${encodedMessage}`;
    
    window.open(whatsappUrl, "_blank");
  };

  const downloadUrl = orderData.digitalDownloadToken
    ? `${API_BASE_URL}/orders/digital-download/${encodeURIComponent(orderData.digitalDownloadToken)}`
    : null;

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="max-w-md w-full space-y-6 text-center animate-in fade-in duration-500">
        {/* Success Icon */}
        <div className="flex justify-center">
          <div className="w-20 h-20 rounded-full bg-green-100 dark:bg-green-900/20 flex items-center justify-center">
            <CheckCircle2 className="w-12 h-12 text-green-600 dark:text-green-500" />
          </div>
        </div>

        {/* Title */}
        <div>
          <h1 className="text-2xl font-bold mb-2">Pembayaran Berhasil!</h1>
          <p className="text-muted-foreground">
            Terima kasih atas pembelian Anda
          </p>
        </div>

        {/* Order Details */}
        <div className="bg-secondary rounded-xl p-6 space-y-4 text-left">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Produk</span>
            <span className="font-medium">{orderData.productName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Jumlah</span>
            <span className="font-medium">{orderData.quantity}x</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Total</span>
            <span className="font-semibold text-lg">
              {formatPrice(orderData.totalPrice)}
            </span>
          </div>
        </div>

        {/* Customer Info */}
        <div className="bg-secondary rounded-xl p-6 space-y-3 text-left text-sm">
          <div>
            <p className="text-muted-foreground mb-1">Nama</p>
            <p className="font-medium">{orderData.customerName}</p>
          </div>
          {orderData.productType === 'digital' ? (
            <div>
              <p className="text-muted-foreground mb-1">Email pengiriman</p>
              <p className="font-medium">{orderData.customerEmail}</p>
            </div>
          ) : <div>
            <p className="text-muted-foreground mb-1">No. HP</p>
            <p className="font-medium">{orderData.customerPhone}</p>
          </div>}
          {orderData.productType !== 'digital' && <div>
            <p className="text-muted-foreground mb-1">Alamat</p>
            <p className="font-medium">{orderData.customerAddress}</p>
          </div>}
          {orderData.notes && (
            <div>
              <p className="text-muted-foreground mb-1">Catatan</p>
              <p className="font-medium">{orderData.notes}</p>
            </div>
          )}
        </div>

        {orderData.productType === 'digital' && (
          <div className="rounded-xl border border-green-200 bg-green-50 p-5 text-left dark:border-green-800 dark:bg-green-900/20">
            <h2 className="font-semibold text-green-900 dark:text-green-300">Produk digital siap diunduh</h2>
            <p className="mt-1 text-sm text-green-800 dark:text-green-400">Tautan download juga disertakan pada email invoice.</p>
            {orderData.digitalDownloadToken ? (
              <a
                href={downloadUrl || undefined}
                className="mt-4 inline-flex h-11 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
              >
                <Download className="h-4 w-4" />
                Download produk
              </a>
            ) : (
              <p className="mt-3 text-sm text-green-800 dark:text-green-400">Tautan download sedang disiapkan. Jika belum muncul, periksa email Anda beberapa saat lagi.</p>
            )}
            {orderData.digitalDownloadExpiresAt && (
              <p className="mt-2 text-xs text-green-800 dark:text-green-400">Tautan berlaku sampai {new Date(orderData.digitalDownloadExpiresAt).toLocaleString('id-ID')}.</p>
            )}
          </div>
        )}

        {/* Info */}
        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl p-4">
          <p className="text-sm text-blue-900 dark:text-blue-300">
            {orderData.productType === 'digital'
              ? 'Simpan email ini dan Order ID Anda sebagai bukti pembelian.'
              : 'Pesanan Anda akan segera diproses. Kami akan menghubungi Anda melalui WhatsApp untuk konfirmasi pengiriman.'}
          </p>
          <p className="text-xs text-blue-700 dark:text-blue-400 mt-2">
            💡 Simpan Order ID Anda untuk melacak pesanan
          </p>
        </div>

        {/* Actions */}
        <div className="space-y-3">
          {orderData.productType === 'digital' && !downloadUrl && <p className="text-sm text-muted-foreground">Silakan gunakan tautan download pada email invoice.</p>}
          <Button 
            onClick={handleWhatsAppContact}
            size="lg" 
            variant="success" 
            className="w-full"
          >
            <MessageCircle className="w-4 h-4" />
            {orderData.productType === 'digital' ? 'Hubungi Penjual' : 'Hubungi Penjual'}
          </Button>
          <Button 
            onClick={() => navigate("/")}
            size="lg" 
            variant="outline" 
            className="w-full"
          >
            <Home className="w-4 h-4" />
            Kembali ke Beranda
          </Button>
        </div>
      </div>
    </div>
  );
};

export default PaymentSuccess;
