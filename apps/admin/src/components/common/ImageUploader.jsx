import { useState, useRef } from 'react';
import { UploadCloud, X, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import ImageWithFallback from './ImageWithFallback';

const ASPECT_CLASSES = {
  square: 'aspect-square max-w-[220px]',
  video: 'aspect-video max-w-sm',
  banner: 'aspect-[16/7] max-w-md',
};

export default function ImageUploader({
  value,
  onChange,
  label = 'Product Image',
  fallbackText = 'Item',
  aspectRatio = 'square', // 'square' | 'video' | 'banner'
}) {
  const [tab, setTab] = useState('upload'); // 'upload' | 'url'
  const [urlInput, setUrlInput] = useState('');
  const fileInputRef = useRef(null);
  const aspectClass = ASPECT_CLASSES[aspectRatio] || ASPECT_CLASSES.square;

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      toast.error('File size exceeds 2MB limit. Please choose a smaller image.');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result;
      if (typeof result === 'string') {
        onChange(result);
      }
    };
    reader.readAsDataURL(file);
  };

  const applyUrl = () => {
    if (urlInput.trim()) {
      onChange(urlInput.trim());
      setUrlInput('');
    }
  };

  return (
    <div className="space-y-2">
      <label className="block text-xs font-medium text-theme-text-secondary">
        {label}
      </label>

      {value ? (
        <div className={`relative group overflow-hidden rounded-xl border border-theme-border bg-theme-surface-elevated w-full ${aspectClass} flex items-center justify-center`}>
          <ImageWithFallback
            src={value}
            alt={fallbackText}
            fallbackText={fallbackText}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => onChange('')}
              className="rounded-lg bg-theme-surface/95 p-2 text-theme-danger-text hover:bg-theme-surface shadow-sm transition"
              title="Remove image"
              aria-label="Remove image"
            >
              <X size={16} />
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-lg bg-theme-surface/95 px-3 py-1.5 text-theme-text-primary hover:bg-theme-surface shadow-sm transition text-xs font-medium"
              title="Change image"
            >
              Replace
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex gap-1.5 border-b border-theme-border pb-2">
            <button
              type="button"
              onClick={() => setTab('upload')}
              className={`text-xs font-medium px-2.5 py-1 rounded-lg transition ${
                tab === 'upload'
                  ? 'bg-theme-surface-elevated text-theme-text-primary'
                  : 'text-theme-text-muted hover:text-theme-text-primary'
              }`}
            >
              Upload file
            </button>
            <button
              type="button"
              onClick={() => setTab('url')}
              className={`text-xs font-medium px-2.5 py-1 rounded-lg transition ${
                tab === 'url'
                  ? 'bg-theme-surface-elevated text-theme-text-primary'
                  : 'text-theme-text-muted hover:text-theme-text-primary'
              }`}
            >
              Image URL
            </button>
          </div>

          {tab === 'upload' ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full flex flex-col items-center justify-center rounded-xl border border-dashed border-theme-border bg-theme-surface-elevated/60 p-6 text-center cursor-pointer hover:border-theme-primary hover:bg-theme-primary-subtle/40 transition group"
            >
              <div className="h-10 w-10 rounded-lg bg-theme-primary-subtle text-theme-primary-text flex items-center justify-center mb-2">
                <UploadCloud size={18} />
              </div>
              <p className="text-xs font-medium text-theme-text-primary">
                Click to upload an image
              </p>
              <p className="mt-1 text-[11px] text-theme-text-muted">
                PNG, JPG, or WebP up to 2 MB
              </p>
            </button>
          ) : (
            <div className="flex gap-2">
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    applyUrl();
                  }
                }}
                placeholder="https://..."
                className="flex-1 rounded-xl border border-theme-input-border bg-theme-input-bg px-3 py-2 text-sm text-theme-text-primary placeholder:text-[var(--theme-input-placeholder)] focus:border-theme-primary focus:outline-none focus:ring-2 focus:ring-[var(--theme-focus-ring)]"
              />
              <button
                type="button"
                onClick={applyUrl}
                disabled={!urlInput.trim()}
                className="btn-primary px-3 py-2 text-xs disabled:opacity-50"
              >
                <Check size={14} /> Add
              </button>
            </div>
          )}
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={handleFileChange}
        className="hidden"
      />
    </div>
  );
}
