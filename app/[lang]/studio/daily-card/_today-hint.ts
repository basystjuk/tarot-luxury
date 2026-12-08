/**
 * Today's card, known before the page is painted (BACKLOG W24).
 *
 * Only the browser knows today's card: it lives in the journal in localStorage.
 * The server sends the form and the card's back, so a second visit the same day
 * showed the form for a moment, and then the card jumped up by the form's height.
 *
 * This script runs in <head> (app/layout.tsx), before anything is painted. If
 * today's card is in the journal, it adds a style that hides the form and the
 * reveal button and keeps the card's place empty. The page restores the card and
 * takes the style away before its first paint (page.tsx).
 *
 * A style in <head>, not an attribute on <html>: React 19 leaves tags it did not
 * render in <head> alone, while an extra attribute on <html> is a hydration error.
 */

import { STUDIO_ZONE } from "@/lib/time/day";
import { STORAGE_KEY } from "./_history";

/** Id of the style the script adds; page.tsx removes it. */
export const TODAY_HINT_STYLE_ID = "daily-card-today";

export const TODAY_HINT_SCRIPT =
  "(function(){try{" +
  "if(!/^\\/(uk|ru|en)\\/studio\\/daily-card\\/?$/.test(location.pathname))return;" +
  // The same day as studioDayISO() in lib/time/day.ts.
  `var day=new Intl.DateTimeFormat("en-CA",{timeZone:${JSON.stringify(STUDIO_ZONE)},year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());` +
  `var list=JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})||"[]");` +
  // The same entries as readAll() in _history.ts accepts.
  "if(!Array.isArray(list)||!list.some(function(e){return e&&e.day===day&&typeof e.cardIndex==='number'&&e.cardIndex>=0&&e.cardIndex<78}))return;" +
  `var s=document.createElement("style");s.id=${JSON.stringify(TODAY_HINT_STYLE_ID)};` +
  "s.textContent='.daily-card-form,.daily-card-reveal{display:none}.daily-card-flip{visibility:hidden}';" +
  "document.head.appendChild(s)" +
  "}catch(e){}})();";
