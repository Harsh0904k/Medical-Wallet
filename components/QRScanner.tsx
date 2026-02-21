
import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { ICONS } from '../constants';

interface QRScannerProps {
  onScan: (data: string) => void;
  onClose: () => void;
}

const QRScanner: React.FC<QRScannerProps> = ({ onScan, onClose }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let animationId: number;

    const startCamera = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' }
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.setAttribute('playsinline', 'true');
          videoRef.current.play();
          setIsReady(true);
          requestAnimationFrame(tick);
        }
      } catch (err) {
        setError('Camera access denied or not available.');
        console.error(err);
      }
    };

    const tick = () => {
      if (videoRef.current && videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA) {
        const canvas = canvasRef.current;
        const video = videoRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            canvas.height = video.videoHeight;
            canvas.width = video.videoWidth;
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imageData.data, imageData.width, imageData.height, {
              inversionAttempts: 'dontInvert',
            });

            if (code) {
              onScan(code.data);
              return; // Stop scanning once found
            }
          }
        }
      }
      animationId = requestAnimationFrame(tick);
    };

    startCamera();

    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
      cancelAnimationFrame(animationId);
    };
  }, [onScan]);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900 flex flex-col items-center justify-center p-6 sm:p-10 animate-in fade-in zoom-in duration-300">
      <div className="max-w-md w-full relative">
        <button 
          onClick={onClose}
          className="absolute -top-12 right-0 text-white/60 hover:text-white flex items-center gap-2 text-sm font-bold uppercase tracking-widest transition-colors"
        >
          Close Scanner
        </button>

        <div className="relative aspect-square w-full bg-black rounded-[2.5rem] overflow-hidden border-4 border-slate-800 shadow-2xl ring-4 ring-blue-500/20">
          {!isReady && !error && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 space-y-4">
              <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
              <p className="text-xs font-bold uppercase tracking-widest">Initializing Lens...</p>
            </div>
          )}

          {error && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-rose-400 p-8 text-center space-y-4">
              {ICONS.Error}
              <p className="font-bold">{error}</p>
              <button 
                onClick={onClose}
                className="px-6 py-2 bg-slate-800 text-white rounded-xl text-xs font-bold"
              >
                Dismiss
              </button>
            </div>
          )}

          <video 
            ref={videoRef} 
            className="w-full h-full object-cover"
          />
          <canvas ref={canvasRef} className="hidden" />

          {/* Scanning Overlay */}
          <div className="absolute inset-0 pointer-events-none">
             <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-4/5 h-4/5 border-2 border-dashed border-blue-400/50 rounded-3xl"></div>
             <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.8)] animate-scan-line"></div>
          </div>
        </div>

        <div className="mt-8 text-center space-y-2">
           <h3 className="text-xl font-bold text-white tracking-tight">Scan Patient QR</h3>
           <p className="text-slate-400 text-sm">Align the patient's MedWallet QR code within the frame to establish a FHIR session.</p>
        </div>
      </div>

      <style>{`
        @keyframes scan-line {
          0% { top: 10%; opacity: 0; }
          10% { opacity: 1; }
          90% { opacity: 1; }
          100% { top: 90%; opacity: 0; }
        }
        .animate-scan-line {
          animation: scan-line 2s linear infinite;
        }
      `}</style>
    </div>
  );
};

export default QRScanner;
