/**
 * Is this the browser inside another app (Instagram, Facebook, TikTok…)?
 *
 * Google refuses to sign in there («disallowed_useragent»), so the sign-in
 * page hides its Google button in them. Android marks its WebView with
 * `; wv)`; on iPhone such browsers drop the «Safari/…» part of the name,
 * which Safari and the in-app browser Telegram opens links in keep.
 */
export function isEmbeddedBrowser(ua: string): boolean {
  if (/Instagram|FBAN|FBAV|FB_IAB|Line\/|TikTok|musical_ly|Bytedance|Snapchat|Pinterest|; wv\)/i.test(ua)) return true;
  return /iPhone|iPad|iPod/.test(ua) && /AppleWebKit/.test(ua) && !/Safari\//.test(ua);
}
