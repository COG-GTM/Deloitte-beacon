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
import {
  observeElementAdditions,
  hasMutationObserverSupport,
} from '../lib/dom-utils';

export default class FormTracker extends BaseTracker {
  private formObserver: MutationObserver | null = null;
  private trackedForms: Set<Element> = new Set();

  constructor(parent: (Window & typeof globalThis) | Document, core: Core) {
    super(parent, core, 'FormTracker');
  }

  public async init() {
    const useMutationObserver =
      this.core.config.settings.form.useMutationObserver;

    if (useMutationObserver && hasMutationObserverSupport()) {
      this.attachToExistingForms();
      this.formObserver = observeElementAdditions('form', (element) => {
        this.attachToForm(element);
      });
    } else {
      if (document.querySelectorAll('form').length === 0) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }

      const forms: NodeListOf<Element> = document.querySelectorAll('form');

      for (const form of forms) {
        registerEvent(form, 'submit', (event: any) => {
          this.track(event);
        });
      }
    }
  }

  private attachToExistingForms() {
    const forms: NodeListOf<Element> = document.querySelectorAll('form');
    for (const form of forms) {
      this.attachToForm(form);
    }
  }

  private attachToForm(form: Element) {
    if (this.trackedForms.has(form)) return;
    this.trackedForms.add(form);
    registerEvent(form, 'submit', (event: any) => {
      this.track(event);
    });
  }

  public disconnectObservers() {
    if (this.formObserver) {
      this.formObserver.disconnect();
      this.formObserver = null;
    }
    this.trackedForms.clear();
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
