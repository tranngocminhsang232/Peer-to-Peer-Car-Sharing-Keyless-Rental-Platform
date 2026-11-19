'use client';

import { useState } from 'react';

interface VehicleGalleryProps {
  vehicleId: string;
  brand: string;
  model: string;
  photoUrls?: string[];
}

export function VehicleGallery({ vehicleId, brand, model, photoUrls }: VehicleGalleryProps) {
  const defaultImages = [
    `/images/vehicles/${vehicleId}/cover.jpg`,
    `/images/vehicles/${vehicleId}/photo-2.jpg`,
    `/images/vehicles/${vehicleId}/photo-3.jpg`,
  ];

  const photoList = photoUrls && photoUrls.length > 0 ? photoUrls : defaultImages;
  const [activeIdx, setActiveIdx] = useState(0);
  const [failedImgs, setFailedImgs] = useState<Record<number, boolean>>({});

  const handleImgError = (idx: number) => {
    setFailedImgs((prev) => ({ ...prev, [idx]: true }));
  };

  return (
    <div className="vehicle-gallery space-y-3" data-testid="vehicle-gallery">
      {/* Ảnh chính lớn */}
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-slate-100 shadow-sm border border-slate-200">
        <img
          src={failedImgs[activeIdx] ? '/images/vehicles/default-car.jpg' : photoList[activeIdx]}
          alt={`${brand} ${model} - góc chụp ${activeIdx + 1}`}
          className="h-full w-full object-cover transition-all duration-300"
          onError={() => handleImgError(activeIdx)}
          loading="eager"
        />
        <div className="absolute bottom-3 right-3 rounded-full bg-slate-900/70 px-3 py-1 text-xs font-medium text-white backdrop-blur">
          {activeIdx + 1} / {photoList.length}
        </div>
      </div>

      {/* Danh sách thumbnails thu nhỏ */}
      {photoList.length > 1 && (
        <div
          className="flex gap-2 overflow-x-auto pb-1"
          role="tablist"
          aria-label="Thư viện ảnh xe"
        >
          {photoList.map((url, idx) => {
            const isSelected = activeIdx === idx;
            return (
              <button
                key={idx}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-label={`Xem ảnh ${idx + 1}`}
                onClick={() => setActiveIdx(idx)}
                className={`relative h-20 w-28 flex-shrink-0 overflow-hidden rounded-lg border-2 transition-all ${
                  isSelected
                    ? 'border-blue-600 ring-2 ring-blue-600/30 shadow-sm'
                    : 'border-transparent opacity-70 hover:opacity-100'
                }`}
              >
                <img
                  src={failedImgs[idx] ? '/images/vehicles/default-car.jpg' : url}
                  alt={`Thumbnail ${idx + 1}`}
                  className="h-full w-full object-cover"
                  onError={() => handleImgError(idx)}
                  loading="lazy"
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
