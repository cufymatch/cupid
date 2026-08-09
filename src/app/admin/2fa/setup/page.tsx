'use client';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { useRouter } from 'next/navigation';

export default function Admin2FASetup() {
  const [qr, setQr] = useState<string | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSetup = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/2fa/setup', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to setup 2FA');
      setQr(data.qr);
      setCodes(data.backupCodes || []);
      toast.success('Scan the QR in your authenticator and save backup codes');
    } catch (err: any) {
      toast.error(err.message || 'Error');
    } finally { setLoading(false); }
  };

  return (
    <div style={{ padding: 24 }}>
      <h2>Enable Two-Factor Authentication</h2>
      <p>Click the button to generate a TOTP secret and QR code for your authenticator app.</p>
      <div style={{ marginTop: 18 }}>
        <button onClick={handleSetup} disabled={loading} style={{ padding: '10px 14px', borderRadius: 8, background: '#581C3F', color: 'white', border: 'none' }}>{loading ? 'Generating...' : 'Generate QR & Backup Codes'}</button>
      </div>

      {qr && (
        <div style={{ marginTop: 20 }}>
          <h3>Scan this QR</h3>
          <img src={qr} alt="2FA QR" style={{ maxWidth: 260, borderRadius: 8, border: '1px solid #eee' }} />
        </div>
      )}

      {codes && (
        <div style={{ marginTop: 12 }}>
          <h3>Backup Codes</h3>
          <div style={{ background: '#fff', padding: 12, borderRadius: 8 }}>
            {codes.map(c => <div key={c} style={{ padding: '6px 0', fontFamily: 'monospace' }}>{c}</div>)}
          </div>
          <p style={{ marginTop: 8, color: '#6b6b6b' }}>Store these codes safely. Each can be used once.</p>
          <div style={{ marginTop: 14 }}>
            <button onClick={() => router.push('/admin/2fa/verify')} style={{ padding: '8px 12px', borderRadius: 8 }}>Proceed to verify</button>
          </div>
        </div>
      )}
    </div>
  );
}
