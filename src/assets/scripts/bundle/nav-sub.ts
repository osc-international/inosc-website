export {};

const nav = document.querySelector<HTMLElement>('nav');
if (!nav) throw new Error('Navigation element not found');

const navBreakpoint = 960;

// toggle submenu and aria-expanded on button click
nav.addEventListener('click', event => {
  const target = event.target instanceof Element ? event.target : null;
  const buttonSub = target?.closest<HTMLButtonElement>('button[data-submenu-toggle]');
  if (!buttonSub) return;

  const isOpenSub = buttonSub.getAttribute('aria-expanded') === 'true';

  // if above nav breakpoint, close any other open submenu first
  if (window.innerWidth >= navBreakpoint && !isOpenSub) {
    const openButton = nav.querySelector<HTMLButtonElement>(
      'button[data-submenu-toggle][aria-expanded="true"]'
    );
    if (openButton && openButton !== buttonSub) {
      closeSubmenu(openButton);
    }
  }

  buttonSub.setAttribute('aria-expanded', String(!isOpenSub));
  const submenu = getSubmenu(buttonSub);
  if (submenu) submenu.hidden = isOpenSub;
});

// close on click outside nav
document.addEventListener('click', event => {
  const openButton = nav.querySelector<HTMLButtonElement>(
    'button[data-submenu-toggle][aria-expanded="true"]'
  );
  if (openButton && !(event.target instanceof Node && nav.contains(event.target))) {
    closeSubmenu(openButton);
  }
});

// close on ESC
document.addEventListener('keyup', event => {
  if (event.code !== 'Escape') return;
  const openButton = nav.querySelector<HTMLButtonElement>(
    'button[data-submenu-toggle][aria-expanded="true"]'
  );
  if (openButton) {
    closeSubmenu(openButton);
  }
});

function getSubmenu(buttonSub: HTMLButtonElement): HTMLElement | null {
  const controls = buttonSub.getAttribute('aria-controls');
  return controls ? document.getElementById(controls) : null;
}

function closeSubmenu(buttonSub: HTMLButtonElement): void {
  const submenu = getSubmenu(buttonSub);
  buttonSub.setAttribute('aria-expanded', 'false');
  if (submenu) submenu.hidden = true;
}
