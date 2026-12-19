import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { productsAPI } from '@/lib/api';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Plus, 
  Edit, 
  Trash2, 
  LogOut, 
  Package, 
  AlertCircle,
  MessageCircle,
  ShoppingCart,
  Zap
} from 'lucide-react';
import { toast } from 'sonner';
import ProductForm from '@/components/admin/ProductForm';
import WhatsAppSettings from '@/components/admin/WhatsAppSettings';
import OrdersList from '@/components/admin/OrdersList';
import FlashSaleManager from '@/components/admin/FlashSaleManager';
import { formatPrice } from '@/data/products';

interface Product {
  id: number;
  name: string;
  price: number;
  original_price?: number;
  image?: string;
  description: string;
  category: string;
  stock: number;
  flash_sale_active?: boolean;
  flash_sale_price?: number;
  flash_sale_start?: string;
  flash_sale_end?: string;
  flash_sale_stock?: number;
  created_at: string;
  updated_at: string;
}

const AdminDashboard = () => {
  const { user, logout } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showProductForm, setShowProductForm] = useState(false);
  const [showWhatsAppSettings, setShowWhatsAppSettings] = useState(false);
  const [showFlashSaleManager, setShowFlashSaleManager] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [flashSaleProduct, setFlashSaleProduct] = useState<Product | null>(null);
  const [activeTab, setActiveTab] = useState<'products' | 'orders'>('products');

  const loadProducts = async () => {
    try {
      const data = await productsAPI.getAll();
      setProducts(data);
    } catch (error) {
      toast.error('Gagal memuat produk');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const handleDeleteProduct = async (id: number) => {
    if (!confirm('Yakin ingin menghapus produk ini?')) return;

    try {
      await productsAPI.delete(id.toString());
      toast.success('Produk berhasil dihapus');
      loadProducts();
    } catch (error) {
      toast.error('Gagal menghapus produk');
    }
  };

  const handleEditProduct = (product: Product) => {
    setEditingProduct(product);
    setShowProductForm(true);
  };

  const handleFlashSale = (product: Product) => {
    setFlashSaleProduct(product);
    setShowFlashSaleManager(true);
  };

  const handleCloseForm = () => {
    setShowProductForm(false);
    setEditingProduct(null);
    loadProducts();
  };

  const handleCloseFlashSale = () => {
    setShowFlashSaleManager(false);
    setFlashSaleProduct(null);
    loadProducts();
  };

  const totalProducts = products.length;
  const lowStockProducts = products.filter(product => product.stock < 10).length;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p>Memuat dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-background/80 backdrop-blur-lg sticky top-0 z-40">
        <div className="container py-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold">Admin Dashboard</h1>
              <p className="text-sm text-muted-foreground">Selamat datang, {user?.username}</p>
            </div>
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <Button variant="outline" onClick={logout} className="w-fit">
                <LogOut className="w-4 h-4 mr-2" />
                Keluar
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="container py-4 sm:py-6 space-y-6">
        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as 'products' | 'orders')}>
          <TabsList className="grid w-full grid-cols-2 max-w-md">
            <TabsTrigger value="products">
              <Package className="w-4 h-4 mr-2" />
              Produk
            </TabsTrigger>
            <TabsTrigger value="orders">
              <ShoppingCart className="w-4 h-4 mr-2" />
              Pesanan
            </TabsTrigger>
          </TabsList>

          {/* Products Tab */}
          <TabsContent value="products" className="space-y-6 mt-6">
            {/* Quick Actions */}
            <div className="flex flex-wrap gap-3">
              <Button onClick={() => setShowProductForm(true)} className="flex-1 sm:flex-none">
                <Plus className="w-4 h-4 mr-2" />
                Tambah Produk
              </Button>
              <Button 
                variant="outline" 
                onClick={() => setShowWhatsAppSettings(true)}
                className="flex-1 sm:flex-none"
              >
                <MessageCircle className="w-4 h-4 mr-2" />
                Pengaturan WhatsApp
              </Button>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Produk</CardTitle>
                  <Package className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{totalProducts}</div>
                  <p className="text-xs text-muted-foreground">
                    Produk aktif di katalog
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Stok Rendah</CardTitle>
                  <AlertCircle className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-orange-600">{lowStockProducts}</div>
                  <p className="text-xs text-muted-foreground">
                    Produk dengan stok &lt; 10
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Products Section */}
            <Card>
              <CardHeader>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <CardTitle className="text-lg sm:text-xl">Manajemen Produk</CardTitle>
                    <CardDescription className="text-sm">
                      Kelola produk yang ditampilkan di katalog
                    </CardDescription>
                  </div>
                  <Button onClick={() => setShowProductForm(true)} className="w-full sm:w-auto">
                    <Plus className="w-4 h-4 mr-2" />
                    Tambah Produk
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {products.length === 0 ? (
                  <div className="text-center py-12">
                    <Package className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                    <p className="text-muted-foreground mb-4">Belum ada produk</p>
                    <Button 
                      variant="outline" 
                      onClick={() => setShowProductForm(true)}
                      className="w-full sm:w-auto"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Tambah Produk Pertama
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {products.map((product) => (
                      <div
                        key={product.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border border-border rounded-lg hover:bg-secondary/50 transition-colors gap-4"
                      >
                        <div className="flex items-start sm:items-center gap-4 flex-1 min-w-0">
                          <div className="w-16 h-16 bg-secondary rounded-lg flex items-center justify-center shrink-0 overflow-hidden">
                            {product.image ? (
                              <>
                                <img
                                  src={product.image}
                                  alt={product.name}
                                  className="w-full h-full object-cover"
                                  onError={(e) => {
                                    const target = e.target as HTMLImageElement;
                                    target.style.display = 'none';
                                    const fallback = target.parentElement?.querySelector('.fallback-icon') as HTMLElement;
                                    if (fallback) fallback.style.display = 'flex';
                                  }}
                                />
                                <div className="fallback-icon absolute inset-0 hidden items-center justify-center">
                                  <span className="text-2xl">📦</span>
                                </div>
                              </>
                            ) : (
                              <span className="text-2xl">📦</span>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="font-medium text-sm sm:text-base line-clamp-2">{product.name}</h3>
                            <p className="text-xs sm:text-sm text-muted-foreground">{product.category}</p>
                            <div className="flex flex-wrap items-center gap-2 mt-2">
                              <span className="font-semibold text-sm">{formatPrice(product.price)}</span>
                              {product.original_price && (
                                <span className="text-xs text-muted-foreground line-through">
                                  {formatPrice(product.original_price)}
                                </span>
                              )}
                              <Badge 
                                variant={product.stock < 10 ? "destructive" : "secondary"}
                                className="text-xs"
                              >
                                Stok: {product.stock}
                              </Badge>
                              {product.flash_sale_active && (
                                <Badge className="bg-gradient-to-r from-orange-500 to-red-500 text-white text-xs">
                                  <Zap className="w-3 h-3 mr-1" />
                                  Flash Sale
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 sm:shrink-0">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleFlashSale(product)}
                            className="flex-1 sm:flex-none"
                            title="Flash Sale"
                          >
                            <Zap className="w-4 h-4 sm:mr-0 mr-2" />
                            <span className="sm:hidden">Flash Sale</span>
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleEditProduct(product)}
                            className="flex-1 sm:flex-none"
                          >
                            <Edit className="w-4 h-4 sm:mr-0 mr-2" />
                            <span className="sm:hidden">Edit</span>
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDeleteProduct(product.id)}
                            className="flex-1 sm:flex-none"
                          >
                            <Trash2 className="w-4 h-4 sm:mr-0 mr-2" />
                            <span className="sm:hidden">Hapus</span>
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Orders Tab */}
          <TabsContent value="orders" className="mt-6">
            <OrdersList />
          </TabsContent>
        </Tabs>
      </div>

      {/* Product Form Modal */}
      {showProductForm && (
        <ProductForm
          product={editingProduct}
          onClose={handleCloseForm}
        />
      )}

      {/* WhatsApp Settings Modal */}
      {showWhatsAppSettings && (
        <WhatsAppSettings
          isOpen={showWhatsAppSettings}
          onClose={() => setShowWhatsAppSettings(false)}
        />
      )}

      {/* Flash Sale Manager Modal */}
      {showFlashSaleManager && flashSaleProduct && (
        <FlashSaleManager
          product={flashSaleProduct}
          isOpen={showFlashSaleManager}
          onClose={handleCloseFlashSale}
          onSave={handleCloseFlashSale}
        />
      )}
    </div>
  );
};

export default AdminDashboard;
