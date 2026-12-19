import { useState, useEffect } from 'react';
import { productsAPI, uploadAPI, variantsAPI } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import Modal from './Modal';
import ImageUpload from './ImageUpload';
import VariantManager from './VariantManager';
import { toast } from 'sonner';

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
  digital_file_name?: string | null;
  has_digital_file?: boolean;
}

interface ProductFormProps {
  product?: Product | null;
  onClose: () => void;
}

const categories = [
  'Pakaian',
  'Aksesoris',
  'Elektronik',
  'Makanan',
  'Minuman',
  'Kesehatan',
  'Kecantikan',
  'Olahraga',
  'Lainnya'
];

const ProductForm = ({ product, onClose }: ProductFormProps) => {
  const [formData, setFormData] = useState(() => ({
    name: product?.name || '',
    price: product?.price?.toString() || '',
    original_price: product?.original_price?.toString() || '',
    image: product?.image || '',
    description: product?.description || '',
    category: product?.category || '',
    stock: product?.stock?.toString() || ''
  }));
  const [variants, setVariants] = useState<Array<{ variant_name: string; stock: number }>>([]);
  const [productType, setProductType] = useState<'physical' | 'digital'>(product?.product_type || 'physical');
  const [digitalFileKey, setDigitalFileKey] = useState('');
  const [digitalFileName, setDigitalFileName] = useState('');
  const [isUploadingDigitalFile, setIsUploadingDigitalFile] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loadingVariants, setLoadingVariants] = useState(false);

  // Load variants if product exists and category is Pakaian
  useEffect(() => {
    const loadVariants = async () => {
      if (product && product.product_type !== 'digital' && product.category === 'Pakaian') {
        setLoadingVariants(true);
        try {
          const response = await variantsAPI.getByProduct(product.id);
          if (response.data && response.data.length > 0) {
            setVariants(response.data);
          }
        } catch (error) {
          console.error('Failed to load variants:', error);
        } finally {
          setLoadingVariants(false);
        }
      }
    };

    loadVariants();
  }, [product]);

  useEffect(() => {
    // Update form data when product changes
    setFormData({
      name: product?.name || '',
      price: product?.price?.toString() || '',
      original_price: product?.original_price?.toString() || '',
      image: product?.image || '',
      description: product?.description || '',
      category: product?.category || '',
      stock: product?.stock?.toString() || ''
    });
    setProductType(product?.product_type || 'physical');
    setDigitalFileKey('');
    setDigitalFileName('');
  }, [product]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const handleCategoryChange = (value: string) => {
    setFormData(prev => ({ ...prev, category: value }));
    if (errors.category) {
      setErrors(prev => ({ ...prev, category: '' }));
    }
  };

  const handleDigitalFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingDigitalFile(true);
    try {
      const result = await uploadAPI.uploadDigitalFile(file);
      setDigitalFileKey(result.fileKey);
      setDigitalFileName(result.originalName);
      toast.success('File digital berhasil diunggah');
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Gagal mengunggah file digital');
    } finally {
      setIsUploadingDigitalFile(false);
      e.target.value = '';
    }
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Nama produk wajib diisi';
    }

    if (!formData.price || isNaN(Number(formData.price)) || Number(formData.price) <= 0) {
      newErrors.price = 'Harga harus berupa angka positif';
    }

    // Allow 0 or empty for original_price (means no discount)
    if (formData.original_price && formData.original_price !== '0') {
      if (isNaN(Number(formData.original_price)) || Number(formData.original_price) < 0) {
        newErrors.original_price = 'Harga asli harus berupa angka non-negatif';
      } else if (Number(formData.original_price) <= Number(formData.price)) {
        newErrors.original_price = 'Harga asli harus lebih besar dari harga jual';
      }
    }

    if (productType === 'physical' && !formData.category) {
      newErrors.category = 'Kategori wajib dipilih';
    }

    if (productType === 'physical') {
      const clothingStock = variants.reduce((sum, variant) => sum + (variant.stock || 0), 0);
      if (formData.category === 'Pakaian' ? clothingStock < 1 : (!formData.stock || isNaN(Number(formData.stock)) || Number(formData.stock) < 0)) {
        newErrors.stock = 'Stok harus berupa angka non-negatif';
      }
    }
    if (productType === 'digital' && !digitalFileKey && !product?.has_digital_file) {
      newErrors.digital_file = 'File produk digital wajib diunggah';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    setIsLoading(true);

    try {
      const productData = {
        name: formData.name.trim(),
        price: Number(formData.price),
        original_price: (formData.original_price && formData.original_price !== '0') ? Number(formData.original_price) : null,
        image: formData.image.trim() || null,
        description: formData.description.trim(),
        category: productType === 'digital' ? 'Digital' : formData.category,
        product_type: productType,
        digital_file_key: digitalFileKey || null,
        digital_file_name: digitalFileName || null,
        stock: productType === 'digital' ? 999999 : formData.category === 'Pakaian' 
          ? variants.reduce((sum, v) => sum + (v.stock || 0), 0)
          : Number(formData.stock)
      };

      console.log('Submitting product:', product ? 'UPDATE' : 'CREATE', productData);

      let productId;
      if (product) {
        const response = await productsAPI.update(product.id.toString(), productData);
        console.log('Update response:', response);
        productId = product.id;
        toast.success('Produk berhasil diupdate');
      } else {
        const response = await productsAPI.create(productData);
        console.log('Create response:', response);
        productId = response.id;
        toast.success('Produk berhasil ditambahkan');
      }

      // Save variants if category is Pakaian
      if (productType === 'physical' && formData.category === 'Pakaian' && variants.length > 0) {
        const validVariants = variants.filter(v => v.variant_name.trim() !== '');
        if (validVariants.length > 0) {
          await variantsAPI.saveVariants(productId, validVariants);
          console.log('Variants saved');
        }
      }

      // Close modal after successful save
      onClose();
    } catch (error: any) {
      console.error('Submit error:', error);
      const errorMessage = error.response?.data?.error || error.message || 'Terjadi kesalahan';
      toast.error(errorMessage);
      setIsLoading(false); // Reset loading state on error
    }
  };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title={product ? 'Edit Produk' : 'Tambah Produk Baru'}
      description={product ? 'Ubah informasi produk' : 'Masukkan informasi produk baru'}
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="product_type">Jenis Produk *</Label>
          <Select value={productType} onValueChange={(value) => setProductType(value as 'physical' | 'digital')}>
            <SelectTrigger id="product_type" className="h-11 max-w-xl">
              <SelectValue placeholder="Pilih jenis produk" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="physical">Produk fisik</SelectItem>
              <SelectItem value="digital">Produk digital (file download)</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">Produk digital dikirim sebagai tautan download setelah pembayaran terkonfirmasi.</p>
        </div>

        {/* Nama dan Kategori */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          <div className={`space-y-2 ${productType === 'digital' ? 'lg:col-span-2' : ''}`}>
            <Label htmlFor="name" className="text-sm font-medium">
              Nama Produk *
            </Label>
            <Input
              id="name"
              name="name"
              value={formData.name}
              onChange={handleInputChange}
              placeholder="Masukkan nama produk"
              className={`h-11 ${errors.name ? 'border-destructive' : ''}`}
            />
            {errors.name && (
              <p className="text-xs text-destructive">{errors.name}</p>
            )}
          </div>

          {productType === 'physical' && <div className="space-y-2">
            <Label htmlFor="category" className="text-sm font-medium">
              Kategori *
            </Label>
            <Select value={formData.category || ''} onValueChange={handleCategoryChange}>
              <SelectTrigger className={`h-11 ${errors.category ? 'border-destructive' : ''}`}>
                <SelectValue placeholder="Pilih kategori" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((category) => (
                  <SelectItem key={category} value={category}>
                    {category}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.category && (
              <p className="text-xs text-destructive">{errors.category}</p>
            )}
          </div>}
        </div>

        {/* Harga dan Stok */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          <div className="space-y-2">
            <Label htmlFor="price" className="text-sm font-medium">
              Harga Jual (Rp) *
            </Label>
            <Input
              id="price"
              name="price"
              type="number"
              value={formData.price}
              onChange={handleInputChange}
              placeholder="0"
              className={`h-11 ${errors.price ? 'border-destructive' : ''}`}
            />
            {errors.price && (
              <p className="text-xs text-destructive">{errors.price}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="original_price" className="text-sm font-medium">
              Harga Asli (Rp) <span className="text-muted-foreground text-xs">(opsional, untuk diskon)</span>
            </Label>
            <Input
              id="original_price"
              name="original_price"
              type="number"
              value={formData.original_price}
              onChange={handleInputChange}
              placeholder="Kosongkan jika tidak ada diskon"
              className={`h-11 ${errors.original_price ? 'border-destructive' : ''}`}
            />
            {errors.original_price && (
              <p className="text-xs text-destructive">{errors.original_price}</p>
            )}
            <p className="text-xs text-muted-foreground">
              Harga sebelum diskon (harus lebih besar dari harga jual)
            </p>
          </div>

          {productType === 'physical' && <div className="space-y-2 sm:col-span-2 lg:col-span-1">
            <Label htmlFor="stock" className="text-sm font-medium">
              Stok {formData.category === 'Pakaian' && <span className="text-muted-foreground text-xs">(akan dihitung otomatis)</span>} *
            </Label>
            <Input
              id="stock"
              name="stock"
              type="number"
              value={formData.category === 'Pakaian' 
                ? variants.reduce((sum, v) => sum + (v.stock || 0), 0)
                : formData.stock
              }
              onChange={handleInputChange}
              placeholder="0"
              className={`h-11 ${errors.stock ? 'border-destructive' : ''}`}
              disabled={formData.category === 'Pakaian'}
            />
            {errors.stock && (
              <p className="text-xs text-destructive">{errors.stock}</p>
            )}
          </div>}
        </div>

        {/* Variant Manager for Pakaian category */}
        {productType === 'physical' && formData.category === 'Pakaian' && (
          <div className="border border-border rounded-lg p-4">
            {loadingVariants ? (
              <div className="text-center py-4 text-sm text-muted-foreground">
                Memuat ukuran...
              </div>
            ) : (
              <VariantManager
                variants={variants}
                onChange={setVariants}
              />
            )}
          </div>
        )}

        {/* Gambar Produk */}
        <ImageUpload
          value={formData.image}
          onChange={(url) => setFormData(prev => ({ ...prev, image: url }))}
          label="Gambar Produk"
          description="Upload gambar atau masukkan URL gambar produk"
        />

        {productType === 'digital' && (
          <div className="space-y-2 rounded-lg border border-border p-4">
            <Label htmlFor="digital-file">File Produk Digital *</Label>
            <Input id="digital-file" type="file" onChange={handleDigitalFileChange} disabled={isUploadingDigitalFile} />
            <p className="text-xs text-muted-foreground">Maksimal 100 MB. File disimpan secara privat dan hanya dapat diunduh setelah pembayaran berhasil.</p>
            {(digitalFileName || product?.digital_file_name) && (
              <p className="text-sm text-foreground">File: {digitalFileName || product?.digital_file_name}</p>
            )}
            {product?.has_digital_file && !digitalFileName && (
              <p className="text-xs text-muted-foreground">File lama tetap digunakan jika tidak mengunggah file pengganti.</p>
            )}
            {isUploadingDigitalFile && <p className="text-sm text-muted-foreground">Mengunggah file...</p>}
            {errors.digital_file && <p className="text-xs text-destructive">{errors.digital_file}</p>}
          </div>
        )}

        {/* Deskripsi */}
        <div className="space-y-2">
          <Label htmlFor="description" className="text-sm font-medium">
            Deskripsi
          </Label>
          <Textarea
            id="description"
            name="description"
            value={formData.description}
            onChange={handleInputChange}
            placeholder="Deskripsi produk..."
            className="min-h-[120px] resize-none"
          />
        </div>

        {/* Buttons */}
        <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-6 border-t">
          <Button 
            type="button" 
            variant="outline" 
            onClick={onClose}
            className="w-full sm:w-auto"
            disabled={isLoading || isUploadingDigitalFile}
          >
            Batal
          </Button>
          <Button 
            type="submit" 
            disabled={isLoading || isUploadingDigitalFile}
            className="w-full sm:w-auto"
          >
            {isLoading ? 'Menyimpan...' : (product ? 'Update Produk' : 'Simpan Produk')}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default ProductForm;
