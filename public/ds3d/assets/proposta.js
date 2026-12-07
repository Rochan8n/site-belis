const menu = document.querySelector('.mobile-menu');
const summary = menu.querySelector('summary');

function closeMenu() {
  menu.open = false;
}

menu.querySelector('nav').addEventListener('click', (event) => {
  const link = event.target.closest('a');
  if (!link) return;
  closeMenu();
  const chapter = document.getElementById(link.hash.slice(1));
  if (chapter) {
    chapter.tabIndex = -1;
    chapter.focus({preventScroll: true});
  }
});

document.addEventListener('click', (event) => {
  if (menu.open && !menu.contains(event.target)) closeMenu();
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !menu.open) return;
  closeMenu();
  summary.focus();
});

window.matchMedia('(min-width: 821px)').addEventListener('change', (event) => {
  if (event.matches) closeMenu();
});
