import { ScanLine } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

const QRScanner = ({ onScan, onClose }) => {
  const [value, setValue] = useState('');
  const [status, setStatus] = useState('starting');
  const [message, setMessage] = useState('Starting camera scanner...');
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const frameRef = useRef(null);
  const scanLockedRef = useRef(false);
  const onScanRef = useRef(onScan);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onScanRef.current = onScan;
    onCloseRef.current = onClose;
  }, [onClose, onScan]);

  useEffect(() => {
    let cancelled = false;

    const stopCamera = () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };

    const startCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia || !('BarcodeDetector' in window)) {
        setStatus('manual');
        setMessage('Camera scanning is unavailable in this browser. Use Chrome or Edge, or enter the QR code below.');
        return;
      }

      try {
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false
        });

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setStatus('camera');
        setMessage('Point the camera at the seller QR.');

        const scanFrame = async () => {
          if (cancelled || !videoRef.current) return;
          try {
            if (videoRef.current.readyState >= 2) {
              const codes = await detector.detect(videoRef.current);
              const rawValue = codes?.[0]?.rawValue?.trim();
              if (rawValue && !scanLockedRef.current) {
                scanLockedRef.current = true;
                stopCamera();
                onScanRef.current(rawValue);
                onCloseRef.current();
                return;
              }
            }
          } catch (error) {
            setStatus('manual');
            setMessage('Camera scanning stopped. Enter the QR code below.');
            stopCamera();
            return;
          }
          frameRef.current = requestAnimationFrame(scanFrame);
        };

        frameRef.current = requestAnimationFrame(scanFrame);
      } catch (error) {
        setStatus('manual');
        setMessage('Camera permission was blocked or unavailable. Enter the QR code below.');
        stopCamera();
      }
    };

    startCamera();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, []);

  const submitManualHash = (event) => {
    event.preventDefault();
    const hash = value.trim();
    if (!hash || scanLockedRef.current) return;
    scanLockedRef.current = true;
    onScanRef.current(hash);
    onCloseRef.current();
  };

  return (
    <div className="modal-backdrop">
      <form className="modal compact" onSubmit={submitManualHash}>
        <div className="modal-heading">
          <h2>Confirm QR</h2>
          <button type="button" className="icon-ghost" onClick={onClose}>Close</button>
        </div>
        <div className={`scanner-frame ${status === 'camera' ? 'active' : ''}`}>
          <video ref={videoRef} className="scanner-video" muted playsInline />
          {status !== 'camera' && (
            <div className="scanner-placeholder">
              <ScanLine size={42} />
              <span>{status === 'starting' ? 'Opening camera...' : 'Manual QR confirmation'}</span>
            </div>
          )}
          {status === 'camera' && <span className="scanner-reticle" aria-hidden="true" />}
        </div>
        <p className="scanner-status">{message}</p>
        <input value={value} onChange={(event) => setValue(event.target.value)} placeholder="Enter QR code" />
        <button className="primary-button" type="submit" disabled={!value.trim()}>Confirm QR</button>
      </form>
    </div>
  );
};

export default QRScanner;
