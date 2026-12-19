import { useRef, useState } from 'react';
import { ImagePlus, Loader2, Trash2, Star } from 'lucide-react';
import api, { getErrorMessage } from '../../api/axios';
import { useToast } from '../../context/ToastContext';

export default function ImageUploader({ images = [], onChange, maxImages = 8 }) {
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const toast = useToast();

  const handleFilesSelected = async (fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    const remaining = maxImages - images.length;
    if (remaining <= 0) {
      toast.warning(`Maximum of ${maxImages} images reached.`);
      return;
    }

    const batch = files.slice(0, remaining);
    const formData = new FormData();
    batch.forEach((f) => formData.append('images', f));

    setUploading(true);
    try {
      const { data } = await api.post('/uploads/images', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      onChange([...images, ...(data.images || [])]);
      toast.success(`Uploaded ${data.images?.length || batch.length} image(s).`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to upload images to Cloudinary.'));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemove = (index) => {
    onChange(images.filter((_, i) => i !== index));
  };

  const makePrimary = (index) => {
    if (index === 0) return;
    const copy = [...images];
    const [picked] = copy.splice(index, 1);
    copy.unshift(picked);
    onChange(copy);
  };

  return (
    <div className="space-y-3">
      <div
        onClick={() => !uploading && fileInputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (!uploading) handleFilesSelected(e.dataTransfer.files);
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-6 py-7 text-center transition ${
          uploading
            ? 'border-indigo-400 bg-indigo-50/40'
            : 'border-slate-300 bg-slate-50/70 hover:border-indigo-500 hover:bg-indigo-50/20'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          multiple
          className="hidden"
          onChange={(e) => handleFilesSelected(e.target.files)}
        />
        {uploading ? (
          <>
            <Loader2 className="h-7 w-7 animate-spin text-indigo-700" />
            <p className="mt-2 text-xs font-semibold text-indigo-800">
              Uploading images to Cloudinary...
            </p>
          </>
        ) : (
          <>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-indigo-700 shadow-2xs">
              <ImagePlus className="h-5 w-5" />
            </div>
            <p className="mt-2.5 text-xs font-semibold text-slate-800">
              Select or drag & drop product photographs
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              JPEG, PNG, WEBP up to 5MB per file ({images.length}/{maxImages} uploaded)
            </p>
          </>
        )}
      </div>

      {images.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {images.map((img, idx) => (
            <div
              key={img.publicId || img.url || idx}
              className="group relative aspect-square overflow-hidden rounded-lg border border-slate-200 bg-slate-100"
            >
              <img src={img.url} alt={`Product ${idx + 1}`} className="h-full w-full object-cover" />
              {idx === 0 && (
                <span className="absolute top-2 left-2 rounded-md bg-indigo-700 px-2 py-0.5 text-[10px] font-semibold text-white">
                  Primary
                </span>
              )}
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-slate-900/80 to-transparent p-2 opacity-0 transition group-hover:opacity-100">
                {idx !== 0 ? (
                  <button
                    type="button"
                    onClick={() => makePrimary(idx)}
                    className="rounded-md bg-white px-2 py-1 text-[10px] font-semibold text-slate-800 hover:bg-slate-100 inline-flex items-center gap-1"
                  >
                    <Star className="h-3 w-3 text-amber-500" />
                    Primary
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={() => handleRemove(idx)}
                  className="rounded-md bg-rose-700 p-1.5 text-white hover:bg-rose-800"
                  title="Remove image"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
