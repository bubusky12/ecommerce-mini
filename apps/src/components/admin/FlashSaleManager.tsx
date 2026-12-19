import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Zap } from 'lucide-react';
import { toast } from 'sonner';
import Modal from './Modal';
import { API_BASE_URL } from '@/lib/api';

interface Product {
  id: number;
  name: string;
  price: number;
  original_price?: number;
  flash_sale_active?: boolean;
  flash_sale_price?: number;
  flash_sale_start?: string;
  flash_sale_end?: string;
  flash_sale_stock?: number;
}

interface FlashSaleManagerProps {
  product: Product;
  isOpen: boolean;
  onClose: () => void;
  onSave: () => void;
}

const FlashSaleManager = ({ product, isOpen, onClose, onSave }: FlashSaleManagerProps) => {
  // Helper function to format datetime from MySQL to datetime-local input format
  const formatForInput = (mysqlDateString: string) => {
    if (!mysqlDateString) return '';
    
    // MySQL datetime format: "2026-01-28 13:13:00" or "2026-01-28T13:13:00"
    // Replace space with T if needed
    const isoString = mysqlDateString.replace(' ', 'T');
    
    // Parse the date (treat as local time, not UTC)
    const date = new Date(isoString);
    
    // Check if date is valid
    if (isNaN(date.getTime())) {
      console.error('Invalid date:', mysqlDateString);
      return '';
    }
    
    // Format for datetime-local input: "2026-01-28T13:13"
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  };

  // Helper function to convert datetime-local input to MySQL datetime format
  const formatForMySQL = (localDateTimeString: string) => {
    if (!localDateTimeString) return null;
    
    // datetime-local format: "2026-01-28T13:13"
    // Convert to MySQL format: "2026-01-28 13:13:00"
    const date = new Date(localDateTimeString);
    
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = '00';
    
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
  };

  const [isActive, setIsActive] = useState(product.flash_sale_active || false);
  const [salePrice, setSalePrice] = useState(product.flash_sale_price?.toString() || '');
  const [startDate, setStartDate] = useState(() => {
    const formatted = product.flash_sale_start ? formatForInput(product.flash_sale_start) : '';
    console.log('Initial startDate:', { raw: product.flash_sale_start, formatted });
    return formatted;
  });
  const [endDate, setEndDate] = useState(() => {
    const formatted = product.flash_sale_end ? formatForInput(product.flash_sale_end) : '';
    console.log('Initial endDate:', { raw: product.flash_sale_end, formatted });
    return formatted;
  });
  const [saleStock, setSaleStock] = useState(product.flash_sale_stock?.toString() || '');
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    // Validasi
    if (isActive) {
      if (!salePrice || parseFloat(salePrice) <= 0) {
        toast.error('Harga flash sale harus diisi dan lebih dari 0');
        return;
      }
      if (parseFloat(salePrice) >= product.price) {
        toast.error('Harga flash sale harus lebih murah dari harga normal');
        return;
      }
      if (!startDate || !endDate) {
        toast.error('Tanggal mulai dan berakhir harus diisi');
        return;
      }
      if (new Date(startDate) >= new Date(endDate)) {
        toast.error('Tanggal berakhir harus setelah tanggal mulai');
        return;
      }
      if (!saleStock || parseInt(saleStock) <= 0) {
        toast.error('Stok flash sale harus diisi dan lebih dari 0');
        return;
      }
    }

    setIsSaving(true);
    try {
      const token = localStorage.getItem('admin_token');
      
      // Convert local datetime to MySQL format
      const startMySQL = isActive ? formatForMySQL(startDate) : null;
      const endMySQL = isActive ? formatForMySQL(endDate) : null;

      console.log('Saving flash sale:', {
        start_input: startDate,
        end_input: endDate,
        start_mysql: startMySQL,
        end_mysql: endMySQL
      });

      const response = await fetch(`${API_BASE_URL}/products/${product.id}/flash-sale`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          flash_sale_active: isActive,
          flash_sale_price: isActive ? parseFloat(salePrice) : null,
          flash_sale_start: startMySQL,
          flash_sale_end: endMySQL,
          flash_sale_stock: isActive ? parseInt(saleStock) : null
        })
      });

      if (!response.ok) throw new Error('Failed to update flash sale');

      toast.success(isActive ? 'Flash sale diaktifkan!' : 'Flash sale dinonaktifkan');
      onSave();
      onClose();
    } catch (error) {
      toast.error('Gagal menyimpan flash sale');
    } finally {
      setIsSaving(false);
    }
  };

  const calculateDiscount = () => {
    if (!salePrice || !product.price) return 0;
    const discount = ((product.price - parseFloat(salePrice)) / product.price) * 100;
    return Math.round(discount);
  };

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Flash Sale / Limited Offer"
      description={`Atur flash sale untuk ${product.name}`}
    >
      <div className="space-y-6">
        {/* Toggle Flash Sale */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Zap className="w-5 h-5 text-orange-500" />
                <CardTitle className="text-lg">Status Flash Sale</CardTitle>
              </div>
              <Button
                variant={isActive ? 'default' : 'outline'}
                size="sm"
                onClick={() => setIsActive(!isActive)}
              >
                {isActive ? 'Aktif' : 'Nonaktif'}
              </Button>
            </div>
          </CardHeader>
        </Card>

        {isActive && (
          <>
            {/* Price Settings */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Harga Flash Sale</CardTitle>
                <CardDescription>
                  Harga normal: Rp {product.price.toLocaleString('id-ID')}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="sale-price">Harga Flash Sale</Label>
                  <Input
                    id="sale-price"
                    type="number"
                    value={salePrice}
                    onChange={(e) => setSalePrice(e.target.value)}
                    placeholder="Masukkan harga flash sale"
                  />
                  {salePrice && parseFloat(salePrice) > 0 && (
                    <div className="flex items-center gap-2">
                      <Badge variant="destructive" className="text-sm">
                        Diskon {calculateDiscount()}%
                      </Badge>
                      <span className="text-sm text-muted-foreground">
                        Hemat Rp {(product.price - parseFloat(salePrice)).toLocaleString('id-ID')}
                      </span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Time Settings */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Periode Flash Sale</CardTitle>
                <CardDescription>
                  Tentukan kapan flash sale dimulai dan berakhir
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="start-date">Tanggal Mulai (WIB)</Label>
                  <Input
                    id="start-date"
                    type="datetime-local"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Waktu Indonesia Barat (WIB / UTC+7)
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="end-date">Tanggal Berakhir (WIB)</Label>
                  <Input
                    id="end-date"
                    type="datetime-local"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Waktu Indonesia Barat (WIB / UTC+7)
                  </p>
                </div>
                {startDate && endDate && (
                  <p className="text-sm text-muted-foreground">
                    Durasi: {Math.ceil((new Date(endDate).getTime() - new Date(startDate).getTime()) / (1000 * 60 * 60))} jam
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Stock Settings */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Stok Flash Sale</CardTitle>
                <CardDescription>
                  Batasi jumlah produk yang dijual dengan harga flash sale
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="sale-stock">Jumlah Stok Flash Sale</Label>
                  <Input
                    id="sale-stock"
                    type="number"
                    value={saleStock}
                    onChange={(e) => setSaleStock(e.target.value)}
                    placeholder="Masukkan jumlah stok"
                  />
                  <p className="text-xs text-muted-foreground">
                    Stok akan berkurang setiap ada pembelian selama flash sale aktif
                  </p>
                </div>
              </CardContent>
            </Card>
          </>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-6 border-t">
          <Button 
            type="button" 
            variant="outline" 
            onClick={onClose}
            className="w-full sm:w-auto"
            disabled={isSaving}
          >
            Batal
          </Button>
          <Button 
            onClick={handleSave}
            disabled={isSaving}
            className="w-full sm:w-auto"
          >
            {isSaving ? 'Menyimpan...' : 'Simpan Flash Sale'}
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export default FlashSaleManager;
