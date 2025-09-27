// content_script.js
// Adds a small "Sort by solved" button next to each topic heading on https://cses.fi/problemset/
// Clicking toggles sorting (desc <-> asc) by the solved count shown next to each problem.

(function () {
  if (document.getElementById('cses-topic-sorter')) return;
  const ROOT_ID = 'cses-topic-sorter';
  const STYLE_ID = 'cses-topic-sorter-style';

  // small styles
  if (!document.getElementById(STYLE_ID)) {
    const s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = `
.cses-sort-btn {
  margin-left:12px;
  font-size:0.85rem;
  padding:4px 8px;
  border-radius:6px;
  border:1px solid rgba(0,0,0,0.08);
  background:#f3f4f6;
  cursor:pointer;
}
.cses-sort-btn[data-desc="true"]::after { content: " ↓"; }
.cses-sort-btn[data-desc="false"]::after { content: " ↑"; }
`;
    document.head.appendChild(s);
  }

  // helper: parse "12345 / 67890" in element textContent
  function parseSolvedCount(el) {
    if (!el) return 0;
    const text = el.textContent || '';
    const m = text.match(/(\d{1,7})\s*\/\s*(\d{1,7})/);
    if (m) return Number(m[1].replace(/\D/g, '')) || 0;
    return 0;
  }

  // find all topic headings (CSES uses h2 headings for sections)
  const headings = Array.from(document.querySelectorAll('h2'));
  if (!headings.length) return;

  headings.forEach((heading) => {
    // only add button if there are problems under this heading
    // collect the sibling nodes up to next heading
    let nodes = [];
    let el = heading.nextElementSibling;
    while (el && !(/^H[1-6]$/i.test(el.tagName))) {
      nodes.push(el);
      el = el.nextElementSibling;
    }
    // find the main container for the list: prefer a single UL/OL sibling
    let listContainer = null;
    if (nodes.length === 1 && (nodes[0].tagName === 'UL' || nodes[0].tagName === 'OL')) {
      listContainer = nodes[0];
    } else {
      // if there are multiple nodes, try to find the first UL/OL among them
      listContainer = nodes.find(n => n.tagName === 'UL' || n.tagName === 'OL') || null;
    }
    // if no listContainer, we can still act on nodes array (fallback)
    const hasProblems = (listContainer && listContainer.querySelector('a[href*="/problemset/task/"]'))
      || nodes.some(n => n.querySelector && n.querySelector('a[href*="/problemset/task/"]'));

    if (!hasProblems) return;

    // add button (avoid duplicates)
    if (heading.querySelector('.cses-sort-btn')) return;
    const btn = document.createElement('button');
    btn.className = 'cses-sort-btn';
    btn.type = 'button';
    btn.textContent = 'Sort by solved';
    btn.setAttribute('data-desc', 'true'); // default desc
    heading.appendChild(btn);

    // build items list function
    function buildItems() {
      let items = [];
      if (listContainer) {
        // use listContainer children (likely <li>)
        const children = Array.from(listContainer.children);
        children.forEach((child, idx) => {
          const a = child.querySelector('a[href*="/problemset/task/"]');
          if (!a) return;
          const solved = parseSolvedCount(child);
          // keep original index so we can restore stable ordering
          items.push({ node: child, solved, title: a.textContent.trim(), href: a.href, originalIdx: idx });
        });
      } else {
        // fallback: traverse nodes and pick elements that contain problem links
        let idx = 0;
        nodes.forEach((n) => {
          const a = n.querySelector && n.querySelector('a[href*="/problemset/task/"]');
          if (!a) return;
          const solved = parseSolvedCount(n);
          items.push({ node: n, solved, title: a.textContent.trim(), href: a.href, originalIdx: idx++ });
        });
      }
      return items;
    }

    // sort handler
    btn.addEventListener('click', () => {
      const desc = btn.getAttribute('data-desc') === 'true';
      const items = buildItems();
      if (items.length === 0) {
        alert('No problems detected in this section.');
        return;
      }

      // toggle order
      const newDesc = !desc;
      btn.setAttribute('data-desc', String(newDesc));

      // sort items
      const sorted = items.slice().sort((A, B) => {
        if (A.solved === B.solved) return A.originalIdx - B.originalIdx;
        return newDesc ? (B.solved - A.solved) : (A.solved - B.solved);
      });

      // apply ordering in DOM
      if (listContainer) {
        // append in sorted order (appendChild moves existing nodes)
        sorted.forEach(it => listContainer.appendChild(it.node));
      } else {
        // fallback: append after heading (rebuild sequence)
        // We'll append nodes in order immediately after heading (before next heading or null)
        let reference = heading.nextElementSibling;
        // remove those nodes first (they'll be re-inserted)
        sorted.forEach(it => {
          try { it.node.parentElement && it.node.parentElement.removeChild(it.node); } catch (e) {}
        });
        // insert sorted nodes after heading in order
        let insertAfter = heading;
        sorted.forEach(it => {
          insertAfter.parentElement.insertBefore(it.node, insertAfter.nextSibling);
          insertAfter = it.node;
        });
      }
    });
  });

  // mark root to avoid double-injection
  const marker = document.createElement('div');
  marker.id = ROOT_ID;
  marker.style.display = 'none';
  document.documentElement.appendChild(marker);
})();
