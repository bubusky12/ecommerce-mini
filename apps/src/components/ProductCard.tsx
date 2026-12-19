import { formatPrice } from "@/data/products";
import { Badge } from "@/components/ui/badge";
import { Zap } from "lucide-react";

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
  flash_sale_active?: boolean;
  flash_sale_price?: number;
  flash_sale_start?: string;
  flash_sale_end?: string;
  flash_sale_stock?: number;
}

interface ProductCardProps {
  product: Product;
  onClick: () => void;
}

const ProductCard = ({ product, onClick }: ProductCardProps) => {
  // Check if flash sale is active and valid
  const now = new Date();
  const isFlashSaleActive = Boolean(
    product.flash_sale_active &&
    product.flash_sale_start &&
    product.flash_sale_end &&
    product.flash_sale_stock &&
    product.flash_sale_stock > 0 &&
    new Date(product.flash_sale_start) <= now &&
    new Date(product.flash_sale_end) > now
  );

  const displayPrice = isFlashSaleActive && product.flash_sale_price 
    ? product.flash_sale_price 
    : product.price;
    
  const originalPrice = isFlashSaleActive 
    ? product.price 
    : product.original_price;

  const discount = originalPrice
    ? Math.round(((originalPrice - displayPrice) / originalPrice) * 100)
    : 0;

  const isDigital = product.product_type === 'digital';
  const isOutOfStock = Boolean(!isDigital && (product.stock === 0 || (isFlashSaleActive && product.flash_sale_stock === 0)));

  return (
    <div
      onClick={isOutOfStock ? undefined : onClick}
      className={`group animate-in ${isOutOfStock ? 'cursor-not-allowed opacity-75' : 'cursor-pointer'}`}
    >
      <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-secondary mb-3">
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
              <span className="text-5xl opacity-40">📦</span>
            </div>
          </>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-5xl opacity-40">📦</span>
          </div>
        )}
        
        {isFlashSaleActive && (
          <div className="absolute left-3 top-3">
            <Badge className="bg-gradient-to-r from-orange-500 to-red-500 text-white border-0 gap-1 animate-pulse">
              <Zap className="w-3 h-3" />
              FLASH SALE
            </Badge>
          </div>
        )}
        
        {discount > 0 && (
          <span className={`absolute ${isFlashSaleActive ? 'left-3 top-12' : 'left-3 top-3'} bg-foreground text-background text-xs font-medium px-2 py-1 rounded-md`}>
            -{discount}%
          </span>
        )}
        
        {isOutOfStock && (
          <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
            <span className="bg-red-500 text-white text-xs font-medium px-3 py-1 rounded-md">
              Stok Habis
            </span>
          </div>
        )}
      </div>
      
      <div className="space-y-1">
        <h3 className={`font-medium text-sm leading-tight line-clamp-2 transition-opacity ${
          isOutOfStock ? 'text-muted-foreground' : 'text-foreground group-hover:opacity-70'
        }`}>
          {product.name}
        </h3>
        <div className="flex items-center gap-2">
          <span className={`font-semibold ${isFlashSaleActive ? 'text-orange-500' : 'text-foreground'}`}>
            {formatPrice(displayPrice)}
          </span>
          {originalPrice && (
            <span className="text-xs text-muted-foreground line-through">
              {formatPrice(originalPrice)}
            </span>
          )}
        </div>
        <div className={`text-xs ${isOutOfStock ? 'text-red-500 font-medium' : 'text-muted-foreground'}`}>
          {isDigital
            ? 'Produk digital • File tersedia'
            : isFlashSaleActive && product.flash_sale_stock !== undefined
            ? `Stok Flash Sale: ${product.flash_sale_stock}`
            : `Stok: ${product.stock}`
          }
        </div>
      </div>
    </div>
  );
};

export default ProductCard;
