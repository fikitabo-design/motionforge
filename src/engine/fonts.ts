export const POPULAR_GOOGLE_FONTS = [
  'Inter',
  'Plus Jakarta Sans',
  'Poppins',
  'Montserrat',
  'Space Grotesk',
  'Outfit',
  'DM Sans',
  'Syne',
  'Bebas Neue',
  'Playfair Display',
  'JetBrains Mono',
] as const;

const loadedFonts = new Set<string>(['Inter', 'Plus Jakarta Sans', 'JetBrains Mono']);
const pendingLoads = new Map<string, Promise<void>>();

function isValidFontName(fontFamily: string): boolean {
  return /^[a-zA-Z0-9\s\-_]+$/.test(fontFamily.trim());
}

/**
 * Memuat Google Font secara dinamis ke dokumen agar tersedia di Canvas 2D dan UI.
 */
export async function ensureGoogleFontLoaded(fontFamily?: string): Promise<void> {
  if (!fontFamily || typeof document === 'undefined') return;
  const cleanName = fontFamily.trim();
  if (!cleanName || !isValidFontName(cleanName)) return;

  if (loadedFonts.has(cleanName)) {
    try {
      await document.fonts.load(`700 24px "${cleanName}"`);
    } catch {
      // Abaikan kegagalan minor font fallback
    }
    return;
  }

  const existingPromise = pendingLoads.get(cleanName);
  if (existingPromise) return existingPromise;

  const loadPromise = (async () => {
    try {
      const encoded = encodeURIComponent(cleanName).replace(/%20/g, '+');
      const linkId = `mf-font-${cleanName.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
      if (!document.getElementById(linkId)) {
        const link = document.createElement('link');
        link.id = linkId;
        link.rel = 'stylesheet';
        link.href = `https://fonts.googleapis.com/css2?family=${encoded}:wght@400;500;600;700;800&display=swap`;
        document.head.appendChild(link);
      }

      await Promise.race([
        Promise.all([
          document.fonts.load(`400 24px "${cleanName}"`),
          document.fonts.load(`700 24px "${cleanName}"`),
        ]),
        new Promise((resolve) => setTimeout(resolve, 1500)),
      ]);
      loadedFonts.add(cleanName);
    } catch {
      // Gunakan fallback font sistem jika offline
    } finally {
      pendingLoads.delete(cleanName);
    }
  })();

  pendingLoads.set(cleanName, loadPromise);
  return loadPromise;
}

export async function preloadSceneFonts(fontFamilies: Array<string | undefined>): Promise<void> {
  const unique = Array.from(new Set(fontFamilies.filter((f): f is string => Boolean(f && f.trim()))));
  await Promise.all(unique.map((font) => ensureGoogleFontLoaded(font)));
}
