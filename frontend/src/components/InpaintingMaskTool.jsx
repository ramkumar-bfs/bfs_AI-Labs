import React, { useState, useRef, useEffect } from 'react';

const InpaintingMaskTool = () => {
  // State management
  const [currentTool, setCurrentTool] = useState('paint');
  const [brushSize, setBrushSize] = useState(30);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const [status, setStatus] = useState('Ready');
  const [isDrawing, setIsDrawing] = useState(false);
  const [isCropping, setIsCropping] = useState(false);
  const [cropStart, setCropStart] = useState({ x: 0, y: 0 });
  const [cropEnd, setCropEnd] = useState({ x: 0, y: 0 });

  // Refs
  const canvasRef = useRef(null);
  const maskCanvasRef = useRef(null);
  const cropOverlayRef = useRef(null);
  const fileInputRef = useRef(null);
  const originalImageRef = useRef(null);
  const canvasWrapperRef = useRef(null);

  // Update status
  const updateStatus = (message) => {
    setStatus(message);
    setTimeout(() => setStatus('Ready'), 3000);
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        originalImageRef.current = img;
        initializeCanvases(img);
        updateStatus('Image loaded successfully');
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const initializeCanvases = (img) => {
    const canvas = canvasRef.current;
    const maskCanvas = maskCanvasRef.current;

    if (!canvas || !maskCanvas) return;

    canvas.width = img.width;
    canvas.height = img.height;
    maskCanvas.width = img.width;
    maskCanvas.height = img.height;

    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);

    const maskCtx = maskCanvas.getContext('2d');
    maskCtx.clearRect(0, 0, maskCanvas.width, maskCanvas.height);

    setImageSize({ width: img.width, height: img.height });
    setImageLoaded(true);
    setZoomLevel(1);
  };

  const getCanvasCoordinates = (e) => {
    const canvas = maskCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
  };

  const handleMouseDown = (e) => {
    const coords = getCanvasCoordinates(e);
    if (currentTool === 'crop') {
      setIsCropping(true);
      setCropStart(coords);
      if (cropOverlayRef.current) cropOverlayRef.current.style.display = 'block';
    } else {
      setIsDrawing(true);
      drawPoint(coords.x, coords.y);
    }
  };

  const handleMouseMove = (e) => {
    const coords = getCanvasCoordinates(e);
    if (isCropping) updateCropOverlay(coords);
    else if (isDrawing) drawPoint(coords.x, coords.y);
  };

  const handleMouseUp = (e) => {
    if (isCropping) {
      const coords = getCanvasCoordinates(e);
      setCropEnd(coords);
      applyCrop(cropStart, coords);
      setIsCropping(false);
      if (cropOverlayRef.current) cropOverlayRef.current.style.display = 'none';
    }
    setIsDrawing(false);
  };

  const drawPoint = (x, y) => {
    const maskCanvas = maskCanvasRef.current;
    if (!maskCanvas) return;
    const ctx = maskCanvas.getContext('2d');
    ctx.beginPath();
    ctx.arc(x, y, brushSize / 2, 0, Math.PI * 2);
    if (currentTool === 'paint') {
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.globalCompositeOperation = 'source-over';
    } else if (currentTool === 'erase') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(255,255,255,1)';
    }
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  };

  const updateCropOverlay = (coords) => {
    const overlay = cropOverlayRef.current;
    const canvas = maskCanvasRef.current;
    if (!overlay || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width / canvas.width;
    const scaleY = rect.height / canvas.height;
    const left = Math.min(cropStart.x, coords.x) * scaleX;
    const top = Math.min(cropStart.y, coords.y) * scaleY;
    const width = Math.abs(coords.x - cropStart.x) * scaleX;
    const height = Math.abs(coords.y - cropStart.y) * scaleY;
    overlay.style.left = left + 'px';
    overlay.style.top = top + 'px';
    overlay.style.width = width + 'px';
    overlay.style.height = height + 'px';
  };

  const applyCrop = (start, end) => {
    const canvas = canvasRef.current;
    const maskCanvas = maskCanvasRef.current;
    if (!canvas || !maskCanvas) return;
    const x = Math.min(start.x, end.x);
    const y = Math.min(start.y, end.y);
    const width = Math.abs(end.x - start.x);
    const height = Math.abs(end.y - start.y);
    if (width < 10 || height < 10) { updateStatus('Crop area too small'); return; }
    const ctx = canvas.getContext('2d');
    const maskCtx = maskCanvas.getContext('2d');
    const croppedImage = ctx.getImageData(x, y, width, height);
    const croppedMask = maskCtx.getImageData(x, y, width, height);
    canvas.width = width; canvas.height = height; maskCanvas.width = width; maskCanvas.height = height;
    ctx.putImageData(croppedImage, 0, 0); maskCtx.putImageData(croppedMask, 0, 0);
    setImageSize({ width, height }); updateStatus('Image cropped successfully');
  };

  const resetMask = () => { const maskCanvas = maskCanvasRef.current; if (!maskCanvas) return; const ctx = maskCanvas.getContext('2d'); ctx.clearRect(0,0,maskCanvas.width,maskCanvas.height); updateStatus('Mask reset'); };
  const clearAll = () => { if (window.confirm('Are you sure you want to clear everything?')) { setImageLoaded(false); setImageSize({ width:0, height:0 }); setZoomLevel(1); originalImageRef.current = null; updateStatus('Cleared'); } };
  const zoomIn = () => { setZoomLevel(prev => Math.min(prev + 0.25, 5)); updateStatus(`Zoom: ${Math.round((zoomLevel + 0.25) * 100)}%`); };
  const zoomOut = () => { setZoomLevel(prev => Math.max(prev - 0.25, 0.25)); updateStatus(`Zoom: ${Math.round((zoomLevel - 0.25) * 100)}%`); };
  const resetZoom = () => { setZoomLevel(1); updateStatus('Zoom: 100%'); };

  const exportImages = () => {
    const canvas = canvasRef.current; const maskCanvas = maskCanvasRef.current; if (!canvas || !maskCanvas) { alert('Please load an image first!'); return; }
    updateStatus('Exporting images...');
    canvas.toBlob((blob)=>{ const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'original_image.png'; document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url); }, 'image/png');
    setTimeout(()=>{
      const exportCanvas = document.createElement('canvas'); exportCanvas.width = maskCanvas.width; exportCanvas.height = maskCanvas.height; const exportCtx = exportCanvas.getContext('2d');
      const maskCtx = maskCanvas.getContext('2d'); const imageData = maskCtx.getImageData(0,0,maskCanvas.width,maskCanvas.height); const data = imageData.data;
      const exportData = exportCtx.createImageData(maskCanvas.width, maskCanvas.height); const exportPixels = exportData.data;
      for (let i=0;i<data.length;i+=4){ if (data[i+3]>0){ exportPixels[i]=255; exportPixels[i+1]=255; exportPixels[i+2]=255; exportPixels[i+3]=255; } else { exportPixels[i]=0; exportPixels[i+1]=0; exportPixels[i+2]=0; exportPixels[i+3]=255; } }
      exportCtx.putImageData(exportData,0,0);
      exportCanvas.toBlob((blob)=>{ const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'mask_image.png'; document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url); updateStatus('Images exported successfully!'); }, 'image/png');
    }, 500);
  };

  useEffect(()=>{
    const handleResize = ()=>{ const canvas = canvasRef.current; const maskCanvas = maskCanvasRef.current; if (!canvas || !maskCanvas || !originalImageRef.current) return; canvas.style.width = originalImageRef.current.width + 'px'; canvas.style.height = originalImageRef.current.height + 'px'; maskCanvas.style.width = originalImageRef.current.width + 'px'; maskCanvas.style.height = originalImageRef.current.height + 'px'; };
    window.addEventListener('resize', handleResize); return ()=>window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div className="i2i-container">
      <div className="i2i-toolbar">
        <input type="file" ref={fileInputRef} onChange={handleImageUpload} accept="image/*" style={{ display: 'none' }} />
        <div className="i2i-tool-group" style={{display: 'flex', gap: 8}}>
          <button className="i2i-button i2i-btn-primary" onClick={() => fileInputRef.current?.click()}>📁 Load Image</button>
        </div>
      </div>

      <div className="i2i-canvas-container">
        {!imageLoaded ? (
          <div className="i2i-placeholder">
            <h2 className="i2i-placeholder-title">No Image Loaded</h2>
            <p className="i2i-placeholder-text">Click "Load Image" to get started</p>
            <button className="i2i-button i2i-btn-primary" onClick={() => fileInputRef.current?.click()}>📁 Choose an Image</button>
          </div>
        ) : (
          <div className="i2i-canvas-scroll-wrapper">
            <div ref={canvasWrapperRef} className="i2i-canvas-wrapper" style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'top left' }}>
              <canvas ref={canvasRef} className="i2i-canvas" />
              <canvas ref={maskCanvasRef} className="i2i-mask-canvas" onMouseDown={handleMouseDown} onMouseMove={handleMouseMove} onMouseUp={handleMouseUp} onMouseLeave={() => setIsDrawing(false)} />
              <div ref={cropOverlayRef} className="i2i-crop-overlay" />
            </div>
          </div>
        )}
      </div>

      <div className="i2i-info-panel">
        <div className="i2i-info-item"><strong>Tool:</strong> <span>{currentTool.charAt(0).toUpperCase() + currentTool.slice(1)}</span></div>
        <div className="i2i-info-item"><strong>Image Size:</strong> <span>{imageLoaded ? `${imageSize.width} × ${imageSize.height}px` : '-'}</span></div>
        <div className="i2i-info-item"><strong>Status:</strong> <span>{status}</span></div>
      </div>
    </div>
  );
};

export default InpaintingMaskTool;
