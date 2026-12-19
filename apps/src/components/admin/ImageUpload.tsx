import { useState, useRef, useEffect } from 'react';
import { API_ORIGIN, uploadAPI } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Upload, X, Link, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

interface ImageUploadProps {
  value?: string;
  onChange: (url: string) => void;
  label: string;
  description?: string;
  accept?: string;
}

const ImageUpload = ({ value = '', onChange, label, description, accept = "image/*" }: ImageUploadProps) => {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadMethod, setUploadMethod] = useState<'upload' | 'url'>('upload');
  const [urlInput, setUrlInput] = useState(value);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync urlInput with value prop
  useEffect(() => {
    setUrlInput(value);
  }, [value]);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file size (5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('File terlalu besar. Maksimal 5MB.');
      return;
    }

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast.error('File harus berupa gambar.');
      return;
    }

    setIsUploading(true);
    try {
      const response = await uploadAPI.uploadImage(file);
      const imageUrl = `${API_ORIGIN}${response.url}`;
      onChange(imageUrl);
      toast.success('Gambar berhasil diupload');
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Upload gagal');
    } finally {
      setIsUploading(false);
      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleUrlSubmit = () => {
    const trimmedUrl = urlInput.trim();
    if (!trimmedUrl) {
      toast.error('URL tidak boleh kosong');
      return;
    }

    // Basic URL validation
    try {
      new URL(trimmedUrl);
      onChange(trimmedUrl);
      toast.success('URL gambar berhasil disimpan');
    } catch {
      toast.error('URL tidak valid');
    }
  };

  const handleRemoveImage = () => {
    onChange('');
    setUrlInput('');
    toast.success('Gambar dihapus');
  };

  return (
    <div className="space-y-4">
      <div>
        <Label className="text-sm font-medium">{label}</Label>
        {description && (
          <p className="text-xs text-muted-foreground mt-1">{description}</p>
        )}
      </div>

      {/* Method Toggle */}
      <div className="flex gap-2">
        <Button
          type="button"
          variant={uploadMethod === 'upload' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setUploadMethod('upload')}
        >
          <Upload className="w-4 h-4 mr-2" />
          Upload File
        </Button>
        <Button
          type="button"
          variant={uploadMethod === 'url' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setUploadMethod('url')}
        >
          <Link className="w-4 h-4 mr-2" />
          URL Link
        </Button>
      </div>

      {/* Upload Method */}
      {uploadMethod === 'upload' ? (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <Input
              ref={fileInputRef}
              type="file"
              accept={accept}
              onChange={handleFileUpload}
              disabled={isUploading}
              className="flex-1"
            />
            {isUploading && (
              <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Maksimal 5MB. Format: JPG, PNG, GIF, WebP
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex gap-2">
            <Input
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://example.com/image.jpg"
              className="flex-1"
            />
            <Button
              type="button"
              onClick={handleUrlSubmit}
              disabled={!urlInput.trim()}
            >
              Simpan
            </Button>
          </div>
        </div>
      )}

      {/* Image Preview */}
      {value && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="text-sm font-medium">Preview</Label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRemoveImage}
            >
              <X className="w-4 h-4 mr-2" />
              Hapus
            </Button>
          </div>
          
          <div className="relative">
            <div className="w-full max-w-xs mx-auto bg-secondary rounded-lg p-4">
              <div className="aspect-square bg-background rounded-lg flex items-center justify-center overflow-hidden border">
                <img
                  src={value}
                  alt="Preview"
                  className="w-full h-full object-contain"
                  onError={() => {
                    toast.error('Gambar tidak dapat dimuat');
                  }}
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground text-center mt-2 break-all">
              {value}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default ImageUpload;
