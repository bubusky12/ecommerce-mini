import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Plus, Trash2 } from 'lucide-react';

interface Variant {
  variant_name: string;
  stock: number;
}

interface VariantManagerProps {
  variants: Variant[];
  onChange: (variants: Variant[]) => void;
}

const VariantManager = ({ variants, onChange }: VariantManagerProps) => {
  const [localVariants, setLocalVariants] = useState<Variant[]>(
    variants.length > 0 ? variants : [{ variant_name: '', stock: 0 }]
  );

  const handleAddVariant = () => {
    const newVariants = [...localVariants, { variant_name: '', stock: 0 }];
    setLocalVariants(newVariants);
    onChange(newVariants);
  };

  const handleRemoveVariant = (index: number) => {
    const newVariants = localVariants.filter((_, i) => i !== index);
    setLocalVariants(newVariants);
    onChange(newVariants);
  };

  const handleVariantChange = (index: number, field: 'variant_name' | 'stock', value: string | number) => {
    const newVariants = [...localVariants];
    newVariants[index] = {
      ...newVariants[index],
      [field]: field === 'stock' ? Number(value) : value
    };
    setLocalVariants(newVariants);
    onChange(newVariants);
  };

  const totalStock = localVariants.reduce((sum, v) => sum + (v.stock || 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <Label className="text-sm font-medium">Ukuran & Stok</Label>
          <p className="text-xs text-muted-foreground mt-1">
            Tambahkan ukuran yang tersedia (S, M, L, XL, dll)
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleAddVariant}
        >
          <Plus className="w-4 h-4 mr-1" />
          Tambah Ukuran
        </Button>
      </div>

      <div className="space-y-3">
        {localVariants.map((variant, index) => (
          <div key={index} className="flex gap-3 items-start">
            <div className="flex-1">
              <Input
                placeholder="Ukuran (S, M, L, XL, dll)"
                value={variant.variant_name}
                onChange={(e) => handleVariantChange(index, 'variant_name', e.target.value)}
                className="h-10"
              />
            </div>
            <div className="w-24">
              <Input
                type="number"
                placeholder="Stok"
                value={variant.stock}
                onChange={(e) => handleVariantChange(index, 'stock', e.target.value)}
                className="h-10"
                min="0"
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => handleRemoveVariant(index)}
              disabled={localVariants.length === 1}
              className="h-10 w-10 shrink-0"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        ))}
      </div>

      <div className="bg-secondary rounded-lg p-3 text-sm">
        <div className="flex justify-between items-center">
          <span className="text-muted-foreground">Total Stok:</span>
          <span className="font-semibold">{totalStock}</span>
        </div>
      </div>
    </div>
  );
};

export default VariantManager;
