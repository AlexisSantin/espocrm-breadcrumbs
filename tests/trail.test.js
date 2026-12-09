import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
    entryFromRoute,
    entryFromRecord,
    addEntry,
    updateEntry,
    parseEntries,
    groupByDay,
    normalizeUrl,
    MAX_ENTRIES,
} from '../src/files/client/custom/modules/breadcrumbs/src/helpers/trail.js';

const context = {
    appName: 'EspoCRM',
    home: 'Accueil',
    administration: 'Administration',
    isEntity: scope => ['Contact', 'Account', 'Opportunity'].includes(scope),
    scopeLabel: scope => `P:${scope}`,
    scopeName: scope => `S:${scope}`,
    recordLabel: (scope, id) => (scope === 'Account' && id === '1' ? 'ACME' : null),
};

test('a record page is a record step named by its title', () => {
    const entry = entryFromRoute({
        url: '#Contact/view/abc', controller: 'Contact', action: 'view', options: {id: 'abc'}, title: 'Emma Leroy',
    }, context);

    assert.deepEqual(entry, {
        key: 'record:Contact:abc', href: '#Contact/view/abc', label: 'Emma Leroy',
        kind: 'record', scope: 'Contact', id: 'abc',
    });
});

test('a list, with or without /list, is the same screen', () => {
    const a = entryFromRoute({url: '#Account', controller: 'Account', action: null, title: 'Comptes'}, context);
    const b = entryFromRoute({url: '#Account/list', controller: 'Account', action: 'list', title: 'Comptes'}, context);

    assert.equal(a.key, 'list:Account');
    assert.equal(b.key, 'list:Account');
    assert.equal(a.href, '#Account');
    assert.equal(a.kind, 'list');
});

test('the application name is not a label: the scope label replaces it', () => {
    const entry = entryFromRoute({url: '#Account', controller: 'Account', action: null, title: 'EspoCRM'}, context);

    assert.equal(entry.label, 'P:Account');
});

test('home, whatever its URL', () => {
    for (const url of ['#', '', '#Home']) {
        const entry = entryFromRoute({url, controller: 'Home', action: null, title: 'EspoCRM'}, context);

        assert.equal(entry.key, 'home');
        assert.equal(entry.label, 'Accueil');
        assert.equal(entry.href, '#');
    }
});

test('Administration pages are admin steps, told apart by page', () => {
    const entry = entryFromRoute({
        url: '#Admin/entityManager/', controller: 'Admin', action: 'page', options: {page: 'entityManager'},
        title: 'Gestionnaire des Entités',
    }, context);

    assert.deepEqual(entry, {
        key: 'admin:entityManager', href: '#Admin/entityManager', label: 'Gestionnaire des Entités', kind: 'admin',
    });

    const index = entryFromRoute({url: '#Admin', controller: 'Admin', action: null, title: 'EspoCRM'}, context);

    assert.equal(index.label, 'Administration');
    assert.equal(index.key, 'admin:');
});

test('an Administration page about an entity is named and keyed with it', () => {
    const route = (url, title) => entryFromRoute({url, controller: 'Admin', action: 'page', title}, context);

    const contact = route('#Admin/fieldManager/scope=Contact', 'Field Manager');
    const account = route('#Admin/fieldManager/scope=Account', 'Field Manager');

    assert.equal(contact.label, 'Field Manager · S:Contact');
    assert.equal(account.label, 'Field Manager · S:Account');
    assert.notEqual(contact.key, account.key);

    // The list and detail layouts of Contact are the same screen, reopened as last seen.
    const list = route('#Admin/layouts/scope=Contact&type=list', 'Layouts');
    const detail = route('#Admin/layouts/scope=Contact&type=detail', 'Layouts');

    assert.equal(list.key, detail.key);
    assert.equal(detail.href, '#Admin/layouts/scope=Contact&type=detail');

    // No repetition when the title already names the entity.
    assert.equal(route('#Admin/entityManager/scope=Contact', 'S:Contact').label, 'S:Contact');

    // A scope that is not a scope name is ignored.
    assert.equal(route('#Admin/fieldManager/scope=<b>', 'Field Manager').label, 'Field Manager');
});

test('creation, edition, login and logout are not screens to go back to', () => {
    for (const action of ['create', 'edit', 'login', 'logout']) {
        assert.equal(entryFromRoute({url: '#Contact/' + action, controller: 'Contact', action, title: 'x'}, context), null);
    }

    assert.equal(entryFromRoute({url: '#views/x', controller: null, action: null, title: 'x'}, context), null);
});

test('a module screen is the same screen whatever its mode, reopened as last seen', () => {
    const month = entryFromRoute({url: '#Calendar', controller: 'Calendar', action: null, title: 'Calendrier'}, context);
    const week = entryFromRoute({
        url: '#Calendar/show/mode=agendaWeek', controller: 'Calendar', action: 'show', title: 'Calendrier',
    }, context);

    assert.deepEqual(month, {key: 'page:Calendar', href: '#Calendar', label: 'Calendrier', kind: 'page', scope: 'Calendar'});
    assert.equal(week.key, month.key);
    assert.equal(week.href, '#Calendar/show/mode=agendaWeek');
});

test('a related list is named after its record', () => {
    const related = entryFromRoute({
        url: '#Account/related/1/contacts', controller: 'Account', action: 'related', options: {id: '1', link: 'contacts'},
        title: 'Contacts',
    }, context);

    assert.equal(related.kind, 'page');
    assert.equal(related.key, '#Account/related/1/contacts');
    assert.equal(related.label, 'ACME · Contacts');

    const unknown = entryFromRoute({
        url: '#Account/related/2/contacts', controller: 'Account', action: 'related', options: {id: '2', link: 'contacts'},
        title: 'Contacts',
    }, context);

    assert.equal(unknown.label, 'S:Account · Contacts');
});

