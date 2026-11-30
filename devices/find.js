// Narrows the list on /devices to the makes and models that match what is typed.
// Without JavaScript the whole list shows.
(() => {
  const input = document.getElementById('find');
  if (!input) return;
  const none = document.querySelector('.find-none');
  const kinds = [...document.querySelectorAll('.devices .kind')];
  input.addEventListener('input', () => {
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const kind of kinds) {
      let here = 0;
      for (const item of kind.querySelectorAll('li[data-find]')) {
        const hit = words.every(w => item.dataset.find.includes(w));
        item.hidden = !hit;
        if (hit) here++;
      }
      kind.hidden = here === 0;
      shown += here;
    }
    none.hidden = shown > 0;
  });
})();
