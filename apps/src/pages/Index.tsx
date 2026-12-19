import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { productsAPI } from "@/lib/api";
import ProductCard from "@/components/ProductCard";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Search, Package } from "lucide-react";
import { toast } from "sonner";

interface Product {
  id: number;
  name: string;
  price: number;
  original_price?: number;
  image?: string;
  description: string;
  category: string;
  stock: number;
  product_type?: 'physical' | 'digital';
}

const Index = () => {
  const navigate = useNavigate();
  const [products, setProducts] = useState<Product[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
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

    loadProducts();
  }, []);

  const filteredProducts = products.filter(
    (product) =>
      product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p>Memuat katalog...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-lg border-b border-border">
        <div className="container py-4 lg:max-w-6xl">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h1 className="text-xl font-semibold">Katalog</h1>
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate('/track-order')}
              >
                <Package />
                Lacak Pesanan
              </Button>
            </div>
          </div>
          
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari produk..."
              className="w-full h-10 pl-10 pr-4 rounded-lg bg-secondary border-0 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
        </div>
      </header>

      {/* Products */}
      <main className="container py-6 lg:max-w-6xl">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6 lg:grid-cols-4">
          {filteredProducts.map((product, index) => (
            <div
              key={product.id}
              style={{ animationDelay: `${index * 0.05}s` }}
            >
              <ProductCard
                product={product}
                onClick={() => {
                  if (product.product_type === 'digital' || product.stock > 0) {
                    navigate(`/product/${product.id}`);
                  } else {
                    toast.error("Produk ini sedang stok habis");
                  }
                }}
              />
            </div>
          ))}
        </div>

        {filteredProducts.length === 0 && !isLoading && (
          <div className="text-center py-16">
            <p className="text-muted-foreground">
              {products.length === 0 ? 'Belum ada produk tersedia' : 'Produk tidak ditemukan'}
            </p>
          </div>
        )}
      </main>
    </div>
  );
};

export default Index;
