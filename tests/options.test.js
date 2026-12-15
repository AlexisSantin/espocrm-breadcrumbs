import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
    getDefault,
    getDefaultSettings,
    getUserOptionList,
    getValue,
    isEnabled,
    isShown,
    isUserEditable,
    toStoredValue,
} from '../src/files/client/custom/modules/breadcrumbs/src/helpers/options.js';

/** Settings or preferences holding the given values. */
const store = (values = {}) => ({get: name => values[name]});

test('Breadcrumbs is on until the administrator turns it off', () => {
    assert.equal(isEnabled(store()), true);
    assert.equal(isEnabled(store({breadcrumbsEnabled: true})), true);
    assert.equal(isEnabled(store({breadcrumbsEnabled: false})), false);
});

test('options keep their usual behaviour while nothing is set', () => {
    assert.equal(getDefault(store(), 'breadcrumbsVisible'), true);
    assert.equal(getDefault(store(), 'breadcrumbsStyle'), 'chips');
    assert.equal(isUserEditable(store(), 'breadcrumbsVisible'), true);
    assert.equal(isUserEditable(store(), 'breadcrumbsStyle'), true);
});

test('a value the option does not allow falls back to the default', () => {
    assert.equal(getDefault(store({breadcrumbsStyle: 'pills'}), 'breadcrumbsStyle'), 'chips');
    assert.equal(getDefault(store({breadcrumbsVisible: 'yes'}), 'breadcrumbsVisible'), true);
    assert.equal(getValue(store(), store({breadcrumbsStyle: ''}), 'breadcrumbsStyle'), 'chips');
});

test('a user without a choice follows the administrator', () => {
    const config = store({breadcrumbsStyle: 'text', breadcrumbsVisible: false});

    assert.equal(getValue(config, store(), 'breadcrumbsStyle'), 'text');
    assert.equal(getValue(config, store({breadcrumbsStyle: null}), 'breadcrumbsStyle'), 'text');
    assert.equal(getValue(config, store(), 'breadcrumbsVisible'), false);
    assert.equal(getValue(config, null, 'breadcrumbsStyle'), 'text');
});

test('a user choice applies while users may change the option', () => {
    const config = store({breadcrumbsStyle: 'chips'});

    assert.equal(getValue(config, store({breadcrumbsStyle: 'text'}), 'breadcrumbsStyle'), 'text');
    assert.equal(getValue(config, store({breadcrumbsVisible: false}), 'breadcrumbsVisible'), false);
});

test('a user choice is ignored once users may no longer change the option', () => {
    const config = store({breadcrumbsStyle: 'chips', breadcrumbsStyleUserEditable: false});

    assert.equal(getValue(config, store({breadcrumbsStyle: 'text'}), 'breadcrumbsStyle'), 'chips');
});

test('the trail shows when Breadcrumbs is on and shown for the user', () => {
    assert.equal(isShown(store(), store()), true);
    assert.equal(isShown(store({breadcrumbsEnabled: false}), store()), false);
    assert.equal(isShown(store(), store({breadcrumbsVisible: false})), false);
    assert.equal(isShown(store({breadcrumbsVisible: false}), store()), false);
    assert.equal(isShown(store({breadcrumbsVisible: false}), store({breadcrumbsVisible: true})), true);
    assert.equal(isShown(
        store({breadcrumbsVisible: false, breadcrumbsVisibleUserEditable: false}),
        store({breadcrumbsVisible: true}),
    ), false);
});

test('users see the options the administrator lets them change, in order', () => {
    assert.deepEqual(getUserOptionList(store()), ['breadcrumbsVisible', 'breadcrumbsStyle']);
    assert.deepEqual(getUserOptionList(store({breadcrumbsVisibleUserEditable: false})), ['breadcrumbsStyle']);
    assert.deepEqual(getUserOptionList(store({
        breadcrumbsVisibleUserEditable: false,
        breadcrumbsStyleUserEditable: false,
    })), []);
});

test('users see no option while Breadcrumbs is off', () => {
    assert.deepEqual(getUserOptionList(store({breadcrumbsEnabled: false})), []);
});

test('a choice equal to the administrator value is not stored', () => {
    const config = store({breadcrumbsStyle: 'text'});

    assert.equal(toStoredValue(config, 'breadcrumbsStyle', 'text'), null);
    assert.equal(toStoredValue(config, 'breadcrumbsStyle', 'chips'), 'chips');
    assert.equal(toStoredValue(store(), 'breadcrumbsVisible', true), null);
    assert.equal(toStoredValue(store(), 'breadcrumbsVisible', false), false);
});

test('the administration page starts from the usual behaviour', () => {
    assert.deepEqual(getDefaultSettings(), {
        breadcrumbsEnabled: true,
        breadcrumbsVisible: true,
        breadcrumbsVisibleUserEditable: true,
        breadcrumbsStyle: 'chips',
        breadcrumbsStyleUserEditable: true,
    });
});
