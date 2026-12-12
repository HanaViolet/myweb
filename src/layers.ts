// A temporary surface gets one back step on its own URL. Closing it never
// re-renders the underlying document or discards its scroll position.
type Layer = { key:string; close:()=>void; url:string };
let active:Layer | undefined;
let leaving:string | undefined;

export function pushLayer(key:string, close:()=>void) {
  if (active) return;
  active = {key,close,url:location.href};
  history.pushState({...history.state,overlay:key},'');
}
export function releaseLayer(key:string) {
  if (active?.key !== key) return;
  const {url} = active;
  active = undefined;
  if (history.state?.overlay===key && location.href===url) {
    leaving=url;
    history.back();
  }
}
export function replaceLayer(key:string) {
  if (active?.key!==key) return;
  active=undefined;
  const {overlay,...state}=history.state || {};
  history.replaceState(state,'');
}
window.addEventListener('popstate',event=>{
  const layer=active;
  const samePage=(layer?.url || leaving)===location.href;
  leaving=undefined;
  active=undefined;
  if (samePage) event.stopImmediatePropagation();
  layer?.close();
  // Forward to a previously dismissed overlay resolves to its parent page.
  if (history.state?.overlay) {
    const {overlay,...state}=history.state;
    history.replaceState(state,'');
    if (!layer) event.stopImmediatePropagation();
  }
});
