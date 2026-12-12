// A temporary surface gets one back step on its own URL. Closing it never
// re-renders the underlying document or discards its scroll position.
type Layer = { key:string; close:()=>void; url:string };
let active:Layer | undefined;
let leaving: { url:string; done:()=>void } | undefined;

export function pushLayer(key:string, close:()=>void) {
  if (active) return;
  active = {key,close,url:location.href};
  history.pushState({...history.state,overlay:key},'');
}
export async function releaseLayer(key:string) {
  if (active?.key !== key) return;
  const {url} = active;
  active = undefined;
  if (history.state?.overlay===key && location.href===url) {
    // Wait for the temporary entry to be removed before a result can push
    // its own URL, even with instant/reduced-motion transitions.
    await new Promise<void>(done=>{
      leaving={url,done};
      history.back();
    });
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
  const samePage=(layer?.url || leaving?.url)===location.href;
  leaving?.done();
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
