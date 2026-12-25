'use client';
import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Printer, X } from 'lucide-react';

type Props = {
  student: { student_id: string; full_name: string; grade: string | null; section: string | null; photo_url?: string | null };
  onClose: () => void;
};

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous'; // keeps the canvas exportable
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** Draws a portrait ID card (638 x 1011 px is CR80 size at 300 dpi). */
async function drawCard(s: Props['student']) {
  const canvas = document.createElement('canvas');
  canvas.width = 638;
  canvas.height = 1011;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 638, 1011);
  ctx.fillStyle = '#0b2c5f';
  ctx.fillRect(0, 0, 638, 110);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px Arial, sans-serif';
  ctx.fillText('STUDENT ID', 319, 70);

  const photo = s.photo_url ? await loadImage(s.photo_url).catch(() => null) : null;
  const [x, y, w, h] = [189, 140, 260, 300];
  if (photo) {
    const scale = Math.max(w / photo.width, h / photo.height);
    const sw = w / scale;
    const sh = h / scale;
    ctx.drawImage(photo, (photo.width - sw) / 2, (photo.height - sh) / 2, sw, sh, x, y, w, h);
  } else {
    ctx.fillStyle = '#e8f0fd';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#4f6894';
    ctx.font = '28px Arial, sans-serif';
    ctx.fillText('No photo', 319, 300);
  }

  ctx.fillStyle = '#0b2c5f';
  ctx.font = 'bold 40px Arial, sans-serif';
  ctx.fillText(s.full_name, 319, 500, 590);
  ctx.font = '28px Arial, sans-serif';
  ctx.fillText([s.grade, s.section].filter(Boolean).join(' - '), 319, 545, 590);

  const qr = document.createElement('canvas');
  await QRCode.toCanvas(qr, s.student_id, { width: 360, margin: 2, errorCorrectionLevel: 'M' });
  ctx.drawImage(qr, 139, 570, 360, 360);
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.fillText(s.student_id, 319, 975, 590);
  return canvas.toDataURL('image/png');
}

export default function StudentIdCard({ student, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    let live = true;
    drawCard(student)
      .then((u) => { if (live) setUrl(u); })
      .catch(() => { if (live) setError('The ID card could not be created. Close this and try again.'); });
    return () => { live = false; };
  }, [student]);

  function print() {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;width:0;height:0;border:0';
    frame.onload = () => {
      const win = frame.contentWindow!;
      win.onafterprint = () => frame.remove();
      win.focus();
      win.print();
    };
    frame.srcdoc = `<style>@page{margin:10mm}body{margin:0}img{width:54mm;height:85.6mm}</style><img src="${url}" alt="">`;
    document.body.appendChild(frame);
  }

  return (
    <dialog ref={dialog} className="sm-id-dialog" aria-label={`Student ID for ${student.full_name}`} onClose={onClose}>
      <div className="sm-id-actions">
        <button type="button" className="sm-edit" onClick={() => dialog.current?.close()}>
          <X size={14} aria-hidden="true" /> Close
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {!url && !error && <p role="status">Creating the ID card…</p>}
      {url && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={`ID card with QR code for ${student.student_id}`} />
          <div className="sm-id-actions">
            <a className="sm-edit" href={url} download={`student-id-${student.student_id.replace(/[^\w-]/g, '_')}.png`}>
              <Download size={14} aria-hidden="true" /> Download PNG
            </a>
            <button type="button" className="sm-edit" onClick={print}>
              <Printer size={14} aria-hidden="true" /> Print
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
