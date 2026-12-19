import { useState, useEffect } from 'react';
import { ordersAPI } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatPrice } from '@/data/products';
import { toast } from 'sonner';
import { Package, Clock, CheckCircle, XCircle, RefreshCw, Truck, Edit } from 'lucide-react';

interface Order {
  id: number;
  order_id: string;
  product_name: string;
  product_price: number;
  quantity: number;
  total_price: number;
  customer_name: string;
  customer_phone: string;
  customer_address: string;
  notes: string | null;
  payment_status: 'pending' | 'paid' | 'cancelled';
  order_status: 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  tracking_number: string | null;
  paid_at: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  created_at: string;
}

interface OrderStats {
  totalOrders: number;
  paidOrders: number;
  pendingOrders: number;
  totalRevenue: number;
  todayOrders: number;
}

const OrdersList = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [stats, setStats] = useState<OrderStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending' | 'paid' | 'cancelled'>('all');
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [shippingStatus, setShippingStatus] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  const loadOrders = async () => {
    try {
      setIsLoading(true);
      const statusParam = filter === 'all' ? undefined : filter;
      const data = await ordersAPI.getAll(statusParam);
      setOrders(data.data);
    } catch (error) {
      toast.error('Gagal memuat pesanan');
    } finally {
      setIsLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const data = await ordersAPI.getStats();
      setStats(data.data);
    } catch (error) {
      console.error('Failed to load stats:', error);
    }
  };

  useEffect(() => {
    loadOrders();
    loadStats();
  }, [filter]);

  const handleUpdateStatus = async (orderId: string, status: string) => {
    try {
      await ordersAPI.updateStatus(orderId, status);
      toast.success('Status pesanan diupdate');
      loadOrders();
      loadStats();
    } catch (error) {
      toast.error('Gagal update status');
    }
  };

  const handleOpenShippingModal = (order: Order) => {
    setEditingOrder(order);
    setShippingStatus(order.order_status);
    setTrackingNumber(order.tracking_number || '');
  };

  const handleUpdateShipping = async () => {
    if (!editingOrder) return;

    setIsUpdating(true);
    try {
      await ordersAPI.updateShipping(
        editingOrder.order_id,
        shippingStatus,
        trackingNumber || undefined
      );
      toast.success('Status pengiriman diupdate');
      setEditingOrder(null);
      loadOrders();
      loadStats();
    } catch (error) {
      toast.error('Gagal update status pengiriman');
    } finally {
      setIsUpdating(false);
    }
  };

  const getOrderStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="secondary"><Clock className="w-3 h-3 mr-1" /> Pending</Badge>;
      case 'processing':
        return <Badge className="bg-blue-500"><Package className="w-3 h-3 mr-1" /> Diproses</Badge>;
      case 'shipped':
        return <Badge className="bg-purple-500"><Truck className="w-3 h-3 mr-1" /> Dikirim</Badge>;
      case 'delivered':
        return <Badge className="bg-green-500"><CheckCircle className="w-3 h-3 mr-1" /> Diterima</Badge>;
      case 'cancelled':
        return <Badge variant="destructive"><XCircle className="w-3 h-3 mr-1" /> Batal</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'paid':
        return <Badge className="bg-green-500"><CheckCircle className="w-3 h-3 mr-1" /> Lunas</Badge>;
      case 'pending':
        return <Badge variant="secondary"><Clock className="w-3 h-3 mr-1" /> Pending</Badge>;
      case 'cancelled':
        return <Badge variant="destructive"><XCircle className="w-3 h-3 mr-1" /> Batal</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (isLoading && !stats) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p>Memuat pesanan...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Pesanan</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalOrders}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Lunas</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.paidOrders}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Pending</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-orange-600">{stats.pendingOrders}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Pendapatan</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatPrice(stats.totalRevenue)}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Hari Ini</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.todayOrders}</div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex gap-2">
        <Button
          variant={filter === 'all' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setFilter('all')}
        >
          Semua
        </Button>
        <Button
          variant={filter === 'pending' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setFilter('pending')}
        >
          <Clock className="w-4 h-4 mr-1" />
          Pending
        </Button>
        <Button
          variant={filter === 'paid' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setFilter('paid')}
        >
          <CheckCircle className="w-4 h-4 mr-1" />
          Lunas
        </Button>
        <Button
          variant={filter === 'cancelled' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setFilter('cancelled')}
        >
          <XCircle className="w-4 h-4 mr-1" />
          Batal
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            loadOrders();
            loadStats();
          }}
          className="ml-auto"
        >
          <RefreshCw className="w-4 h-4 mr-1" />
          Refresh
        </Button>
      </div>

      {/* Orders List */}
      <div className="space-y-4">
        {orders.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              <Package className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>Belum ada pesanan</p>
            </CardContent>
          </Card>
        ) : (
          orders.map((order) => (
            <Card key={order.id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-base font-mono">{order.order_id}</CardTitle>
                    <p className="text-sm text-muted-foreground mt-1">
                      {formatDate(order.created_at)}
                    </p>
                  </div>
                  {getStatusBadge(order.payment_status)}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Product Info */}
                <div className="bg-secondary rounded-lg p-3">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <p className="font-medium">{order.product_name}</p>
                      <p className="text-sm text-muted-foreground">
                        {order.quantity}x × {formatPrice(order.product_price)}
                      </p>
                    </div>
                    <p className="font-semibold">{formatPrice(order.total_price)}</p>
                  </div>
                  {order.notes && (
                    <p className="text-sm text-muted-foreground mt-2">
                      <span className="font-medium">Catatan:</span> {order.notes}
                    </p>
                  )}
                </div>

                {/* Customer Info */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-muted-foreground">Nama</p>
                    <p className="font-medium">{order.customer_name}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">No. HP</p>
                    <p className="font-medium">{order.customer_phone}</p>
                  </div>
                  <div className="md:col-span-2">
                    <p className="text-muted-foreground">Alamat</p>
                    <p className="font-medium">{order.customer_address}</p>
                  </div>
                </div>

                {/* Payment Info */}
                {order.paid_at && (
                  <div className="text-sm">
                    <p className="text-muted-foreground">Dibayar pada</p>
                    <p className="font-medium text-green-600">{formatDate(order.paid_at)}</p>
                  </div>
                )}

                {/* Shipping Status */}
                {order.payment_status === 'paid' && (
                  <div className="border-t pt-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground mb-1">Status Pengiriman</p>
                        {getOrderStatusBadge(order.order_status)}
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleOpenShippingModal(order)}
                      >
                        <Edit className="w-4 h-4 mr-1" />
                        Update
                      </Button>
                    </div>
                    
                    {order.tracking_number && (
                      <div className="bg-secondary rounded-lg p-3">
                        <p className="text-xs text-muted-foreground mb-1">Nomor Resi</p>
                        <p className="font-mono text-sm font-semibold">{order.tracking_number}</p>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {order.shipped_at && (
                        <div>
                          <p className="text-muted-foreground">Dikirim</p>
                          <p>{formatDate(order.shipped_at)}</p>
                        </div>
                      )}
                      {order.delivered_at && (
                        <div>
                          <p className="text-muted-foreground">Diterima</p>
                          <p>{formatDate(order.delivered_at)}</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Actions */}
                {order.payment_status === 'pending' && (
                  <div className="flex gap-2 pt-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleUpdateStatus(order.order_id, 'paid')}
                    >
                      <CheckCircle className="w-4 h-4 mr-1" />
                      Tandai Lunas
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleUpdateStatus(order.order_id, 'cancelled')}
                    >
                      <XCircle className="w-4 h-4 mr-1" />
                      Batalkan
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Shipping Update Modal */}
      {editingOrder && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Update Status Pengiriman</CardTitle>
              <p className="text-sm text-muted-foreground font-mono">{editingOrder.order_id}</p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Status Pesanan</Label>
                <Select value={shippingStatus} onValueChange={setShippingStatus}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="processing">Diproses</SelectItem>
                    <SelectItem value="shipped">Dikirim</SelectItem>
                    <SelectItem value="delivered">Diterima</SelectItem>
                    <SelectItem value="cancelled">Dibatalkan</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {(shippingStatus === 'shipped' || shippingStatus === 'delivered') && (
                <div className="space-y-2">
                  <Label>Nomor Resi</Label>
                  <Input
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    placeholder="Masukkan nomor resi"
                  />
                </div>
              )}

              <div className="flex gap-2 pt-4">
                <Button
                  variant="outline"
                  onClick={() => setEditingOrder(null)}
                  className="flex-1"
                  disabled={isUpdating}
                >
                  Batal
                </Button>
                <Button
                  onClick={handleUpdateShipping}
                  className="flex-1"
                  disabled={isUpdating}
                >
                  {isUpdating ? 'Menyimpan...' : 'Simpan'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};

export default OrdersList;
