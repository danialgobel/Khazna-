import { useState } from 'react';
import { ArrowRight, ShieldCheck, WarningCircle } from '@phosphor-icons/react';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card } from '../components/ui/Card';
import { saveProfile } from '../db/profileRepo';
import logoUrl from '../assets/khazna-logo.png';

export function OnboardingPage({ onComplete }: { onComplete: () => void }) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!name.trim()) {
      setError('Isi nama panggilanmu dulu untuk mulai mencatat.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await saveProfile(name);
      onComplete();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menyimpan profil ke browser.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-background text-ink flex items-center justify-center p-4">
      <div className="w-full max-w-[440px] space-y-5">
        <div className="flex items-center gap-3">
          <img
            src={logoUrl}
            alt="Logo Khazna"
            className="w-16 h-16 rounded-full border-[3px] border-ink shadow-brutal-sm shrink-0"
          />
          <div>
            <div className="flex items-baseline gap-2">
              <h1 className="text-2xl font-black tracking-tight">KHAZNA</h1>
              <span className="text-xl font-bold text-primary" aria-hidden="true">
                خزنة
              </span>
            </div>
            <p className="text-sm font-medium text-ink-muted">
              Catatan pengeluaran berbasis foto
            </p>
          </div>
        </div>

        <Card className="p-5 sm:p-6 bg-surface space-y-4">
          <div>
            <h2 className="text-lg font-black leading-snug">
              Siapa nama panggilanmu?
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Dipakai untuk sapaan di Beranda dan rekap Khazna Wrapped. Bisa diubah kapan saja di Setelan.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 bg-danger-bg border-2 border-danger rounded-[10px] flex items-start gap-2 text-xs font-bold text-ink"
            >
              <WarningCircle size={18} weight="bold" className="text-danger shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="onboarding-name"
                className="block text-xs font-bold uppercase tracking-wider mb-1.5"
              >
                Nama Panggilan *
              </label>
              <Input
                id="onboarding-name"
                type="text"
                placeholder="Contoh: Gobel"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={40}
                required
                autoFocus
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={saving}
              className="w-full"
            >
              <span>{saving ? 'Menyiapkan...' : 'MULAI'}</span>
              <ArrowRight size={20} weight="bold" />
            </Button>
          </form>
        </Card>

        <div className="p-3.5 bg-surface-muted border-2 border-ink rounded-[12px] flex items-start gap-2.5 text-xs text-ink-muted">
          <ShieldCheck size={20} weight="bold" className="text-ink shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong className="text-ink">Penyimpanan lokal per perangkat:</strong> nama ini bukan akun login dan tidak memakai server cloud. Transaksi dan foto disimpan langsung di browser ini. Jika pindah HP, gunakan fitur Backup & Restore ZIP di Setelan.
          </p>
        </div>
      </div>
    </div>
  );
}
