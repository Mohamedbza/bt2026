/**
 * On phones, `table.table` rows render as cards (see styles.css). Each cell shows its column
 * heading via `data-label`; this copies the <th> text onto the cells so pages don't have to.
 */
const label = (table: HTMLTableElement) => {
  const heads = [...table.querySelectorAll('thead th')].map((th) => (th.querySelector('.sr-only') && th.children.length === 1 ? '' : th.textContent?.trim() ?? ''));
  if (!heads.length) return;
  for (const row of table.querySelectorAll('tbody tr')) {
    [...(row as HTMLTableRowElement).cells].forEach((td, i) => {
      if (!td.hasAttribute('data-label') || td.dataset.auto) {
        td.setAttribute('data-label', heads[i] ?? '');
        td.dataset.auto = '1';
      }
    });
  }
};

export function startCardTables() {
  let queued = false;
  const run = () => {
    queued = false;
    document.querySelectorAll<HTMLTableElement>('table.table').forEach(label);
  };
  new MutationObserver(() => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(run);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
  run();
}
