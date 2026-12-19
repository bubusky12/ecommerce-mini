import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { settingsAPI, paymentAPI, productsAPI } from "@/lib/api";
import { formatPrice } from "@/data/products";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface CheckoutData {
  productId: number;
  productName: string;
  productPrice: number;
  productImage?: string;
  productType?: 'physical' | 'digital';
  quantity: number;
  basePrice?: number;
  totalPrice: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerAddress: string;
  notes: string;
  orderId: string;
}

const CheckoutPayment = () => {
  const { orderId } = useParams<{ orderId: string }>();
  const navigate = useNavigate();
  
  const [checkoutData, setCheckoutData] = useState<CheckoutData | null>(null);
  const [whatsappNumber, setWhatsappNumber] = useState('6281234567890');
  const [isCheckingPayment, setIsCheckingPayment] = useState(false);
  const [isCancelled, setIsCancelled] = useState(false);
  const [tripayPayment, setTripayPayment] = useState<any>(null);
  const [paymentError, setPaymentError] = useState('');

  // Load checkout data from localStorage
  useEffect(() => {
    if (!orderId) {
      navigate('/');
      return;
    }

    // Find checkout data in localStorage
    let found = false;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith('checkout_')) {
        const data = localStorage.getItem(key);
        if (data) {
          const parsed = JSON.parse(data);
          if (parsed.orderId === orderId) {
            // Load product details
            loadCheckoutData(key, parsed);
            found = true;
            break;
          }
        }
      }
    }

    if (!found) {
      toast.error('Order tidak ditemukan');
      navigate('/');
    }
  }, [orderId, navigate]);

  const loadCheckoutData = async (storageKey: string, checkoutState: any) => {
    try {
      const productId = storageKey.replace('checkout_', '');
      const products = await productsAPI.getAll();
      const product = products.find((p: any) => p.id === parseInt(productId));

      if (!product) {
        toast.error('Produk tidak ditemukan');
        navigate('/');
        return;
      }

      console.log('📦 Loading checkout data from localStorage:', checkoutState);

      // Use the exact item subtotal as the payment amount.
      const basePrice = checkoutState.basePrice || (product.price * checkoutState.quantity);
      const totalPrice = basePrice;

      setCheckoutData({
        productId: product.id,
        productName: product.name,
        productPrice: product.price,
        productImage: product.image,
        productType: product.product_type || 'physical',
        quantity: checkoutState.quantity,
        basePrice,
        totalPrice,
        customerName: checkoutState.formData.name,
        customerEmail: checkoutState.formData.email,
        customerPhone: checkoutState.formData.phone,
        customerAddress: checkoutState.formData.address,
        notes: checkoutState.formData.notes,
        orderId: checkoutState.orderId,
      });
    } catch (error) {
      console.error('Failed to load checkout data:', error);
      toast.error('Gagal memuat data checkout');
      navigate('/');
    }
  };

  useEffect(() => {
    settingsAPI.get('whatsapp_number').then((response) => {
      setWhatsappNumber(response.value || '6281234567890');
    }).catch((error) => console.error('Failed to load WhatsApp setting:', error));
  }, []);

  useEffect(() => {
    if (!orderId || !checkoutData) return;
    let disposed = false;
    let interval: ReturnType<typeof setInterval> | undefined;
    setIsCheckingPayment(true);
    setPaymentError('');

    const finishPayment = (paymentData: any) => {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key?.startsWith('checkout_')) {
          const saved = localStorage.getItem(key);
          if (saved && JSON.parse(saved).orderId === orderId) {
            localStorage.removeItem(key);
            break;
          }
        }
      }
      toast.success('Pembayaran berhasil terdeteksi!');
      navigate('/payment-success', { state: {
        orderId,
        productType: checkoutData.productType,
        customerEmail: checkoutData.customerEmail,
        digitalDownloadToken: paymentData?.digital_download_token,
        digitalDownloadExpiresAt: paymentData?.digital_download_expires_at,
        productName: checkoutData.productName,
        quantity: checkoutData.quantity,
        totalPrice: checkoutData.totalPrice,
        customerName: checkoutData.customerName,
        customerPhone: checkoutData.customerPhone,
        customerAddress: checkoutData.customerAddress,
        notes: checkoutData.notes,
        whatsappNumber,
      } });
    };

    const checkStatus = async () => {
      try {
        const result = await paymentAPI.checkTripayStatus(orderId, checkoutData.customerEmail);
        if (disposed) return;
        setTripayPayment(result.data);
        setIsCheckingPayment(result.data?.order_status === 'pending');
        if (result.paid || result.data?.order_status === 'paid') {
          if (interval) clearInterval(interval);
          finishPayment(result.data);
        } else if (result.data?.order_status === 'cancelled') {
          if (interval) clearInterval(interval);
          setIsCancelled(true);
          setIsCheckingPayment(false);
        }
      } catch (error) {
        console.error('Tripay status check failed:', error);
      }
    };

    void checkStatus();
    interval = setInterval(checkStatus, 8000);

    return () => {
      disposed = true;
      if (interval) clearInterval(interval);
    };
  }, [orderId, checkoutData]);
  const handleBack = () => {
    if (checkoutData) {
      navigate(`/product/${checkoutData.productId}`);
    } else {
      navigate('/');
    }
  };

  const handleTripayRedirect = () => {
    if (tripayPayment?.checkout_url) window.location.assign(tripayPayment.checkout_url);
  };
  if (!checkoutData) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4" />
          <p>Memuat...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-background overflow-y-auto">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-background border-b border-border px-4 py-4">
        <div className="flex items-center gap-4">
          <button
            onClick={handleBack}
            className="p-1 hover:opacity-70 transition-opacity"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="font-semibold">Pembayaran</h1>
        </div>
      </header>

      <div className="px-4 py-6 pb-36 space-y-6">
        {/* Product */}
        <div className="flex gap-4">
          <div className="w-20 h-20 rounded-xl bg-secondary flex items-center justify-center shrink-0 overflow-hidden">
            {checkoutData.productImage ? (
              <img
                src={checkoutData.productImage}
                alt={checkoutData.productName}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-2xl opacity-40">📦</span>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-medium text-foreground line-clamp-2 mb-1">
              {checkoutData.productName}
            </h3>
            <p className="font-semibold">{formatPrice(checkoutData.productPrice)}</p>
            <p className="text-sm text-muted-foreground mt-1">
              Jumlah: {checkoutData.quantity}x
            </p>
          </div>
        </div>

        <hr className="border-border" />

        {/* Cancelled Message */}
        {isCancelled ? (
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-6 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center mx-auto">
              <span className="text-3xl">❌</span>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-red-900 dark:text-red-300 mb-2">
                Pesanan Dibatalkan
              </h3>
              <p className="text-sm text-red-700 dark:text-red-400">
                Pesanan ini telah dibatalkan oleh admin.
              </p>
              <p className="text-xs text-red-600 dark:text-red-500 mt-2">
                Anda akan diarahkan ke halaman utama...
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Payment Status */}
            {isCheckingPayment && (
              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl p-4 flex items-center gap-3">
                <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-blue-900 dark:text-blue-300">
                    Menunggu pembayaran...
                  </p>
                  <p className="text-xs text-blue-700 dark:text-blue-400 mt-1">
                    Sistem akan otomatis mendeteksi pembayaran Anda
                  </p>
                </div>
              </div>
            )}

            <div className="rounded-xl bg-secondary p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Metode pembayaran</span>
                <span className="font-medium">{tripayPayment?.payment_name || tripayPayment?.payment_method || 'Tripay'}</span>
              </div>
              {tripayPayment?.reference && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Referensi</span>
                  <span className="font-mono">{tripayPayment.reference}</span>
                </div>
              )}
              {tripayPayment?.expired_time && (
                <p className="text-xs text-muted-foreground">
                  Berlaku sampai {new Date(tripayPayment.expired_time * 1000).toLocaleString('id-ID')}
                </p>
              )}
              <p className="text-lg font-semibold">{formatPrice(checkoutData.totalPrice)}</p>
              {paymentError && <p className="text-sm text-destructive">{paymentError}</p>}
              {!tripayPayment && !paymentError && (
                <p className="text-sm text-muted-foreground">Menghubungkan ke pembayaran Tripay...</p>
              )}
            </div>
            {/* Order Info */}
            <div className="bg-secondary rounded-xl p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Order ID</span>
                <span className="font-mono text-xs">{orderId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Nama</span>
                <span>{checkoutData.customerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">HP</span>
                <span>{checkoutData.customerPhone}</span>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Bottom */}
      {!isCancelled && (
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-background border-t border-border">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm text-muted-foreground">Total</span>
            <span className="text-lg font-semibold">{formatPrice(checkoutData.totalPrice)}</span>
          </div>
          <Button onClick={handleTripayRedirect} size="lg" className="w-full" disabled={!tripayPayment?.checkout_url}>
            {tripayPayment?.checkout_url ? 'Kembali ke pembayaran Tripay' : 'Memeriksa status pembayaran...'}
          </Button>
        </div>
      )}
    </div>
  );
};

export default CheckoutPayment;
