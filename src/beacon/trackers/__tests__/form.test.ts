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

const flushMutationObserver = () =>
  new Promise((resolve) => setTimeout(resolve, 0));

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

    expect(testcase.sendMock).toHaveBeenCalled();

    let recievedValue = testcase.sendMock.mock.calls[0][0];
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

    expect(testcase.sendMock).toHaveBeenCalled();

    let recievedValue = testcase.sendMock.mock.calls[0][0];
    recievedValue = fixPayload(recievedValue, testcase.case.payload);

    expect(recievedValue).toEqual(testcase.case.payload);
  });

  it('dynamicForm: detects forms added after init()', async () => {
    const core = setupCore({ trackers: [trackerName] });
    const tracker = core.trackers.get(trackerName) as FormTracker;

    const sendMock = jest.fn();
    core.sendActivity = sendMock;

    document.body.innerHTML = '<div id="container"></div>';
    await tracker.init();

    const form = document.createElement('form');
    form.id = 'dynamic-form';
    form.innerHTML =
      '<input type="text" id="dynField" /><input id="dynSubmit" type="submit" value="Go" />';
    document.getElementById('container')!.appendChild(form);

    await flushMutationObserver();

    form.dispatchEvent(new Event('submit', { bubbles: true }));

    expect(sendMock).toHaveBeenCalled();
    expect(sendMock.mock.calls[0][0].event).toBe('FormSubmitted');

    tracker.destroy();
  });

  it('dynamicForm: detects nested forms inside added containers', async () => {
    const core = setupCore({ trackers: [trackerName] });
    const tracker = core.trackers.get(trackerName) as FormTracker;

    const sendMock = jest.fn();
    core.sendActivity = sendMock;

    document.body.innerHTML = '<div id="root"></div>';
    await tracker.init();

    const wrapper = document.createElement('div');
    wrapper.innerHTML =
      '<form id="nested-form"><input type="text" id="nField" /><input id="nSubmit" type="submit" /></form>';
    document.getElementById('root')!.appendChild(wrapper);

    await flushMutationObserver();

    const nestedForm = document.getElementById('nested-form') as HTMLFormElement;
    nestedForm.dispatchEvent(new Event('submit', { bubbles: true }));

    expect(sendMock).toHaveBeenCalled();
    expect(sendMock.mock.calls[0][0].event).toBe('FormSubmitted');

    tracker.destroy();
  });

  it('dynamicForm: does not double-register forms', async () => {
    const core = setupCore({ trackers: [trackerName] });
    const tracker = core.trackers.get(trackerName) as FormTracker;

    const sendMock = jest.fn();
    core.sendActivity = sendMock;

    document.body.innerHTML =
      '<form id="existing-form"><input type="submit" id="sub" /></form>';
    await tracker.init();

    const form = document.getElementById('existing-form')!;
    const parent = form.parentNode!;
    parent.removeChild(form);
    parent.appendChild(form);

    await flushMutationObserver();

    form.dispatchEvent(new Event('submit', { bubbles: true }));

    expect(sendMock).toHaveBeenCalledTimes(1);

    tracker.destroy();
  });

  it('destroy: disconnects the MutationObserver', async () => {
    const core = setupCore({ trackers: [trackerName] });
    const tracker = core.trackers.get(trackerName) as FormTracker;

    const sendMock = jest.fn();
    core.sendActivity = sendMock;

    document.body.innerHTML = '<div id="container"></div>';
    await tracker.init();

    tracker.destroy();

    const form = document.createElement('form');
    form.innerHTML = '<input type="submit" id="lateSubmit" />';
    document.getElementById('container')!.appendChild(form);

    await flushMutationObserver();

    const submitHandler = jest.fn();
    form.addEventListener('submit', submitHandler);
    form.dispatchEvent(new Event('submit'));

    expect(submitHandler).toHaveBeenCalled();
    expect(sendMock).not.toHaveBeenCalled();
  });
});
