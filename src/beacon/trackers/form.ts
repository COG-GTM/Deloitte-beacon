// Copyright 2025-2026 Deloitte Development LLC
// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/

import { registerEvent } from '../lib/utils';
import BaseTracker from './base';
import {
  getPageEntityProperties,
  getPageName,
  getPageProperties,
} from '../lib/meta';
import { Core } from '../core';

export default class FormTracker extends BaseTracker {
  private observer: MutationObserver | null = null;
  private registeredForms = new Set<HTMLFormElement>();

  constructor(parent: (Window & typeof globalThis) | Document, core: Core) {
    super(parent, core, 'FormTracker');
  }

  public async init() {
    if (this.observer) {
      this.observer.disconnect();
    }

    this.registerForms(document.querySelectorAll('form'));

    this.observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node instanceof HTMLFormElement) {
            this.registerSingleForm(node);
          }
          if (node instanceof HTMLElement) {
            const nestedForms = node.querySelectorAll('form');
            this.registerForms(nestedForms);
          }
        }
      }
    });

    this.observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
  }

  private registerForms(forms: NodeListOf<HTMLFormElement>) {
    for (const form of forms) {
      this.registerSingleForm(form);
    }
  }

  private registerSingleForm(form: HTMLFormElement) {
    if (this.registeredForms.has(form)) return;
    this.registeredForms.add(form);

    registerEvent(form, 'submit', (event: any) => {
      this.track(event);
    });
  }

  public destroy() {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
  }

  public track(event?: any) {
    if (event) {
      // Wait until we are done before submitting the form
      event.preventDefault();

      const formValues = [];

      // Try to match the form
      const element = event.target;

      if (element) {
        // Get general page metadaata
        const pageMeta = {
          pageName: getPageName(this.core, document),
          entity: getPageEntityProperties(this.core, document),
          properties: getPageProperties(this.core, window),
        };

        // Get form specific metadata
        const form = {
          ...(element.getAttribute('id') && { id: element.getAttribute('id') }),
          ...(element.getAttribute('class') && {
            class: element.getAttribute('class'),
          }),
        };

        // If we can get the values of the form
        if (element.elements) {
          for (const item of element.elements) {
            if (item.id && item.id !== '') {
              formValues.push({ key: item.id, value: item.value });
            }
          }
        }

        this.sendTrack('track', 'FormSubmitted', {
          ...pageMeta.properties,
          ...(form && { form: form }),
          ...(formValues && { formValues: formValues }),
          ...(pageMeta.pageName && { page: pageMeta.pageName }),
          ...(pageMeta.entity && { entity: pageMeta.entity }),
        });
      }
    }
    return false;
  }
}
