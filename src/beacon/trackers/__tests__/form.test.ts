// Copyright 2025-2026 Deloitte Development LLC
// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/

/**
 * @jest-environment jsdom
 */
import {
  window,
  ITrackerTestCase,
  setupCore,
  setupTrackerTestCase,
  setupMocks,
  fixPayload,
} from '../../lib/jest';
import FormTracker from '../form';

const trackerName = 'form';

describe('FormTracker', () => {
  beforeAll(() => {
    setupMocks();
  });
  it('will load if enabled in config', async () => {
    const core = setupCore({ trackers: [trackerName] });
    expect(core.trackers.has(trackerName)).toEqual(true);
  });

  it('will load if enabled in config', async () => {
    const core = setupCore({ trackers: [] });
    expect(core.trackers.has(trackerName)).toEqual(false);
  });

  it('simpleForm: will autoTrack form submission', async () => {
    const testcase: ITrackerTestCase = setupTrackerTestCase(
      trackerName,
      'simpleForm'
    );

    await testcase.tracker?.init();

    const textField = document.getElementById('textField');
    textField?.setAttribute('value', 'testingValue');

    const submitButton = document.getElementById('submit');
    submitButton?.click();

    // Test the everything is called as expected
    expect(testcase.sendMock).toHaveBeenCalled();

    // Get the value that was tracked and prepared to send
    let recievedValue = testcase.sendMock.mock.calls[0][0];

    // Adjust the payload settings, given the various ways this could be run
    recievedValue = fixPayload(recievedValue, testcase.case.payload);

    expect(recievedValue).toEqual(testcase.case.payload);
  });

  it('attributeForm: will autoTrack form submission', async () => {
    const testcase: ITrackerTestCase = setupTrackerTestCase(
      trackerName,
      'attributeForm'
    );

    await testcase.tracker?.init();

    const textField = document.getElementById('textField');
    textField?.setAttribute('value', 'testingValue');

    const submitButton = document.getElementById('submit');
    submitButton?.click();

    // Test the everything is called as expected
    expect(testcase.sendMock).toHaveBeenCalled();

    // Get the value that was tracked and prepared to send
    let recievedValue = testcase.sendMock.mock.calls[0][0];

    // Adjust the payload settings, given the various ways this could be run
    recievedValue = fixPayload(recievedValue, testcase.case.payload);

    expect(recievedValue).toEqual(testcase.case.payload);
  });

  it('uses MutationObserver when useMutationObserver is true', async () => {
    const core = setupCore({ trackers: [trackerName] });
    core.config.settings.form.useMutationObserver = true;
    const tracker = core.trackers.get(trackerName) as FormTracker;

    const sendMock = jest.fn();
    core.sendActivity = sendMock;

    document.body.innerHTML =
      '<form id="testForm"><input id="field" type="text" /><button id="submit" type="submit">Submit</button></form>';

    await tracker.init();

    const form = document.getElementById('testForm') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));

    expect(sendMock).toHaveBeenCalled();
  });

  it('falls back to legacy delay when useMutationObserver is false', async () => {
    jest.useFakeTimers({ legacyFakeTimers: false });

    const core = setupCore({ trackers: [trackerName] });
    core.config.settings.form.useMutationObserver = false;
    const tracker = core.trackers.get(trackerName) as FormTracker;

    const sendMock = jest.fn();
    core.sendActivity = sendMock;

    document.body.innerHTML =
      '<form id="testForm"><input id="field" type="text" /><button id="submit" type="submit">Submit</button></form>';

    const initPromise = tracker.init();
    await initPromise;

    const form = document.getElementById('testForm') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));

    expect(sendMock).toHaveBeenCalled();

    jest.useRealTimers();
  });

  it('disconnectObservers cleans up formObserver', async () => {
    const core = setupCore({ trackers: [trackerName] });
    core.config.settings.form.useMutationObserver = true;
    const tracker = core.trackers.get(trackerName) as FormTracker;

    document.body.innerHTML =
      '<form id="testForm"><input type="text" /><button type="submit">Submit</button></form>';

    await tracker.init();

    tracker.disconnectObservers();
  });

  it('detects dynamically added forms via MutationObserver', async () => {
    const core = setupCore({ trackers: [trackerName] });
    core.config.settings.form.useMutationObserver = true;
    const tracker = core.trackers.get(trackerName) as FormTracker;

    const sendMock = jest.fn();
    core.sendActivity = sendMock;

    document.body.innerHTML = '<div id="container"></div>';

    await tracker.init();

    const container = document.getElementById('container');
    const newForm = document.createElement('form');
    newForm.id = 'dynamicForm';
    newForm.innerHTML =
      '<input id="field" type="text" /><button type="submit">Submit</button>';
    container?.appendChild(newForm);

    await new Promise((resolve) => setTimeout(resolve, 0));

    newForm.dispatchEvent(new Event('submit'));

    expect(sendMock).toHaveBeenCalled();

    tracker.disconnectObservers();
  });
});
