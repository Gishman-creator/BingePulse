// The home route has no title open. Without this, navigating to "/" after a title that was opened directly
// by URL would keep showing that title in the panel.
export default function ModalRoot() {
  return null;
}
