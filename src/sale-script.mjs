/**
 * The Play sale line's swap script (scripts/build.mjs, kSale), kept here so the checker runs this trusted copy and only
 * compares the built or deployed page against it, never running JavaScript fetched from the site.
 *
 * It swaps in the full price once the sale has ended: on load, when its timer reaches the end (re-armed at most a day
 * at a time, a second past the end), and when a tab comes back into view or out of the back/forward cache, since
 * browsers slow timers in hidden tabs. With an unreadable end date it sets no timer.
 */
export const saleScript =
  '{const p=document.currentScript.previousElementSibling,e=Date.parse(p.dataset.ends),f=()=>Date.now()>=e&&(p.textContent=p.dataset.after,!0),t=()=>f()||isFinite(e)&&setTimeout(t,Math.min(e-Date.now()+1e3,864e5));t();addEventListener("visibilitychange",f);addEventListener("pageshow",f)}';
