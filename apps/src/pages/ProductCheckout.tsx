import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { productsAPI, variantsAPI, paymentAPI } from "@/lib/api";
import { formatPrice } from "@/data/products";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Minus, Plus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import FlashSaleCountdown from "@/components/FlashSaleCountdown";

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

interface Variant {
  id: number;
  variant_name: string;
  stock: number;
}

interface CheckoutState {
  step: "form" | "payment";
  formData: {
    name: string;
    email: string;
    phone: string;
    address: string;
    notes: string;
  };
  quantity: number;
  orderId: string;
  selectedVariant?: string;
  basePrice?: number;
}

const orderSchema = z.object({
  name: z.string().trim().min(1, "Nama wajib diisi").max(100, "Nama terlalu panjang"),
  email: z.string().trim().email("Email tidak valid").max(255, "Email terlalu panjang"),
  phone: z.string().trim().min(10, "Nomor HP minimal 10 digit").max(15, "Nomor HP terlalu panjang").regex(/^[0-9+]+$/, "Nomor HP tidak valid"),
  address: z.string().trim().min(10, "Alamat minimal 10 karakter").max(500, "Alamat terlalu panjang"),
  notes: z.string().max(500, "Catatan terlalu panjang").optional(),
});

const ProductCheckout = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  
  const [product, setProduct] = useState<Product | null>(null);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Load or initialize checkout state from localStorage
  const [checkoutState, setCheckoutState] = useState<CheckoutState>(() => {
    const saved = localStorage.getItem(`checkout_${id}`);
    if (saved) {
      const parsed = JSON.parse(saved);
      return {
        ...parsed,
        formData: { ...parsed.formData, email: parsed.formData?.email || "" },
      };
    }
    return {
      step: "form",
      formData: { name: "", email: "", phone: "", address: "", notes: "" },
      quantity: 1,
      orderId: `ORDER-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      selectedVariant: undefined
    };
  });

  const { step, formData, quantity, orderId, selectedVariant } = checkoutState;
  
  // Check if flash sale is active and valid
  const now = new Date();
  const isFlashSaleActive = Boolean(product &&
    product.flash_sale_active &&
    product.flash_sale_start &&
    product.flash_sale_end &&
    product.flash_sale_stock &&
    product.flash_sale_stock > 0 &&
    new Date(product.flash_sale_start) <= now &&
    new Date(product.flash_sale_end) > now);

  // Use flash sale price if active, otherwise use normal price
  const currentPrice = isFlashSaleActive && product?.flash_sale_price 
    ? product.flash_sale_price 
    : product?.price || 0;
    
  const totalPrice = currentPrice * quantity;

  // Get available stock based on variant selection
  const getAvailableStock = () => {
    if (!product) return 0;
    if (product.product_type === 'digital') return 999999;
    if (product.category === 'Pakaian' && variants.length > 0 && selectedVariant) {
      const variant = variants.find(v => v.variant_name === selectedVariant);
      return variant ? variant.stock : 0;
    }
    return product.stock;
  };

  const availableStock = getAvailableStock();

  // Save checkout state to localStorage whenever it changes
  useEffect(() => {
    if (id) {
      localStorage.setItem(`checkout_${id}`, JSON.stringify(checkoutState));
    }
  }, [checkoutState, id]);

  // Load product
  useEffect(() => {
    const loadProduct = async () => {
      if (!id) return;
      
      try {
        const products = await productsAPI.getAll();
        const foundProduct = products.find((p: Product) => p.id === parseInt(id));
        
        if (!foundProduct) {
          toast.error('Produk tidak ditemukan');
          navigate('/');
          return;
        }
        
        if (foundProduct.product_type !== 'digital' && foundProduct.stock === 0) {
          toast.error('Produk stok habis');
          navigate('/');
          return;
        }
        
        setProduct(foundProduct);

        // Load variants if category is Pakaian
        if (foundProduct.product_type !== 'digital' && foundProduct.category === 'Pakaian') {
          try {
            const variantsResponse = await variantsAPI.getByProduct(foundProduct.id);
            if (variantsResponse.data && variantsResponse.data.length > 0) {
              setVariants(variantsResponse.data);
              // Auto-select first available variant if not selected
              if (!selectedVariant) {
                const firstAvailable = variantsResponse.data.find((v: Variant) => v.stock > 0);
                if (firstAvailable) {
                  updateCheckoutState({ selectedVariant: firstAvailable.variant_name });
                }
              }
            }
          } catch (error) {
            console.error('Failed to load variants:', error);
          }
        }
      } catch (error) {
        toast.error('Gagal memuat produk');
        navigate('/');
      } finally {
        setLoading(false);
      }
    };

    loadProduct();
  }, [id, navigate]);

  const updateCheckoutState = (updates: Partial<CheckoutState>) => {
    setCheckoutState(prev => ({ ...prev, ...updates }));
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    updateCheckoutState({
      formData: { ...formData, [name]: value }
    });
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: "" }));
    }
  };

  const handleQuantityChange = (newQuantity: number) => {
    if (!product) return;
    const validQuantity = Math.max(1, Math.min(availableStock, newQuantity));
    updateCheckoutState({ quantity: validQuantity });
  };

  const validateForm = () => {
    const schema = product?.product_type === 'digital'
      ? orderSchema.extend({ address: z.string().trim().max(500, 'Alamat terlalu panjang').optional() })
      : orderSchema;
    const result = schema.safeParse(formData);
    if (!result.success) {
      const newErrors: Record<string, string> = {};
      result.error.errors.forEach((err) => {
        if (err.path[0]) {
          newErrors[err.path[0] as string] = err.message;
        }
      });
      setErrors(newErrors);
      return false;
    }
    setErrors({});
    return true;
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm() || !product || isSubmittingPayment) return;
    setIsSubmittingPayment(true);
    
    try {
      toast.loading('Memproses pesanan...', { id: 'generating' });
      
      const basePrice = currentPrice * quantity;

      const newState = { 
        ...checkoutState,
        step: "payment" as const,
        basePrice,
      };
      
      setCheckoutState(newState);
      
      // Save to localStorage immediately
      if (id) {
        localStorage.setItem(`checkout_${id}`, JSON.stringify(newState));
        console.log('💾 Saved to localStorage:', newState);
      }
      
      toast.loading('Membuat pembayaran Tripay...', { id: 'generating' });

      const paymentResult = await paymentAPI.createTripayPayment({
        orderId,
        productId: product.id,
        productName: product.name,
        productPrice: currentPrice,
        quantity,
        basePrice,
        totalPrice: basePrice,
        customerName: formData.name,
        customerEmail: formData.email,
        customerPhone: formData.phone,
        customerAddress: formData.address,
        notes: formData.notes,
      });

      if (!paymentResult.data?.checkout_url) {
        throw new Error('URL pembayaran Tripay tidak tersedia.');
      }

      toast.success('Mengalihkan ke pembayaran Tripay...', { id: 'generating' });
      window.location.assign(paymentResult.data.checkout_url);
      
    } catch (error) {
      console.error('Failed to create Tripay payment:', error);
      const message = (error as any).response?.data?.error || (error as Error).message || 'Gagal memproses pesanan';
      toast.error(message, { id: 'generating' });
      setCheckoutState((previous) => ({ ...previous, step: 'form' }));
      setIsSubmittingPayment(false);
    }
  };

  const handleBack = () => {
    if (step === "payment") {
      updateCheckoutState({ step: "form" });
    } else {
      // Clear localStorage and go back
      localStorage.removeItem(`checkout_${id}`);
      navigate('/');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4" />
          <p>Memuat...</p>
        </div>
      </div>
    );
  }

  if (!product) {
    return null;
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
          <h1 className="font-semibold">
            {step === "form" ? "Checkout" : "Pembayaran"}
          </h1>
        </div>
      </header>

      <div className="px-4 py-6 pb-36 space-y-6">
        {/* Product */}
        <div className="flex gap-4">
          <div className="w-20 h-20 rounded-xl bg-secondary flex items-center justify-center shrink-0 overflow-hidden">
            {product.image ? (
              <img
                src={product.image}
                alt={product.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-2xl opacity-40">📦</span>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-medium text-foreground line-clamp-2 mb-1">
              {product.name}
            </h3>
            <div className="flex items-center gap-2">
              <p className={`font-semibold ${isFlashSaleActive ? 'text-orange-500' : ''}`}>
                {formatPrice(currentPrice)}
              </p>
              {isFlashSaleActive && Number(product.price) > currentPrice && (
                <p className="text-xs text-muted-foreground line-through">
                  {formatPrice(product.price)}
                </p>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {product.product_type === 'digital'
                ? 'Produk digital • file akan dikirim setelah pembayaran'
                : isFlashSaleActive && product.flash_sale_stock !== undefined
                ? `Stok Flash Sale: ${product.flash_sale_stock}`
                : `Stok tersedia: ${availableStock}`
              }
            </p>
            
            {/* Size Selector for Pakaian */}
            {product.product_type !== 'digital' && product.category === 'Pakaian' && variants.length > 0 && (
              <div className="mt-3">
                <p className="text-xs text-muted-foreground mb-2">Pilih Ukuran:</p>
                <div className="flex flex-wrap gap-2">
                  {variants.map((variant) => (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => {
                        updateCheckoutState({ 
                          selectedVariant: variant.variant_name,
                          quantity: Math.min(quantity, variant.stock)
                        });
                      }}
                      disabled={variant.stock === 0}
                      className={`px-3 py-1.5 text-sm rounded-lg border transition-colors ${
                        selectedVariant === variant.variant_name
                          ? 'bg-primary text-primary-foreground border-primary'
                          : variant.stock === 0
                          ? 'bg-secondary text-muted-foreground border-border opacity-50 cursor-not-allowed'
                          : 'bg-background border-border hover:bg-secondary'
                      }`}
                    >
                      {variant.variant_name}
                      {variant.stock === 0 && ' (Habis)'}
                    </button>
                  ))}
                </div>
              </div>
            )}
            
            <div className="flex items-center gap-3 mt-3">
              <button
                onClick={() => handleQuantityChange(quantity - 1)}
                disabled={quantity <= 1}
                className="w-8 h-8 rounded-full border border-border flex items-center justify-center hover:bg-secondary transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="font-medium w-6 text-center">{quantity}</span>
              <button
                onClick={() => handleQuantityChange(quantity + 1)}
                disabled={quantity >= availableStock}
                className="w-8 h-8 rounded-full border border-border flex items-center justify-center hover:bg-secondary transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
            {product.product_type !== 'digital' && quantity >= availableStock && (
              <p className="text-xs text-orange-600 mt-1">
                Maksimal {availableStock} item
              </p>
            )}
          </div>
        </div>

        {/* Flash Sale Countdown */}
        {isFlashSaleActive && product.flash_sale_end && (
          <FlashSaleCountdown 
            endDate={product.flash_sale_end}
            onExpire={() => {
              toast.error('Flash sale telah berakhir');
              window.location.reload();
            }}
          />
        )}

        <hr className="border-border" />

        {step === "form" ? (
          <form onSubmit={handleSubmitForm} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="name">Nama Lengkap</Label>
              <Input
                id="name"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                placeholder="Nama penerima"
                className={errors.name ? "border-destructive" : ""}
              />
              {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleInputChange}
                placeholder="nama@email.com"
                className={errors.email ? "border-destructive" : ""}
              />
              {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Nomor WhatsApp</Label>
              <Input
                id="phone"
                name="phone"
                type="tel"
                value={formData.phone}
                onChange={handleInputChange}
                placeholder="08xxxxxxxxxx"
                className={errors.phone ? "border-destructive" : ""}
              />
              {errors.phone && <p className="text-xs text-destructive">{errors.phone}</p>}
            </div>

            {product.product_type !== 'digital' && <div className="space-y-2">
              <Label htmlFor="address">Alamat Lengkap</Label>
              <Textarea
                id="address"
                name="address"
                value={formData.address}
                onChange={handleInputChange}
                placeholder="Jalan, No. Rumah, RT/RW, Kelurahan, Kecamatan, Kota"
                className={`min-h-[100px] resize-none ${errors.address ? "border-destructive" : ""}`}
              />
              {errors.address && <p className="text-xs text-destructive">{errors.address}</p>}
            </div>}

            <div className="space-y-2">
              <Label htmlFor="notes">Catatan <span className="text-muted-foreground">(opsional)</span></Label>
              <Textarea
                id="notes"
                name="notes"
                value={formData.notes}
                onChange={handleInputChange}
                placeholder="Ukuran, warna, atau catatan lainnya"
                className="min-h-[80px] resize-none"
              />
            </div>
          </form>
        ) : (
          <div className="rounded-xl bg-secondary p-4 text-sm text-muted-foreground">Menyiapkan pembayaran Tripay...</div>
        )}
      </div>      {/* Bottom */}
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-background border-t border-border">
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm text-muted-foreground">Total</span>
          <span className="text-lg font-semibold">{formatPrice(totalPrice)}</span>
        </div>
        {step === "form" ? (
          <Button onClick={handleSubmitForm} size="lg" className="w-full" disabled={isSubmittingPayment}>
            {isSubmittingPayment ? 'Membuka pembayaran Tripay...' : 'Lanjut Bayar'}
          </Button>
        ) : (
          <Button disabled size="lg" className="w-full">Menyiapkan pembayaran Tripay...</Button>
        )}
      </div>
    </div>
  );
};

export default ProductCheckout;
