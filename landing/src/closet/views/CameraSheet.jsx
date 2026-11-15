import { useEffect, useRef, useState } from 'react';
import { Camera, Check, ImagePlus } from 'lucide-react';
import Sheet from '../components/Sheet.jsx';
import { ErrorMessage, useAction } from '../components/Common.jsx';

export default function CameraSheet({ onClose, onCapture, chooseFiles, done }) {
  const video = useRef(null), stream = useRef(null);
  const [ready, setReady] = useState(false), [count, setCount] = useState(0), [cameraError, setCameraError] = useState('');
  const { run, busy, error } = useAction();
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera preview needs a secure connection and a supported browser. You can still choose photos.');
        const next = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1920 } }, audio: false });
        if (!active) return next.getTracks().forEach(track => track.stop());
        stream.current = next; video.current.srcObject = next; await video.current.play(); setReady(true);
      } catch (error) { if (active) setCameraError(error.name === 'NotAllowedError' ? 'Camera access was not allowed. You can choose photos instead.' : error.message || 'This camera could not be opened.'); }
    })();
    return () => { active = false; stream.current?.getTracks().forEach(track => track.stop()); };
  }, []);
  const capture = () => run(async () => {
    const canvas = document.createElement('canvas'); canvas.width = video.current.videoWidth; canvas.height = video.current.videoHeight;
    canvas.getContext('2d').drawImage(video.current, 0, 0);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .92));
    if (!blob) throw new Error('The photo could not be taken. Try again.');
    await onCapture([new File([blob], `Piece ${count + 1}.jpg`, { type: 'image/jpeg' })]); setCount(count + 1);
  });
  return <Sheet title="One piece after another." className="ca-camera-sheet" onClose={onClose}><p className="ca-sheet-paragraph">Photograph one piece at a time. Processing resumes when you finish.</p><div className="ca-camera-preview"><video ref={video} autoPlay muted playsInline aria-label="Camera preview"/>{!ready && <span>{cameraError ? 'Choose photos to continue' : 'Opening the camera…'}</span>}</div><ErrorMessage>{cameraError || error}</ErrorMessage><div className="ca-camera-actions"><button className="ca-secondary-button" onClick={chooseFiles}><ImagePlus size={18}/>Choose photos</button><button className="ca-camera-shutter" aria-label="Take photo" disabled={!ready || busy} onClick={capture}><Camera size={25}/></button><button className="ca-primary-button" onClick={done}>Done{count ? ` · ${count}` : ''}<Check size={18}/></button></div></Sheet>;
}
