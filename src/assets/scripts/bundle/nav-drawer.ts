// © Manuel Matuzović: https://web.dev/website-navigation/ / Web Accessibility Cookbook

export {};

const nav = document.querySelector<HTMLElement>('nav');
if (!nav) throw new Error('Navigation element not found');

const list = nav.querySelector<HTMLElement>('ul');
if (!list) throw new Error('Navigation list not found');

const burgerTemplate = document.querySelector<HTMLTemplateElement>('#burger-template');
if (!burgerTemplate) throw new Error('Navigation drawer template not found');

const burgerClone = burgerTemplate.content.cloneNode(true) as DocumentFragment;
const buttonDrawer = burgerClone.querySelector<HTMLButtonElement>('button[data-drawer-toggle]');
if (!buttonDrawer) throw new Error('Navigation drawer toggle not found');

list.style.setProperty('display', 'flex');

buttonDrawer.addEventListener('click', () => {
  const isOpenDrawer = buttonDrawer.getAttribute('aria-expanded') === 'true';
  buttonDrawer.setAttribute('aria-expanded', String(!isOpenDrawer));
});

const disableMenu = (): void => {
  buttonDrawer.setAttribute('aria-expanded', 'false');
};

//  close on escape
nav.addEventListener('keyup', event => {
  if (event.code === 'Escape') {
    disableMenu();
    buttonDrawer.focus();
  }
});

// close if clicked outside of event target
document.addEventListener('click', event => {
  const isClickInsideElement = event.target instanceof Node && nav.contains(event.target);
  if (!isClickInsideElement) {
    disableMenu();
  }
});

// avoid drawer flashing on page load
document.addEventListener('DOMContentLoaded', function () {
  setTimeout(() => {
    list.removeAttribute('no-flash');
  }, 100);
});

nav.insertBefore(burgerClone, list);
