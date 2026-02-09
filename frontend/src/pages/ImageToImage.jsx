import React, { useState, useRef, useEffect } from 'react';

const ImageToImage = () => {
  const [outputImageSrc, setOutputImageSrc] = useState(null);
  const [positivePrompt, setPositivePrompt] = useState('');
  const [negativePrompt, setNegativePrompt] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [inputImageSrc, setInputImageSrc] = useState(null);
  const [maskImageSrc, setMaskImageSrc] = useState(null);

  // Inpainting tool state
  const [currentTool, setCurrentTool] = useState('paint');
  const [brushSize, setBrushSize] = useState(30);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const [status, setStatus] = useState('Ready');
  const [isDrawing, setIsDrawing] = useState(false);
  const [isCropping, setIsCropping] = useState(false);
  const [cropStart, setCropStart] = useState({ x: 0, y: 0 });
  const [isGenerating, setIsGenerating] = useState(false);

  // Refs for inpainting tool
  const canvasRef = useRef(null);
  const maskCanvasRef = useRef(null);
  const cropOverlayRef = useRef(null);
  const fileInputRef = useRef(null);
  const originalImageRef = useRef(null);

  // Update status with auto-clear
  const updateStatus = (message) => {
    setStatus(message);
    setTimeout(() => setStatus('Ready'), 3000);
  };

  // Handle image upload
  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    console.log('File selected:', file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = (event && (event.target && event.target.result)) || (event && event.currentTarget && event.currentTarget.result) || null;
      if (!dataUrl) {
        console.error('No data URL from FileReader');
        updateStatus('Failed to read image');
        return;
      }

      // Do NOT set the outside preview yet — only set preview when user applies changes

      const img = new Image();
      img.onload = () => {
        console.log('Image loaded:', img.width, 'x', img.height);
        originalImageRef.current = img;
        // Ensure canvases are rendered (they are conditionally rendered when imageLoaded is true)
        setImageLoaded(true);
        // Initialize canvases on next tick so refs are available after render
        setTimeout(() => {
          initializeCanvases(img);
        }, 0);
        updateStatus('Image loaded successfully');
        // Clear file input after successful load so same file can be re-selected later
        try {
          if (fileInputRef.current) fileInputRef.current.value = '';
        } catch (err) {
          // ignore
        }
      };
      img.onerror = () => {
        console.error('Failed to load image');
        updateStatus('Failed to load image');
        try {
          if (fileInputRef.current) fileInputRef.current.value = '';
        } catch (err) {}
      };
      img.src = dataUrl;
    };
    reader.onerror = () => {
      console.error('Failed to read file');
      updateStatus('Failed to read file');
    };
    reader.readAsDataURL(file);
    // Reset the file input so selecting the same file again will trigger onChange
    try {
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      // ignore
    }
  };

  // Initialize canvases
  const initializeCanvases = (img) => {
    const canvas = canvasRef.current;
    const maskCanvas = maskCanvasRef.current;

    if (!canvas || !maskCanvas) {
      console.error('Canvas refs not available');
      return;
    }

    console.log('Initializing canvases with image:', img.width, 'x', img.height);

    // Get the canvas container dimensions
    const canvasContainer = document.querySelector('.i2i-canvas-frame') || 
                           canvas.parentElement || 
                           canvas.parentNode;
    
    // Calculate available space (accounting for modal padding and toolbars)
    const modalEl = document.querySelector('.i2i-modal-content');
    const availableWidth = canvasContainer ? canvasContainer.clientWidth : 800;
    const availableHeight = canvasContainer ? canvasContainer.clientHeight : 600;

    console.log('Available space:', availableWidth, 'x', availableHeight);

    // Calculate scale to fit the image within available space while maintaining aspect ratio
    const scaleToFitWidth = availableWidth / img.width;
    const scaleToFitHeight = availableHeight / img.height;
    const scale = Math.min(scaleToFitWidth, scaleToFitHeight, 3); // Cap at 3x to avoid excessive scaling

    // Calculate display dimensions
    const displayWidth = Math.round(img.width * scale);
    const displayHeight = Math.round(img.height * scale);

    console.log('Display dimensions:', displayWidth, 'x', displayHeight, 'scale:', scale);

    // Set canvas pixel dimensions (for crisp rendering)
    const deviceRatio = window.devicePixelRatio || 1;
    canvas.width = Math.round(img.width * deviceRatio);
    canvas.height = Math.round(img.height * deviceRatio);
    maskCanvas.width = canvas.width;
    maskCanvas.height = canvas.height;

    // Set canvas display dimensions
    canvas.style.width = displayWidth + 'px';
    canvas.style.height = displayHeight + 'px';
    maskCanvas.style.width = displayWidth + 'px';
    maskCanvas.style.height = displayHeight + 'px';

    // Ensure mask canvas overlays main canvas and receives events
    maskCanvas.style.position = 'absolute';
    maskCanvas.style.top = '0';
    maskCanvas.style.left = '0';
    maskCanvas.style.zIndex = '2';
    canvas.style.zIndex = '1';

    // Draw image on main canvas (scaled to fit canvas pixel dimensions)
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    // Clear mask canvas with transparent background
    const maskCtx = maskCanvas.getContext('2d');
    maskCtx.clearRect(0, 0, maskCanvas.width, maskCanvas.height);

    console.log('Canvases initialized successfully');

    // Update state
    setImageSize({ width: img.width, height: img.height });
    setImageLoaded(true);
    setZoomLevel(1);
  };

  // Get canvas coordinates
  const getCanvasCoordinates = (e) => {
    const canvas = maskCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  };

  // Mouse handlers
  const handleMouseDown = (e) => {
    const coords = getCanvasCoordinates(e);

    if (currentTool === 'crop') {
      setIsCropping(true);
      setCropStart(coords);
      if (cropOverlayRef.current) {
        cropOverlayRef.current.style.display = 'block';
      }
    } else {
      setIsDrawing(true);
      drawPoint(coords.x, coords.y);
    }
  };

  const handleMouseMove = (e) => {
    const coords = getCanvasCoordinates(e);

    if (isCropping) {
      updateCropOverlay(coords);
    } else if (isDrawing) {
      drawPoint(coords.x, coords.y);
    }
  };

  const handleMouseUp = (e) => {
    if (isCropping) {
      const coords = getCanvasCoordinates(e);
      applyCrop(cropStart, coords);
      setIsCropping(false);
      if (cropOverlayRef.current) {
        cropOverlayRef.current.style.display = 'none';
      }
    }
    setIsDrawing(false);
  };

  // Draw point on mask
  const drawPoint = (x, y) => {
    const maskCanvas = maskCanvasRef.current;
    if (!maskCanvas) {
      console.error('Mask canvas not available');
      return;
    }

    const ctx = maskCanvas.getContext('2d');
    ctx.beginPath();
    ctx.arc(x, y, brushSize / 2, 0, Math.PI * 2);

    if (currentTool === 'paint') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.globalCompositeOperation = 'source-over';
    } else if (currentTool === 'erase') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(255, 255, 255, 1)';
    }

    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  };

  // Update crop overlay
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

  // Apply crop
  const applyCrop = (start, end) => {
    const canvas = canvasRef.current;
    const maskCanvas = maskCanvasRef.current;
    if (!canvas || !maskCanvas) return;

    const x = Math.min(start.x, end.x);
    const y = Math.min(start.y, end.y);
    const width = Math.abs(end.x - start.x);
    const height = Math.abs(end.y - start.y);

    if (width < 10 || height < 10) {
      updateStatus('Crop area too small');
      return;
    }

    const ctx = canvas.getContext('2d');
    const maskCtx = maskCanvas.getContext('2d');

    const croppedImage = ctx.getImageData(x, y, width, height);
    const croppedMask = maskCtx.getImageData(x, y, width, height);

    canvas.width = width;
    canvas.height = height;
    maskCanvas.width = width;
    maskCanvas.height = height;

    ctx.putImageData(croppedImage, 0, 0);
    maskCtx.putImageData(croppedMask, 0, 0);

    setImageSize({ width, height });
    updateStatus('Image cropped successfully');
  };

  // Reset mask
  const resetMask = () => {
    const maskCanvas = maskCanvasRef.current;
    if (!maskCanvas) return;

    const ctx = maskCanvas.getContext('2d');
    ctx.clearRect(0, 0, maskCanvas.width, maskCanvas.height);
    updateStatus('Mask reset');
  };

  // Clear all
  const clearAll = () => {
    if (window.confirm('Are you sure you want to clear everything?')) {
      setImageLoaded(false);
      setImageSize({ width: 0, height: 0 });
      setZoomLevel(1);
      originalImageRef.current = null;
      updateStatus('Cleared');
    }
  };

  // Zoom functions
  const zoomIn = () => {
    setZoomLevel(prev => Math.min(prev + 0.25, 5));
    updateStatus(`Zoom: ${Math.round((zoomLevel + 0.25) * 100)}%`);
  };

  const zoomOut = () => {
    setZoomLevel(prev => Math.max(prev - 0.25, 0.25));
    updateStatus(`Zoom: ${Math.round((zoomLevel - 0.25) * 100)}%`);
  };

  const resetZoom = () => {
    setZoomLevel(1);
    updateStatus('Zoom: 100%');
  };

  // Reset inpainting state when modal opens
  useEffect(() => {
    if (showModal && inputImageSrc && !imageLoaded) {
      // If we have a saved input image, reload it
      const img = new Image();
      img.onload = () => {
        originalImageRef.current = img;
        initializeCanvases(img);
      };
      img.src = inputImageSrc;
    }
  }, [showModal]);

  // Apply changes and close modal
  const handleApplyAndClose = () => {
    const canvas = canvasRef.current;
    const maskCanvas = maskCanvasRef.current;

    if (!canvas || !maskCanvas) {
      alert('Please load an image first!');
      return;
    }

    // Get the original image as data URL
    // Create a composite preview that overlays the mask on the image so the input preview
    // clearly shows the task (painted areas). We create a temporary canvas for export.
    const combinedCanvas = document.createElement('canvas');
    combinedCanvas.width = canvas.width;
    combinedCanvas.height = canvas.height;
    const combinedCtx = combinedCanvas.getContext('2d');

    // Draw the image first
    combinedCtx.drawImage(canvas, 0, 0);

    // Composite mask as a semi-transparent red overlay so the original image remains visible
    try {
      const tmp = document.createElement('canvas');
      tmp.width = maskCanvas.width;
      tmp.height = maskCanvas.height;
      const tmpCtx = tmp.getContext('2d');

      // Draw mask onto temporary canvas
      tmpCtx.drawImage(maskCanvas, 0, 0);

      // Use source-in to keep only mask pixels, then fill with red semi-transparent color
      tmpCtx.globalCompositeOperation = 'source-in';
      tmpCtx.fillStyle = 'rgba(255,0,0,0.45)';
      tmpCtx.fillRect(0, 0, tmp.width, tmp.height);
      tmpCtx.globalCompositeOperation = 'source-over';

      // Draw the colored mask overlay onto the combined canvas
      combinedCtx.drawImage(tmp, 0, 0);
    } catch (err) {
      console.warn('Failed to composite mask overlay:', err);
    }

    const inputImage = combinedCanvas.toDataURL('image/png');
    setInputImageSrc(inputImage);

    // Get the mask as data URL (convert to black/white)
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = maskCanvas.width;
    exportCanvas.height = maskCanvas.height;
    const exportCtx = exportCanvas.getContext('2d');

    const maskCtx = maskCanvas.getContext('2d');
    const imageData = maskCtx.getImageData(0, 0, maskCanvas.width, maskCanvas.height);
    const data = imageData.data;

    const exportData = exportCtx.createImageData(maskCanvas.width, maskCanvas.height);
    const exportPixels = exportData.data;

    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] > 0) {
        exportPixels[i] = 255;
        exportPixels[i + 1] = 255;
        exportPixels[i + 2] = 255;
        exportPixels[i + 3] = 255;
      } else {
        exportPixels[i] = 0;
        exportPixels[i + 1] = 0;
        exportPixels[i + 2] = 0;
        exportPixels[i + 3] = 255;
      }
    }

    exportCtx.putImageData(exportData, 0, 0);
    const maskImage = exportCanvas.toDataURL('image/png');
    setMaskImageSrc(maskImage);

    updateStatus('Images saved successfully!');
    setTimeout(() => {
      setShowModal(false);
    }, 500);
  };

  const handleGenerate = () => {
    if (isGenerating) return;
    setIsGenerating(true);
    setStatus('Generating...');
    // TODO: replace with real generation API call
    setTimeout(() => {
      setIsGenerating(false);
      setStatus('Ready');
    }, 1500);
  };

  return (
    <div className="image-generation-page i2i-container">
      <h1>Image To Image</h1>

      <div className="image-generation-layout">
        <div className="generation-controls">
          <div 
            className="i2i-inpaint-box" 
            title="Click to load and edit image"
            onClick={() => setShowModal(true)}
          >
            {inputImageSrc ? (
              <img
                src={inputImageSrc}
                alt="Input preview"
                className="i2i-input-preview"
              />
            ) : (
              <div className="i2i-inpaint-title">Click to Load Input</div>
            )}
          </div>

          <div className="prompt-section i2i-prompts">
            <div>
              <label className="i2i-label">Positive Prompt</label>
              <textarea 
                className="prompt-textarea i2i-textarea" 
                value={positivePrompt} 
                onChange={(e) => setPositivePrompt(e.target.value)} 
                placeholder="Describe what to add or keep..." 
              />
            </div>

            <div>
              <label className="i2i-label">Negative Prompt</label>
              <textarea 
                className="prompt-textarea i2i-textarea" 
                value={negativePrompt} 
                onChange={(e) => setNegativePrompt(e.target.value)} 
                placeholder="Describe what to avoid..." 
              />
            </div>

            <div className="generate-wrapper">
              <button
                className="generate-button"
                onClick={handleGenerate}
                disabled={isGenerating}
              >
                {isGenerating ? 'Generating...' : 'Generate'}
              </button>
            </div>
          </div>
        </div>

        <div className="generated-image-container i2i-right-panel">
          {outputImageSrc ? (
            <>
              <img 
                src={outputImageSrc} 
                alt="output preview" 
                className="generated-image i2i-output-image" 
              />
              <p className="image-label">Output Preview</p>
            </>
          ) : (
            <div className="image-placeholder i2i-placeholder">
              No output image available
            </div>
          )}
        </div>
      </div>

      {/* Modal for Inpainting Tool */}
      {showModal && (
        <div className="i2i-modal" onClick={() => setShowModal(false)}>
          <div 
            className="i2i-modal-content i2i-modal-inner" 
            onClick={(e) => e.stopPropagation()}
          >
            <button 
              className="i2i-modal-close" 
              onClick={() => setShowModal(false)}
              aria-label="Close"
            >
              ✕
            </button>

            

            <div className="i2i-toolbar">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleImageUpload}
                accept="image/*"
                className="hidden-file-input"
              />

              <div className="i2i-tool-group">
                <button
                  className="i2i-button btn-primary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  📁 Load Image
                </button>
              </div>

              <div className="i2i-divider" />

              <div className="i2i-tool-group">
                <label className="i2i-label">Tool:</label>
                <button
                  className={`i2i-button btn-tool ${currentTool === 'paint' ? 'active' : ''}`}
                  onClick={() => setCurrentTool('paint')}
                >
                  🖌️ Paint
                </button>
                <button
                  className={`i2i-button btn-tool ${currentTool === 'erase' ? 'active' : ''}`}
                  onClick={() => setCurrentTool('erase')}
                >
                  🧹 Erase
                </button>
                <button
                  className={`i2i-button btn-tool ${currentTool === 'crop' ? 'active' : ''}`}
                  onClick={() => setCurrentTool('crop')}
                >
                  ✂️ Crop
                </button>
              </div>

              <div className="i2i-divider" />

              <div className="i2i-tool-group">
                <label className="i2i-label">Brush Size:</label>
                <input
                  type="range"
                  min="5"
                  max="100"
                  value={brushSize}
                  onChange={(e) => setBrushSize(parseInt(e.target.value))}
                  className="i2i-range-input"
                />
                <span className="i2i-size-display">{brushSize}px</span>
              </div>

              <div className="i2i-divider" />

              <div className="i2i-tool-group">
                <label className="i2i-label">Zoom:</label>
                <button className="i2i-button btn-tool" onClick={zoomOut}>
                  🔍−
                </button>
                <span className="i2i-zoom-display">{Math.round(zoomLevel * 100)}%</span>
                <button className="i2i-button btn-tool" onClick={zoomIn}>
                  🔍+
                </button>
                <button className="i2i-button btn-tool" onClick={resetZoom}>
                  ⭕ Reset
                </button>
              </div>

              <div className="i2i-divider" />

              <div className="i2i-tool-group">
                <button className="i2i-button btn-secondary" onClick={resetMask}>
                  🔄 Reset Mask
                </button>
                <button className="i2i-button btn-danger" onClick={clearAll}>
                  🗑️ Clear All
                </button>
              </div>

              <div className="i2i-divider" />

              <div className="i2i-tool-group">
                <button 
                  className="i2i-button btn-success" 
                  onClick={handleApplyAndClose}
                  disabled={!imageLoaded}
                >
                  ✓ Apply & Close
                </button>
              </div>
            </div>

            <div className="i2i-canvas-container">
              {!imageLoaded ? (
                <div className="image-placeholder">
                  <h2 className="image-placeholder-title">No Image Loaded</h2>
                  <p className="image-placeholder-text">Click "Load Image" to get started</p>
                  
                </div>
              ) : (
                <div className="i2i-canvas-scroll">
                  <div className="i2i-canvas-frame">
                    <div
                      style={{
                        position: 'relative',
                        display: 'inline-block',
                        transform: `scale(${zoomLevel})`,
                        transformOrigin: 'center',
                        transition: 'transform 0.2s ease'
                      }}
                    >
                      <canvas
                        ref={canvasRef}
                        className="i2i-canvas"
                      />
                      <canvas
                        ref={maskCanvasRef}
                        className="i2i-mask-canvas"
                        onMouseDown={handleMouseDown}
                        onMouseMove={handleMouseMove}
                        onMouseUp={handleMouseUp}
                        onMouseLeave={() => setIsDrawing(false)}
                      />
                      <div ref={cropOverlayRef} className="i2i-crop-overlay" />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="i2i-info-panel">
              <div className="i2i-info-item">
                <strong>Tool:</strong> <span>{currentTool.charAt(0).toUpperCase() + currentTool.slice(1)}</span>
              </div>
              <div className="i2i-info-item">
                <strong>Image Size:</strong>{' '}
                <span>
                  {imageLoaded ? `${imageSize.width} × ${imageSize.height}px` : '-'}
                </span>
              </div>
              <div className="i2i-info-item">
                <strong>Status:</strong> <span>{status}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ImageToImage;
