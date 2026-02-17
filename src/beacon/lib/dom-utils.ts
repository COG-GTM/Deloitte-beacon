// Copyright 2025-2026 Deloitte Development LLC
// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/

export function waitForDOMReady(): Promise<void> {
  if (document.readyState === 'complete') {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    window.addEventListener('load', () => resolve(), { once: true });
  });
}

export function observeElementAdditions(
  selector: string,
  callback: (element: Element) => void
): MutationObserver {
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      mutation.addedNodes.forEach((node) => {
        if (node instanceof Element) {
          if (node.matches(selector)) {
            callback(node);
          }
          node.querySelectorAll(selector).forEach(callback);
        }
      });
    });
  });

  observer.observe(document.body, { childList: true, subtree: true });
  return observer;
}

export function requestIdleExecution(
  callback: () => void,
  timeout: number
): void {
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(() => callback(), { timeout });
  } else {
    setTimeout(callback, timeout);
  }
}

export function hasMutationObserverSupport(): boolean {
  return typeof MutationObserver === 'function';
}

export function hasRequestIdleCallbackSupport(): boolean {
  return typeof requestIdleCallback === 'function';
}
