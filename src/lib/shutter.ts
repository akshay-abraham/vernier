import { getFoley } from './foley';

const ENTRY_WAIT_MS = 4000;
const TRANSIT_HINT_MS = 500;
const RESUME_BROWSING_MS = 8000;

function destinationName(path: string) {
  return (
    path
      .replace(/^\/+|\/+$/g, '')
      .replace(/^projects\//, '')
      .replaceAll('-', ' ')
      .toUpperCase() || 'HOME'
  );
}

function destinationLabel(path: string) {
  return `VERNIER // ${destinationName(path)}`;
}

function triggerPageEnterLift(): void {
  const main = document.getElementById('main-content');
  if (!main) return;
  main.classList.add('is-entering');
  const lift = main
    .getAnimations()
    .find(
      (animation) =>
        animation instanceof CSSAnimation &&
        animation.animationName === 'vernierPageEnter'
    );
  const clear = () => main.classList.remove('is-entering');
  if (lift) void lift.finished.then(clear, clear);
  else clear();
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
  const blades = Array.from(shutter.querySelectorAll('.shutter-blade'));
  const bladesSettled = () => {
    const motion = blades.flatMap((blade) => blade.getAnimations());
    return Promise.allSettled(motion.map((animation) => animation.finished));
  };
  let navSeq = 0;
  let cancelArmedBoot: (() => void) | undefined;

  const open = (state: 'opening' | 'release') => {
    if (reduced.matches) {
      delete shutter.dataset.state;
      return;
    }
    const id = navSeq;
    shutter.dataset.state = state;
    void bladesSettled().then(() => {
      if (id === navSeq && shutter.dataset.state === state)
        delete shutter.dataset.state;
    });
    triggerPageEnterLift();
  };

  const recoverClosed = (id: number) => {
    queueMicrotask(() => {
      if (
        id === navSeq &&
        (shutter.dataset.state === 'closing' ||
          shutter.dataset.state === 'latched')
      ) {
        open('opening');
      }
    });
  };

  const transit = document.getElementById('vernierTransit');
  let hintTimer: number | undefined;
  let resumeTimer: number | undefined;
  const clearTransit = () => {
    clearTimeout(hintTimer);
    clearTimeout(resumeTimer);
    if (transit) {
      transit.textContent = '';
      delete transit.dataset.slow;
    }
  };

  document.addEventListener('astro:before-preparation', (event) => {
    cancelArmedBoot?.();
    clearTransit();
    const id = ++navSeq;
    const navigation = event as Event & {
      to: URL;
      loader: () => Promise<void>;
      signal?: AbortSignal;
    };
    const current = () => id === navSeq && !navigation.signal?.aborted;
    const destination = destinationName(navigation.to.pathname);
    label.textContent = destinationLabel(navigation.to.pathname);
    const close = () => {
      if (reduced.matches) {
        delete shutter.dataset.state;
        return;
      }
      // Reuse a closed shutter when a second navigation supersedes a slow one.
      if (
        shutter.dataset.state !== 'latched' &&
        shutter.dataset.state !== 'closing'
      ) {
        foley.paperSweep('close');
        shutter.dataset.state = 'closing';
      }
      return bladesSettled();
    };
    const recover = () => {
      if (id !== navSeq) return;
      clearTransit();
      recoverClosed(id);
    };
    navigation.signal?.addEventListener('abort', recover, { once: true });
    const closed = close();
    const load = navigation.loader;
    let resumed = false;
    navigation.loader = async () => {
      hintTimer = window.setTimeout(() => {
        if (!current() || !transit) return;
        if (reduced.matches) transit.dataset.slow = '';
        transit.textContent = reduced.matches
          ? 'Loading ' + destination
          : 'In transit';
      }, TRANSIT_HINT_MS);
      resumeTimer = window.setTimeout(() => {
        if (!current()) return;
        resumed = true;
        if (transit) {
          transit.dataset.slow = '';
          transit.textContent =
            'Still loading ' + destination + '. You can keep browsing.';
        }
        recoverClosed(id);
      }, RESUME_BROWSING_MS);
      try {
        await Promise.all([load(), closed]);
        if (!current()) return;
        clearTransit();
        if (navigation.defaultPrevented) return recoverClosed(id);
        label.textContent = destinationLabel(navigation.to.pathname);
        if (resumed) {
          // Finish the recovery stroke before returning to the new page.
          await bladesSettled();
          if (!current()) return;
          await close();
        }
        // Reparenting a completed animation can replay it during Astro's swap.
        if (current() && shutter.dataset.state === 'closing') {
          shutter.dataset.state = 'latched';
        }
      } catch (error) {
        recover();
        throw error;
      }
    };
    // A cancelled preparation never calls the loader.
    queueMicrotask(() => {
      if (navigation.defaultPrevented) recover();
    });
  });

  document.addEventListener('astro:before-swap', (event) => {
    // Keep the seam closed until the browser removes its page snapshots.
    const id = navSeq;
    const reveal = () => {
      if (id !== navSeq) return;
      open('opening');
      foley.paperSweep('open');
    };
    const { viewTransition } = event as Event & {
      viewTransition: ViewTransition;
    };
    void viewTransition.finished.then(reveal, reveal);
  });

  if (root.dataset.vernierBoot !== 'armed') return;

  showDestination(button, label);
  shutter.style.setProperty('--entry-duration', `${ENTRY_WAIT_MS}ms`);
  shutter.dataset.prompt = '';
  shutter.removeAttribute('aria-hidden');
  button.disabled = false;
  button.focus({ preventScroll: true });

  const controls = new AbortController();
  const clearBootChrome = () => {
    clearTimeout(timer);
    if (document.activeElement === button) button.blur();
    button.disabled = true;
    shutter.setAttribute('aria-hidden', 'true');
    delete shutter.dataset.prompt;
    delete root.dataset.vernierBoot;
    cancelArmedBoot = undefined;
  };
  const release = (withSound: boolean) => {
    if (controls.signal.aborted) return;
    controls.abort();
    clearBootChrome();
    open('release');

    try {
      sessionStorage.setItem('vernier:entered', '1');
    } catch {
      // The shutter still works when storage is unavailable.
    }
    if (withSound) {
      if (!foley.isEnabled()) foley.setEnabled(true, { silent: true });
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

  cancelArmedBoot = () => {
    if (controls.signal.aborted) return;
    controls.abort();
    clearBootChrome();
    try {
      sessionStorage.setItem('vernier:entered', '1');
    } catch {
      // Ignore storage restrictions.
    }
  };

  const timer = window.setTimeout(() => release(false), ENTRY_WAIT_MS);
  const { signal } = controls;
  shutter.addEventListener(
    'click',
    (event) => {
      event.stopPropagation();
      release(true);
    },
    { signal }
  );
  window.addEventListener(
    'keydown',
    (event) => {
      if (
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      )
        return;
      if (event.key === 'Tab') {
        event.preventDefault();
        button.focus({ preventScroll: true });
        return;
      }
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
