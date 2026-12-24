import { getFoley } from './foley';

const ENTRY_WAIT_MS = 4000;
const CLOSE_MS = 190;
const OPEN_MS = 360;

function destinationLabel(path: string) {
  const dest = path.replace(/^\/+|\/+$/g, '').toUpperCase() || 'HOME';
  return `VERNIER // ${dest}`;
}

function triggerPageEnterLift(): void {
  const main = document.getElementById('main-content');
  if (!main) return;
  main.classList.remove('is-entering');
  void main.offsetWidth;
  main.classList.add('is-entering');
  main.addEventListener(
    'animationend',
    () => {
      main.classList.remove('is-entering');
    },
    { once: true }
  );
}

function showDestination(button: HTMLButtonElement, label: HTMLElement) {
  const width = button.offsetWidth;
  label.textContent = destinationLabel(location.pathname);
  button.animate(
    [{ width: width + 'px' }, { width: button.offsetWidth + 'px' }],
    { duration: 160, easing: 'ease-out' }
  );
  label.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: 110,
    easing: 'ease-out',
  });
}

export function bootShutter() {
  const root = document.documentElement;
  const shutter = document.getElementById('vernierShutter');
  const label = document.getElementById('vernierShutterLabel');
  const button = shutter?.querySelector<HTMLButtonElement>('.shutter-reticle');
  if (!shutter || !label || !button) {
    delete root.dataset.vernierBoot;
    return;
  }

  const foley = getFoley();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let reset: number | undefined;

  const open = (state: 'opening' | 'release') => {
    clearTimeout(reset);
    shutter.dataset.state = state;
    reset = window.setTimeout(() => delete shutter.dataset.state, OPEN_MS);
    triggerPageEnterLift();
  };

  document.addEventListener('astro:before-preparation', (event) => {
    foley.paperSweep('close');
    if (reduced.matches) return;
    clearTimeout(reset);
    const navigation = event as Event & {
      to: URL;
      loader: () => Promise<void>;
    };
    label.textContent = destinationLabel(navigation.to.pathname);
    shutter.dataset.state = 'closing';
    const load = navigation.loader;
    navigation.loader = async () => {
      await Promise.all([
        load(),
        new Promise((resolve) => setTimeout(resolve, CLOSE_MS)),
      ]);
    };
  });

  document.addEventListener('astro:after-swap', () => {
    foley.paperSweep('open');
    if (!reduced.matches) open('opening');
    else delete shutter.dataset.state;
  });

  if (root.dataset.vernierBoot !== 'armed') return;

  showDestination(button, label);
  shutter.style.setProperty('--entry-duration', `${ENTRY_WAIT_MS}ms`);
  shutter.dataset.prompt = '';
  shutter.removeAttribute('aria-hidden');
  button.disabled = false;
  button.focus({ preventScroll: true });

  const controls = new AbortController();
  const release = (withSound: boolean) => {
    if (controls.signal.aborted) return;
    controls.abort();
    clearTimeout(timer);
    button.disabled = true;
    shutter.setAttribute('aria-hidden', 'true');
    delete shutter.dataset.prompt;
    delete root.dataset.vernierBoot;
    open('release');

    try {
      sessionStorage.setItem('vernier:entered', '1');
    } catch {
      // The shutter still works when storage is unavailable.
    }
    if (withSound) {
      if (!foley.isEnabled()) foley.setEnabled(true);
      foley.bootOpen();
    }
    window.dispatchEvent(
      new CustomEvent('atelier:pulse', {
        detail: {
          x: innerWidth * 0.5,
          y: innerHeight * 0.34,
          strength: withSound ? 1.2 : 1,
        },
      })
    );
  };

  const timer = window.setTimeout(() => release(false), ENTRY_WAIT_MS);
  const { signal } = controls;
  shutter.addEventListener('click', () => release(true), { signal });
  window.addEventListener(
    'keydown',
    (event) => {
      if (
        event.key === 'Enter' ||
        event.key === ' ' ||
        event.key === 'Escape'
      ) {
        event.preventDefault();
        release(event.key !== 'Escape');
      }
    },
    { signal }
  );
}
