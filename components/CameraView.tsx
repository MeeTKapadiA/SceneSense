import React, { useRef, useEffect, useState, forwardRef, useImperativeHandle } from 'react';
import { THEME } from '../constants';

export interface CameraHandle {
  captureFrame: () => string | null;
}

const CameraView = forwardRef<CameraHandle, {}>((props, ref) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [streamError, setStreamError] = useState<string | null>(null);

  useImperativeHandle(ref, () => ({
    captureFrame: () => {
      if (!videoRef.current || !canvasRef.current) return null;
      
      const video = videoRef.current;
      const canvas = canvasRef.current;
      
      // Set canvas dimensions to match video
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      
      // Get data URL (JPEG for compression)
      const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
      // Remove the prefix to get raw base64
      return dataUrl.split(',')[1]; 
    }
  }));

  useEffect(() => {
    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'environment', // Prefer back camera
            width: { ideal: 1920 },
            height: { ideal: 1080 }
          }
        });

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        console.error("Camera Access Error:", err);
        setStreamError("Camera access denied or unavailable.");
      }
    };

    startCamera();

    return () => {
      // Cleanup stream tracks
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  if (streamError) {
    return (
      <div className={`w-full h-full flex items-center justify-center ${THEME.bg} ${THEME.text} p-6 text-center`}>
        <p className="text-3xl font-bold border-4 border-red-500 p-4">
          ERROR: {streamError}
        </p>
      </div>
    );
  }

  return (
    <div className={`relative w-full h-full overflow-hidden ${THEME.bg}`}>
      {/* Hidden Canvas for Capture */}
      <canvas ref={canvasRef} className="hidden" />
      
      {/* Live Video Feed */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className={`w-full h-full object-cover ${THEME.borderThick} ${THEME.border}`}
        style={{ transform: 'scaleX(1)' }} // Don't mirror back camera
      />
      
      {/* Decorative Crosshair Overlay for "High Tech" feel and centering help */}
      <div className="absolute inset-0 pointer-events-none flex items-center justify-center opacity-50">
         <div className={`w-12 h-1 ${THEME.bg} bg-[#DFFF00]`}></div>
         <div className={`h-12 w-1 ${THEME.bg} bg-[#DFFF00] absolute`}></div>
      </div>
    </div>
  );
});

CameraView.displayName = 'CameraView';
export default CameraView;
