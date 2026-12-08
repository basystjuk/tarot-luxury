/**
 * «Зберегти» картинку: на телефоні — системне меню (там «Зберегти зображення» й Instagram),
 * на компʼютері — звичайне завантаження файлу. Спільне для Banana Tarot і карти дня.
 * `text` іде в меню разом із картинкою (Banana Tarot додає посилання); без нього — лише файл.
 */
export async function saveImage(blob: Blob, filename: string, text?: string): Promise<"shared" | "downloaded" | "cancelled"> {
  const file = new File([blob], filename, { type: blob.type });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  const phone = typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
  if (phone && nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share(text ? { files: [file], text } : { files: [file] });
      return "shared";
    } catch (e) {
      if ((e as DOMException)?.name === "AbortError") return "cancelled";
      // NotAllowedError тощо — падаємо на завантаження.
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  return "downloaded";
}
