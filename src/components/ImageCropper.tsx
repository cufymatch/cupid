'use client';
import React, { useState, useRef, useEffect } from 'react';
import { X, ZoomIn, ZoomOut, Move } from 'lucide-react';

interface ImageCropperProps {
  imageSrc: string;
  onCrop: (croppedFile: File) => void;
  onCancel: () => void;
  fileName: string;
}

export default function ImageCropper({ imageSrc, onCrop, onCancel, fileName }: ImageCropperProps) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [imgSize, setImgSize] = useState({ width: 0, height: 0, naturalWidth: 0, naturalHeight: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const imageRef = useRef<HTMLImageElement>(null);

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    const natW = img.naturalWidth;
    const natH = img.naturalHeight;
    
    // Crop box size is 320x400 (4:5 ratio)
    const ratioW = 320 / natW;
    const ratioH = 400 / natH;
    const coverRatio = Math.max(ratioW, ratioH);
    
    setImgSize({
      width: natW * coverRatio,
      height: natH * coverRatio,
      naturalWidth: natW,
      naturalHeight: natH
    });
    setScale(1);
    setOffset({ x: 0, y: 0 });
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
    setDragStart({ x: e.clientX - offset.x, y: e.clientY - offset.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setOffset({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Touch support for mobile
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    setIsDragging(true);
    const touch = e.touches[0];
    setDragStart({ x: touch.clientX - offset.x, y: touch.clientY - offset.y });
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging || e.touches.length !== 1) return;
    const touch = e.touches[0];
    setOffset({
      x: touch.clientX - dragStart.x,
      y: touch.clientY - dragStart.y
    });
  };

  const handleSave = () => {
    const img = imageRef.current;
    if (!img || imgSize.width === 0) return;

    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 1000;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Calculate crop source coordinates
    const displayedW = imgSize.width * scale;
    const displayedH = imgSize.height * scale;
    
    const baseX = (320 - displayedW) / 2;
    const baseY = (400 - displayedH) / 2;
    
    const left = baseX + offset.x;
    const top = baseY + offset.y;
    
    const cropX = -left;
    const cropY = -top;
    
    const factor = imgSize.naturalWidth / displayedW;
    
    const sx = cropX * factor;
    const sy = cropY * factor;
    const sw = 320 * factor;
    const sh = 400 * factor;

    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, 800, 1000);

    canvas.toBlob((blob) => {
      if (blob) {
        const croppedFile = new File([blob], fileName.replace(/\.[^/.]+$/, "") + "_cropped.jpg", {
          type: 'image/jpeg',
          lastModified: Date.now()
        });
        onCrop(croppedFile);
      }
    }, 'image/jpeg', 0.88);
  };

  // Global mouseup handlers to stop dragging if mouse leaves window
  useEffect(() => {
    const handleGlobalMouseUp = () => setIsDragging(false);
    window.addEventListener('mouseup', handleGlobalMouseUp);
    return () => window.removeEventListener('mouseup', handleGlobalMouseUp);
  }, []);

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)', padding: 16 }}>
      <div style={{ background: 'white', borderRadius: 24, width: '100%', maxWidth: 440, padding: 24, boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        
        {/* Header */}
        <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h3 style={{ fontSize: 18, fontWeight: 700, color: '#111827', margin: 0, fontFamily: 'Georgia, serif' }}>Crop Profile Image</h3>
          <button onClick={onCancel} style={{ border: 'none', background: 'none', cursor: 'pointer', padding: 4, color: '#9CA3AF' }}>
            <X size={20} />
          </button>
        </div>

        {/* Crop Container */}
        <div style={{ width: 320, height: 400, position: 'relative', overflow: 'hidden', borderRadius: 16, background: '#F3F4F6', border: '2px solid rgba(255,106,57,0.2)', boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.06)' }}>
          <img
            ref={imageRef}
            src={imageSrc}
            alt="To Crop"
            onLoad={handleImageLoad}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleMouseUp}
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
              transformOrigin: 'center',
              maxWidth: 'none',
              maxHeight: 'none',
              width: imgSize.width || 'auto',
              height: imgSize.height || 'auto',
              cursor: 'move',
              userSelect: 'none',
              pointerEvents: 'auto'
            }}
          />
          {/* Overlay Helper Guide */}
          <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', border: '2px solid #FF6A39', borderRadius: 16, boxShadow: '0 0 0 9999px rgba(0,0,0,0.45)' }} />
          <div style={{ position: 'absolute', top: 12, left: 12, background: 'rgba(0,0,0,0.6)', padding: '4px 8px', borderRadius: 6, display: 'flex', alignItems: 'center', gap: 4, pointerEvents: 'none' }}>
            <Move size={12} color="white" />
            <span style={{ color: 'white', fontSize: 10, fontWeight: 600 }}>Drag to Pan</span>
          </div>
        </div>

        {/* Zoom Controls */}
        <div style={{ width: '100%', maxWidth: 320, marginTop: 20, display: 'flex', alignItems: 'center', gap: 12 }}>
          <ZoomOut size={16} color="#6B7280" />
          <input
            type="range"
            min="1"
            max="3"
            step="0.01"
            value={scale}
            onChange={(e) => setScale(parseFloat(e.target.value))}
            style={{ flex: 1, accentColor: '#FF6A39', height: 4, borderRadius: 2, outline: 'none' }}
          />
          <ZoomIn size={16} color="#6B7280" />
        </div>

        {/* Actions */}
        <div style={{ width: '100%', display: 'flex', gap: 12, marginTop: 24 }}>
          <button
            onClick={onCancel}
            style={{ flex: 1, border: '1px solid #E5E7EB', borderRadius: 12, padding: '12px', background: 'white', color: '#4B5563', fontWeight: 600, fontSize: 14, cursor: 'pointer' }}
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            style={{ flex: 1, border: 'none', borderRadius: 12, padding: '12px', background: 'linear-gradient(135deg, #581C3F, #FF6A39)', color: 'white', fontWeight: 700, fontSize: 14, cursor: 'pointer', boxShadow: '0 4px 12px rgba(255,106,57,0.3)' }}
          >
            Crop & Apply
          </button>
        </div>

      </div>
    </div>
  );
}