test('a record seen in a modal', () => {
    assert.deepEqual(entryFromRecord({scope: 'Opportunity', id: 'o1', name: ' Renouvellement '}), {
        key: 'record:Opportunity:o1', href: '#Opportunity/view/o1', label: 'Renouvellement',
        kind: 'record', scope: 'Opportunity', id: 'o1', modal: true,
    });
    assert.equal(entryFromRecord({scope: 'Opportunity', id: 'o1', name: null}).label, 'o1');
    assert.equal(entryFromRecord({scope: 'Opportunity', id: ''}), null);
});

const a = {key: 'a', href: '#a', label: 'A', kind: 'page'};
const b = {key: 'b', href: '#b', label: 'B', kind: 'page'};

/** Adds entries in turn; uids u1, u2… */
const history = (...entries) => entries.reduce(
    (list, entry, i) => addEntry(list, entry, i + 1, 'u' + (i + 1)).list,
    [],
);

test('a history: a screen seen again is a new step, the earlier one stays', () => {
    const list = history(a, b, {...a, label: 'A2'});

    assert.deepEqual(list.map(e => [e.key, e.label, e.uid, e.at]), [
        ['a', 'A', 'u1', 1], ['b', 'B', 'u2', 2], ['a', 'A2', 'u3', 3],
    ]);
});

test('the same screen seen again right away is one step, updated', () => {
    const first = addEntry([], a, 1, 'u1');
    const again = addEntry(first.list, {...a, label: 'A2'}, 2, 'u2');

    assert.equal(again.uid, 'u1');
    assert.deepEqual(again.list.map(e => [e.uid, e.label, e.at]), [['u1', 'A2', 2]]);
});

test('the step of a visit is updated in place, even with steps after it', () => {
    const list = history(a, b);

    assert.deepEqual(updateEntry(list, 'u1', {...a, label: 'A2'}, 5).map(e => [e.uid, e.label, e.at]), [
        ['u1', 'A2', 5], ['u2', 'B', 2],
    ]);

    // Gone, or another screen: not this visit any more.
    assert.equal(updateEntry(list, 'u9', a, 5), null);
    assert.equal(updateEntry(list, 'u1', b, 5), null);
});

test('a record seen as a full page then right away in a modal stays one full page step', () => {
    const page = entryFromRoute({
        url: '#Contact/view/c', controller: 'Contact', action: 'view', options: {id: 'c'}, title: 'C',
    }, context);
    const modal = entryFromRecord({scope: 'Contact', id: 'c', name: 'C'});

    const pageThenModal = history(page, modal);

    assert.equal(pageThenModal.length, 1);
    assert.equal(pageThenModal[0].modal, undefined);

    // The quick view, then the full record from it.
    const modalThenPage = history(modal, page);

    assert.equal(modalThenPage.length, 1);
    assert.equal(modalThenPage[0].modal, undefined);

    // Later in a modal: a step of its own.
    const later = history(page, b, modal);

    assert.deepEqual(later.map(e => [e.key, e.modal]), [
        ['record:Contact:c', undefined], ['b', undefined], ['record:Contact:c', true],
    ]);
});

test('keeps the last 30 steps', () => {
    let list = [];

    for (let i = 0; i < 40; i++) {
        list = addEntry(list, i % 2 ? a : b, i, 'u' + i).list;
    }

    assert.equal(list.length, MAX_ENTRIES);
    assert.equal(list[0].uid, 'u10');
    assert.equal(list[MAX_ENTRIES - 1].uid, 'u39');
});

test('stored data is checked', () => {
    assert.deepEqual(parseEntries(null), []);
    assert.deepEqual(parseEntries('not json'), []);
    assert.deepEqual(parseEntries('{"a":1}'), []);

    const good = {key: 'a', uid: 'u1', href: '#a', label: 'A', kind: 'page', at: 1};
    const bad = [
        {key: 'f', uid: '', href: '#f', label: 'F', kind: 'page'},
        {key: 'b', href: 'javascript:alert(1)', label: 'B', kind: 'page'},
        {key: 'c', href: '#c', label: 'C', kind: 'other'},
        {key: '', href: '#d', label: 'D', kind: 'page'},
        {key: 'e', href: '#e', label: 5, kind: 'page'},
        null,
    ];

    assert.deepEqual(parseEntries(JSON.stringify([good, ...bad])), [good]);

    // Stored by 0.1.0, without identifiers.
    const old = {key: 'b', href: '#b', label: 'B', kind: 'page', at: 7};

    assert.equal(parseEntries(JSON.stringify([old]))[0].uid, 'b@7');
});

test('groups by day, most recent first', () => {
    const list = [
        {key: 'a', at: 1}, {key: 'b', at: 2}, {key: 'c', at: 3}, {key: 'd'},
    ];
    const dayOf = at => (at < 3 ? '2026-12-08' : '2026-12-09');

    assert.deepEqual(groupByDay(list, dayOf).map(g => [g.day, g.entries.map(e => e.key)]), [
        ['', ['d']], ['2026-12-09', ['c']], ['2026-12-08', ['b', 'a']],
    ]);
});

test('normalizes URLs', () => {
    assert.equal(normalizeUrl('#Admin/'), '#Admin');
    assert.equal(normalizeUrl('Admin'), '#Admin');
    assert.equal(normalizeUrl(''), '#');
    assert.equal(normalizeUrl(undefined), '#');
});
