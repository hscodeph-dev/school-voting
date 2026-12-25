'use client';
import { useEffect, useRef, useState } from 'react';
import { ScanQrCode, X } from 'lucide-react';
import './qr-scanner.css';

/** Accepts a QR code holding the Student ID as plain text, JSON ({"studentId": …}) or a link (?studentId=…). */
export function readStudentId(raw: string): string | null {
  let value = raw.trim();
  try {
    if (value.startsWith('{')) {
      const o = JSON.parse(value);
      value = String(o.studentId ?? o.student_id ?? '');
    } else if (/^https?:\/\//i.test(value)) {
      const q = new URL(value).searchParams;
      value = q.get('studentId') ?? q.get('student_id') ?? '';
    }
  } catch { return null; }
  value = value.trim();
  return value.length >= 3 && value.length <= 60 && !/[\r\n]/.test(value) ? value : null;
}

function cameraProblem(e: unknown) {
  const name = e instanceof DOMException ? e.name : '';
  if (name === 'NotAllowedError') return 'Camera access was blocked. Allow the camera in your browser settings, or type your Student ID instead.';
  if (name === 'NotFoundError') return 'No camera was found on this device. Type your Student ID instead.';
  if (name === 'NotReadableError') return 'The camera is being used by another app. Close it and try again.';
  return 'The camera could not be started. Type your Student ID instead.';
}

function Camera({ onFound }: { onFound: (id: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const found = useRef(onFound);
  const [message, setMessage] = useState('Starting the camera…');
  useEffect(() => { found.current = onFound; }, [onFound]);

  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | null = null;
    let timer = 0;
    const stop = () => { stopped = true; window.clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); };

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setMessage('This browser cannot open the camera here. Use a secure (https) link, or type your Student ID.');
        return;
      }
      try {
        const { default: jsQR } = await import('jsqr');
        const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        const el = video.current;
        if (stopped || !el) { media.getTracks().forEach((t) => t.stop()); return; }
        stream = media;
        el.srcObject = media;
        await el.play();
        setMessage('Hold the QR code on your Student ID inside the frame.');
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const scan = () => {
          if (stopped || !ctx) return;
          if (el.videoWidth) {
            const scale = Math.min(1, 800 / el.videoWidth);
            canvas.width = Math.round(el.videoWidth * scale);
            canvas.height = Math.round(el.videoHeight * scale);
            ctx.drawImage(el, 0, 0, canvas.width, canvas.height);
            const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(frame.data, frame.width, frame.height);
            if (code?.data) {
              const id = readStudentId(code.data);
              if (id) { stop(); found.current(id); return; }
              setMessage('That QR code does not contain a Student ID. Try the one on your school ID.');
            }
          }
          timer = window.setTimeout(scan, 150);
        };
        scan();
      } catch (e) {
        if (!stopped) setMessage(cameraProblem(e));
        stream?.getTracks().forEach((t) => t.stop());
      }
    })();
    return stop;
  }, []);

  return (
    <>
      <div className="qrs-view"><video ref={video} muted playsInline aria-label="Camera preview" /><i aria-hidden="true" /></div>
      <p className="qrs-msg" role="status">{message}</p>
    </>
  );
}

export default function QrScanButton({ className, iconSize = 18, onScan }: { className: string; iconSize?: number; onScan: (studentId: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => { if (open && !dialog.current?.open) dialog.current?.showModal(); }, [open]);
  const close = () => dialog.current?.close();

  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        <ScanQrCode size={iconSize} /> Scan Student ID (QR Code)
      </button>
      {open && (
        <dialog ref={dialog} className="qrs-dialog" aria-label="Scan Student ID" onClose={() => setOpen(false)}>
          <div className="qrs-head">
            <strong>Scan your Student ID</strong>
            <button type="button" className="qrs-x" aria-label="Close camera" onClick={close}><X size={20} /></button>
          </div>
          <Camera onFound={(id) => { close(); setOpen(false); onScan(id); }} />
        </dialog>
      )}
    </>
  );
}
