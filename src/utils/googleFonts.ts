const loadedFonts = new Set<string>([
  'Bricolage Grotesque',
  'Plus Jakarta Sans',
  'JetBrains Mono',
]);

const pendingLoads = new Map<string, Promise<boolean>>();

/**
 * Dynamically injects a Google Fonts stylesheet for any font family
 * and waits for the browser font engine to load it for Canvas rendering.
 */
export async function loadGoogleFont(
  family: string,
  weights: number[] = [300, 400, 500, 600, 700, 800, 900]
): Promise<boolean> {
  const cleanFamily = family.trim();
  if (!cleanFamily) return false;

  if (loadedFonts.has(cleanFamily)) {
    return true;
  }

  if (pendingLoads.has(cleanFamily)) {
    return pendingLoads.get(cleanFamily)!;
  }

  const loadPromise = (async () => {
    try {
      const encodedName = encodeURIComponent(cleanFamily).replace(/%20/g, '+');
      const id = `gfont-${cleanFamily.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;

      if (!document.getElementById(id)) {
        const link = document.createElement('link');
        link.id = id;
        link.rel = 'stylesheet';
        // Request standard weights; Google Fonts gracefully falls back to available axis weights
        link.href = `https://fonts.googleapis.com/css2?family=${encodedName}:ital,wght@0,300..900;1,300..900&display=swap`;

        await new Promise<void>((resolve) => {
          link.onload = () => resolve();
          link.onerror = () => {
            // Retry with simple family query (some display fonts only have weight 400 and reject axis ranges)
            link.href = `https://fonts.googleapis.com/css2?family=${encodedName}&display=swap`;
            link.onload = () => resolve();
            link.onerror = () => resolve();
          };
          document.head.appendChild(link);
        });
      }

      if (document.fonts && document.fonts.load) {
        await Promise.allSettled([
          document.fonts.load(`400 48px "${cleanFamily}"`),
          document.fonts.load(`700 48px "${cleanFamily}"`),
          ...weights.slice(0, 2).map((w) => document.fonts.load(`${w} 48px "${cleanFamily}"`)),
        ]);
        await document.fonts.ready;
      }

      loadedFonts.add(cleanFamily);
      return true;
    } catch {
      return false;
    } finally {
      pendingLoads.delete(cleanFamily);
    }
  })();

  pendingLoads.set(cleanFamily, loadPromise);
  return loadPromise;
}

export function isFontLoaded(family: string): boolean {
  return loadedFonts.has(family.trim());
}
