/**
 * The snow and the New Year decor, known before the page is painted.
 *
 * This script runs in <head> (app/layout.tsx), before anything is painted:
 *
 * - The visitor switched the snow off (the snowflake «Сніг»): a style hides all
 *   the New Year decor the server sent ([data-festive]). Without it the garland,
 *   the countdown and «Карта 2027» showed for a moment and vanished, and the page
 *   below them jumped up. useSnow.ts takes the style away when the visitor
 *   switches the snow on again. A preview from the admin (`?snow=`, `?ny=`)
 *   shows the decor anyway, as useSnow.ts does.
 * - The first page of a visit: a style lets the garland's lights come on as a
 *   wave, left to right (components/snow/WinterDecor.tsx marks the visit as
 *   seen). On the other pages of the visit the lights are simply on.
 *
 * A style in <head>, not an attribute on <html>: React 19 leaves tags it did not
 * render in <head> alone, while an extra attribute on <html> is a hydration error.
 */

/** localStorage: "off" while the visitor keeps the snow and the New Year decor off. */
export const SNOW_CHOICE = "ellen_snow";
/** sessionStorage: the garland's wave was already seen in this visit. */
export const GARLAND_WAVE_SEEN = "ellen_garland_wave";
/** Id of the style that hides the decor; useSnow.ts removes it. */
export const SNOW_OFF_STYLE_ID = "snow-off";

export const EARLY_SNOW_SCRIPT =
  "(function(){" +
  "var q=new URLSearchParams(location.search),ny=(q.get('ny')||'').split(',');" +
  "function add(id,css){var s=document.createElement('style');s.id=id;s.textContent=css;document.head.appendChild(s)}" +
  "try{" +
  `if(!q.has('snow')&&!q.get('ny')&&localStorage.getItem(${JSON.stringify(SNOW_CHOICE)})==='off')` +
  `add(${JSON.stringify(SNOW_OFF_STYLE_ID)},'[data-festive]{display:none!important}')` +
  "}catch(e){}" +
  "var wave=q.has('snow')||ny.indexOf('wave')>=0;" +
  `try{if(!sessionStorage.getItem(${JSON.stringify(GARLAND_WAVE_SEEN)}))wave=true}catch(e){}` +
  "if(wave)add('garland-wave','@media (prefers-reduced-motion:no-preference){[data-garland-wave]{animation:garland-wave 1.2s ease-out both}}')" +
  "})();";
