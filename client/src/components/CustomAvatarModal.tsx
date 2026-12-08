import { useRef, useState } from 'react';
import { Check, ImagePlus, RotateCcw, Upload, X } from 'lucide-react';
import { officeApi } from '../lib/api';
import { readImageFileAsDataUrl, useAvatarsMap, useCharacterImage } from '../lib/avatars';
import type { AuthUser, OfficeState } from '../types';

interface CustomAvatarModalProps {
  open: boolean;
  currentUser: AuthUser;
  onClose: () => void;
  onStateChange: (state: OfficeState) => void;
}

const CHARACTERS = [
  { username: 'priz', name: 'Priz', role: 'Bos' },
  { username: 'zutta', name: 'Zutta', role: 'Karyawan' },
  { username: 'rpgbot', name: 'XIlotlle', role: 'AI · 9Router' },
  { username: 'sinsuke', name: 'Sinsuke', role: 'Penulis Naskah' },
  { username: 'kachina', name: 'Kachina', role: 'Desainer Thumbnail' },
  { username: 'astrez', name: 'Astrez', role: 'Penjaga Tunnel & Server' },
  { username: 'morry', name: 'Morry', role: 'Pengelola Aset' },
  { username: 'kenzaki', name: 'Kenzaki', role: 'Riset AI & Skill' },
  { username: 'admin_sosmed', name: 'Admin Sosmed', role: 'Admin Sosmed' },
  { username: 'pencari_desain', name: 'Pencari Desain', role: 'Pencari Desain' },
  { username: 'teknisi_kantor', name: 'Teknisi Kantor', role: 'Teknisi Kantor' },
  { username: 'kristo', name: 'Kristo', role: 'Pemilik · Monitor' },
] as const;

function CharacterUploadTile({
  username,
  name,
  role,
  canEdit,
  onStateChange,
  onError,
}: {
  username: string;
  name: string;
  role: string;
  canEdit: boolean;
  onStateChange: (state: OfficeState) => void;
  onError: (msg: string | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const customMap = useAvatarsMap();
  const imgSrc = useCharacterImage(username);
  const isCustom = Boolean(customMap[username]);

  const [uploading, setUploading] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file || !canEdit) return;
    onError(null);
    setUploading(true);
    try {
      const dataUrl = await readImageFileAsDataUrl(file);
      const res = await officeApi.uploadAvatar(username, dataUrl);
      onStateChange(res.state);
      setSavedFlag(true);
      window.setTimeout(() => setSavedFlag(false), 1800);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal mengunggah gambar.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleReset = async () => {
    if (!canEdit) return;
    onError(null);
    setUploading(true);
    try {
      const res = await officeApi.resetAvatar(username);
      onStateChange(res.state);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal mereset gambar.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      onDragOver={(e) => {
        if (!canEdit) return;
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        if (!canEdit) return;
        handleFile(e.dataTransfer.files?.[0]);
      }}
      className={`flex flex-col rounded-[18px] border p-3.5 transition ${
        dragOver
          ? 'border-violet-400 bg-violet-500/15'
          : isCustom
          ? 'border-violet-400/40 bg-violet-500/[0.07]'
          : 'border-white/[0.08] bg-black/35'
      }`}
    >
      {/* Square Preview Frame */}
      <div className="relative aspect-square w-full overflow-hidden rounded-[14px] border border-white/10 bg-[#09090d]">
        {imgSrc && (
          <img
            src={imgSrc}
            alt={`Foto ${name}`}
            className="h-full w-full object-cover object-top"
          />
        )}
        <div className="absolute inset-x-2 bottom-2 flex items-center justify-between">
          <span className="rounded-md border border-white/15 bg-black/75 px-2 py-0.5 font-mono text-[9.5px] uppercase text-zinc-200 backdrop-blur-md">
            {isCustom ? 'CUSTOM' : 'DEFAULT'}
          </span>
          {savedFlag && (
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-400/40 bg-emerald-500/25 px-2 py-0.5 font-mono text-[9.5px] text-emerald-200 backdrop-blur-md">
              <Check className="h-3 w-3" />
              Tersimpan
            </span>
          )}
        </div>
      </div>

      {/* Info */}
      <div className="mt-3">
        <div className="text-sm font-semibold text-white">{name}</div>
        <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">{role}</div>
      </div>

      {/* Actions */}
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          disabled={!canEdit || uploading}
          onClick={() => inputRef.current?.click()}
          className="btn-purple flex flex-1 items-center justify-center gap-1.5 py-2 text-xs font-medium disabled:opacity-50"
        >
          <Upload className="h-3.5 w-3.5" />
          {uploading ? 'Mengunggah...' : 'Pilih Gambar'}
        </button>

        {isCustom && canEdit && (
          <button
            type="button"
            disabled={uploading}
            onClick={handleReset}
            title={`Reset foto ${name} ke default`}
            className="btn-glass flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]"
            aria-label={`Reset foto ${name}`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

export function CustomAvatarModal({
  open,
  currentUser,
  onClose,
  onStateChange,
}: CustomAvatarModalProps) {
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div
        className="glass-card flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden p-5"
        role="dialog"
        aria-label="Custom Gambar Karakter"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[12px] border border-violet-400/35 bg-violet-500/15">
              <ImagePlus className="h-5 w-5 text-violet-300" />
            </div>
            <div>
              <span className="label-caps">Personalisasi Karakter</span>
              <h2 className="mt-0.5 text-base font-semibold text-white">
                Custom Gambar Priz, Zutta &amp; Kristo
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="btn-glass flex h-8 w-8 items-center justify-center"
            aria-label="Tutup modal custom gambar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-zinc-400">
          Klik <strong className="text-zinc-200">Pilih Gambar</strong> atau seret (drag &amp; drop)
          file <span className="font-mono text-violet-300">PNG / JPG / WEBP / GIF</span> langsung ke
          kartu karakter. Gambar otomatis tersimpan permanen di server dan langsung berubah real-time
          di seluruh dashboard, layar login, drawer Meja, dan bubble karakter 3D.
        </p>

        {error && (
          <div className="mt-3 rounded-[12px] border border-red-500/35 bg-red-500/10 px-3.5 py-2 text-xs text-red-200">
            {error}
          </div>
        )}

        <div className="glass-scroll mt-4 grid flex-1 grid-cols-1 gap-3.5 overflow-y-auto pr-1 sm:grid-cols-3">
          {CHARACTERS.map((char) => (
            <CharacterUploadTile
              key={char.username}
              username={char.username}
              name={char.name}
              role={char.role}
              canEdit={currentUser.role === 'owner' || currentUser.username === char.username}
              onStateChange={onStateChange}
              onError={setError}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
