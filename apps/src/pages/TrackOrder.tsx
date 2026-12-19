import { useState } from 'react';
import { ordersAPI } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatPrice } from '@/data/products';
import { Package, Phone, Search, CheckCircle2, Clock, Truck, Home, XCircle } from 'lucide-react';
import { toast } from 'sonner';

interface Order {
  order_id: string;
  product_name: string;
  quantity: number;
  total_price: number;
  customer_name: string;
  customer_phone: string;
  customer_address: string;
  notes: string | null;
  payment_status: string;
  order_status: string;
  tracking_number: string | null;
  created_at: string;
  paid_at: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
}

const TrackOrder = () => {
  const [orderId, setOrderId] = useState('');
  const [phone, setPhone] = useState('');
  const [order, setOrder] = useState<Order | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setOrder(null);
    setIsLoading(true);

    try {
      const response = await ordersAPI.track(orderId.trim(), phone.trim());
      setOrder(response.data);
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || 'Gagal melacak pesanan';
      setError(errorMsg);
      toast.error(errorMsg);
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pending':
        return <Clock className="w-5 h-5 text-orange-500" />;
      case 'processing':
        return <Package className="w-5 h-5 text-blue-500" />;
      case 'shipped':
        return <Truck className="w-5 h-5 text-purple-500" />;
      case 'delivered':
        return <CheckCircle2 className="w-5 h-5 text-green-500" />;
      case 'cancelled':
        return <XCircle className="w-5 h-5 text-red-500" />;
      default:
        return <Clock className="w-5 h-5 text-gray-500" />;
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'pending':
        return 'Menunggu Pembayaran';
      case 'processing':
        return 'Sedang Diproses';
      case 'shipped':
        return 'Dalam Pengiriman';
      case 'delivered':
        return 'Telah Diterima';
      case 'cancelled':
        return 'Dibatalkan';
      default:
        return status;
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStatusSteps = () => {
    const steps = [
      { key: 'pending', label: 'Pesanan Dibuat', icon: Package },
      { key: 'processing', label: 'Diproses', icon: Clock },
      { key: 'shipped', label: 'Dikirim', icon: Truck },
      { key: 'delivered', label: 'Diterima', icon: Home }
    ];

    if (!order) return steps;

    const statusOrder = ['pending', 'processing', 'shipped', 'delivered'];
    const currentIndex = statusOrder.indexOf(order.order_status);

    return steps.map((step, index) => ({
      ...step,
      completed: index <= currentIndex,
      active: index === currentIndex
    }));
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-background/80 backdrop-blur-lg sticky top-0 z-40">
        <div className="container py-4">
          <div className="flex items-center gap-3">
            <Package className="w-6 h-6" />
            <h1 className="text-xl font-bold">Lacak Pesanan</h1>
          </div>
        </div>
      </header>

      <div className="container py-6 max-w-2xl">
        {/* Search Form */}
        <Card>
          <CardHeader>
            <CardTitle>Cek Status Pesanan</CardTitle>
            <CardDescription>
              Masukkan Order ID dan nomor HP untuk melacak pesanan Anda
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleTrack} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="orderId">Order ID</Label>
                <div className="relative">
                  <Package className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    id="orderId"
                    value={orderId}
                    onChange={(e) => setOrderId(e.target.value)}
                    placeholder="ORDER-1234567890-abc123"
                    className="pl-10"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone">Nomor HP</Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    id="phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="08xxxxxxxxxx"
                    className="pl-10"
                    required
                  />
                </div>
              </div>

              {error && (
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3 text-sm text-red-900 dark:text-red-300">
                  {error}
                </div>
              )}

              <Button type="submit" className="w-full" disabled={isLoading}>
                <Search className="w-4 h-4 mr-2" />
                {isLoading ? 'Mencari...' : 'Lacak Pesanan'}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Order Details */}
        {order && (
          <div className="mt-6 space-y-6">
            {/* Status Timeline */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Status Pesanan</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {getStatusSteps().map((step, index) => {
                    const Icon = step.icon;
                    return (
                      <div key={step.key} className="flex items-start gap-4">
                        <div className="relative">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                            step.completed ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground'
                          }`}>
                            <Icon className="w-5 h-5" />
                          </div>
                          {index < getStatusSteps().length - 1 && (
                            <div className={`absolute left-5 top-10 w-0.5 h-8 ${
                              step.completed ? 'bg-primary' : 'bg-border'
                            }`} />
                          )}
                        </div>
                        <div className="flex-1 pt-2">
                          <p className={`font-medium ${step.completed ? 'text-foreground' : 'text-muted-foreground'}`}>
                            {step.label}
                          </p>
                          {step.active && (
                            <p className="text-sm text-primary mt-1">Status saat ini</p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {order.tracking_number && (
                  <div className="mt-6 p-4 bg-secondary rounded-lg">
                    <p className="text-sm text-muted-foreground mb-1">Nomor Resi</p>
                    <p className="font-mono font-semibold">{order.tracking_number}</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Order Info */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Detail Pesanan</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-sm text-muted-foreground">Order ID</p>
                  <p className="font-mono text-sm">{order.order_id}</p>
                </div>

                <div className="bg-secondary rounded-lg p-4">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <p className="font-medium">{order.product_name}</p>
                      <p className="text-sm text-muted-foreground">
                        {order.quantity}x
                      </p>
                    </div>
                    <p className="font-semibold">{formatPrice(order.total_price)}</p>
                  </div>
                  {order.notes && (
                    <p className="text-sm text-muted-foreground mt-2">
                      Catatan: {order.notes}
                    </p>
                  )}
                </div>

                <div>
                  <p className="text-sm text-muted-foreground mb-1">Penerima</p>
                  <p className="font-medium">{order.customer_name}</p>
                  <p className="text-sm">{order.customer_phone}</p>
                </div>

                <div>
                  <p className="text-sm text-muted-foreground mb-1">Alamat Pengiriman</p>
                  <p className="text-sm">{order.customer_address}</p>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-4 border-t">
                  <div>
                    <p className="text-xs text-muted-foreground">Dibuat</p>
                    <p className="text-sm">{formatDate(order.created_at)}</p>
                  </div>
                  {order.paid_at && (
                    <div>
                      <p className="text-xs text-muted-foreground">Dibayar</p>
                      <p className="text-sm">{formatDate(order.paid_at)}</p>
                    </div>
                  )}
                  {order.shipped_at && (
                    <div>
                      <p className="text-xs text-muted-foreground">Dikirim</p>
                      <p className="text-sm">{formatDate(order.shipped_at)}</p>
                    </div>
                  )}
                  {order.delivered_at && (
                    <div>
                      <p className="text-xs text-muted-foreground">Diterima</p>
                      <p className="text-sm">{formatDate(order.delivered_at)}</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
};

export default TrackOrder;
