import { createContext, useContext, type ReactNode } from 'react';

const DEFAULT_IMAGES: Record<string, string> = {
  priz: '/characters/priz.jpg',
  zutta: '/characters/zutta.jpg',
  rpgbot: '/characters/rpgbot.svg',
  kristo: '/characters/kristo.jpg',
};

const AvatarMapContext = createContext<Record<string, string>>({});

export function AvatarProvider({
  avatars,
  children,
}: {
  avatars?: Record<string, string>;
  children: ReactNode;
}) {
  return (
    <AvatarMapContext.Provider value={avatars || {}}>
      {children}
    </AvatarMapContext.Provider>
  );
}

export function useAvatarsMap(): Record<string, string> {
  return useContext(AvatarMapContext);
}

export function useCharacterImage(username: string): string | null {
  const customMap = useContext(AvatarMapContext);
  const key = username.toLowerCase();
  if (customMap[key]) return customMap[key];
  return DEFAULT_IMAGES[key] || null;
}

export function hasDefaultCharacter(username: string): boolean {
  return Boolean(DEFAULT_IMAGES[username.toLowerCase()]);
}

export function readImageFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('File harus berupa gambar (PNG, JPG, WEBP, atau GIF).'));
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      reject(new Error('Ukuran gambar maksimal 6 MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Gagal membaca file gambar.'));
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}
