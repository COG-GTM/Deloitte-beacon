// Copyright 2025-2026 Deloitte Development LLC
// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/

import BaseTracker from './base';
import { PAGE_AUTOTRACK_DELAY } from '../lib/constants';
import { Core } from '../core';
import {
  getPageName,
  getPageEntityProperties,
  getPageProperties,
} from '../lib/meta';
import {
  waitForDOMReady,
  hasMutationObserverSupport,
} from '../lib/dom-utils';

export default class PageTracker extends BaseTracker {
  private metaObserver: MutationObserver | null = null;

  constructor(parent: (Window & typeof globalThis) | Document, core: Core) {
    super(parent, core, 'PageTracker');
  }

  public async init() {
    if (this.core.config.settings.page.useIntelligentTiming) {
      await waitForDOMReady();
    } else {
      await this.waitForIt();
    }

    await this.handleStates();

    await this.track();

    if (
      this.core.config.settings.page.useIntelligentTiming &&
      hasMutationObserverSupport()
    ) {
      this.observeMetaChanges();
    }
  }

  private observeMetaChanges() {
    const headElement = document.head;
    if (!headElement) return;

    this.metaObserver = new MutationObserver((mutations) => {
      const settings = this.core.config.settings.page;
      const watchedSelectors = [
        ...settings.entity,
        ...settings.entityId,
        ...settings.entityProps,
        ...settings.eventName,
      ].map((name) => `meta[name="${name}"]`);

      const hasRelevantChange = mutations.some((mutation) => {
        if (mutation.type === 'childList') {
          const nodes = [
            ...Array.from(mutation.addedNodes),
            ...Array.from(mutation.removedNodes),
          ];
          return nodes.some(
            (node) =>
              node instanceof Element &&
              watchedSelectors.some((sel) => node.matches(sel))
          );
        }
        if (
          mutation.type === 'attributes' &&
          mutation.target instanceof Element
        ) {
          return watchedSelectors.some(
            (sel) =>
              mutation.target instanceof Element &&
              mutation.target.matches(sel)
          );
        }
        return false;
      });

      if (hasRelevantChange) {
        this.track();
      }
    });

    this.metaObserver.observe(headElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['content', 'name'],
    });
  }

  public disconnectObservers() {
    if (this.metaObserver) {
      this.metaObserver.disconnect();
      this.metaObserver = null;
    }
  }

  private async handleStates() {
    const oldPushState = history.pushState;
    history.pushState = function pushState(...args) {
      const appliedState = oldPushState.apply(this, args);
      window.dispatchEvent(new Event('pushstate'));
      window.dispatchEvent(new Event('locationchange'));
      return appliedState;
    };

    const oldReplaceState = history.replaceState;
    history.replaceState = function replaceState(...args) {
      const appliedState = oldReplaceState.apply(this, args);
      window.dispatchEvent(new Event('replacestate'));
      window.dispatchEvent(new Event('locationchange'));
      return appliedState;
    };

    window.addEventListener('popstate', function () {
      window.dispatchEvent(new Event('locationchange'));
    });

    window.addEventListener(
      'locationchange',
      async () => {
        if (this.core.config.settings.page.useIntelligentTiming) {
          await waitForDOMReady();
        } else {
          await this.waitForIt();
        }
        await this.track();
      },
      false
    );
  }

  public async track() {
    const pageMeta = {
      pageName: getPageName(this.core, document),
      entity: getPageEntityProperties(this.core, document),
      properties: getPageProperties(this.core, window),
    };

    this.sendTrack('page', 'PageViewed', {
      page: pageMeta.pageName,
      ...pageMeta.properties,
      ...(pageMeta.entity && { entity: pageMeta.entity }),
    });
  }

  waitForIt = () =>
    new Promise((resolve) => setTimeout(resolve, PAGE_AUTOTRACK_DELAY));
}
