import { useEffect, useRef, useState } from 'react';
import { Camera, Check, ImagePlus } from 'lucide-react';
import Sheet from '../components/Sheet.jsx';
import { ErrorMessage, useAction } from '../components/Common.jsx';

export default function CameraSheet({ onClose, onCapture, chooseFiles, done }) {
  const video = useRef(null);
  const [ready, setReady] = useState(false), [count, setCount] = useState(0), [cameraError, setCameraError] = useState('');
  const { run, busy, error } = useAction();
  useEffect(() => {
    let active = true, stream;
    const stop = () => stream?.getTracks().forEach(track => track.stop());
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera preview needs a secure connection and a supported browser. You can still choose photos.');
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1920 } }, audio: false });
        if (!active) return stop();
        video.current.srcObject = stream;
        await video.current.play();
        if (active) setReady(true);
      } catch (error) {
        stop();
        if (active) setCameraError(error.name === 'NotAllowedError' ? 'Camera access was not allowed. You can choose photos instead.' : error.message || 'This camera could not be opened.');
      }
    })();
    return () => { active = false; stop(); };
  }, []);
  const capture = () => run(async () => {
    const frame = video.current;
    // Match the centered, cover-sized preview at the current orientation.
    const scale = Math.max(frame.clientWidth / frame.videoWidth, frame.clientHeight / frame.videoHeight);
    const width = Math.round(frame.clientWidth / scale), height = Math.round(frame.clientHeight / scale);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d').drawImage(frame, (frame.videoWidth - width) / 2, (frame.videoHeight - height) / 2, width, height, 0, 0, width, height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .92));
    if (!blob) throw new Error('The photo could not be taken. Try again.');
    await onCapture([new File([blob], `Piece ${count + 1}.jpg`, { type: 'image/jpeg' })]);
    setCount(value => value + 1);
  });
  return <Sheet title="Take photos" className="ca-camera-sheet" onClose={onClose}>
    <div className="ca-camera-preview">
      <video ref={video} autoPlay muted playsInline aria-label="Camera preview"/>
      {!ready && <span>{cameraError ? 'Choose photos to continue' : 'Opening the camera…'}</span>}
    </div>
    <ErrorMessage>{cameraError || error}</ErrorMessage>
    <div className="ca-camera-actions">
      <button className="ca-secondary-button" onClick={chooseFiles} disabled={busy}><ImagePlus size={18}/>Choose photos</button>
      <button className="ca-camera-shutter" aria-label="Take photo" disabled={!ready || busy} onClick={capture}><Camera size={25}/></button>
      <button className="ca-primary-button" onClick={done} disabled={busy}>Done{count ? ` · ${count}` : ''}<Check size={18}/></button>
    </div>
  </Sheet>;
}
