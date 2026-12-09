/************************************************************************
 * This file is part of Breadcrumbs for EspoCRM.
 *
 * Copyright (C) 2026 Alexis SANTIN
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 ************************************************************************/

/**
 * The trail itself, without EspoCRM: what a screen becomes in the trail, and how a step is added.
 * Kept free of imports so that it can be tested outside the browser.
 */

/** How many screens the trail keeps. */
export const MAX_ENTRIES = 30;

/** Kinds of steps. */
export const KINDS = ['record', 'list', 'admin', 'home', 'page'];

/** A scope name, as EspoCRM writes them. */
const SCOPE_PATTERN = /^[A-Za-z][A-Za-z0-9_]*$/;

/** Routes that are not screens one would go back to. */
const SKIPPED_ACTIONS = ['login', 'logout', 'logoutWait', 'create', 'edit', 'clearCache', 'merge'];

/**
 * @typedef {Object} Entry
 * @property {string} key Identifies the screen: the same screen seen twice in a row is one step.
 * @property {string} [uid] Identifies the step (one visit): a screen may be in the trail several
 *   times.
 * @property {string} href The link of the step (a hash URL).
 * @property {string} label The name shown.
 * @property {'record'|'list'|'admin'|'home'|'page'} kind
 * @property {string} [scope] The scope, for the icon and the access check.
 * @property {string} [id] The record ID.
 * @property {boolean} [modal] Seen in a modal (quick view), not as a full page.
 * @property {number} [at] When it was seen (milliseconds).
 */

/**
 * @param {string} url A hash URL, as the router gives it.
 * @return {string}
 */
export function normalizeUrl(url) {
    let value = typeof url === 'string' ? url.trim() : '';

    if (value.startsWith('#')) {
        value = value.slice(1);
    }

    value = value.replace(/\/+$/, '');

    return '#' + value;
}

/**
 * The step of the screen the router just showed.
 *
 * @param {{
 *     url: string,
 *     controller?: string|null,
 *     action?: string|null,
 *     options?: Object|null,
 *     title?: string|null,
 * }} route
 * @param {{
 *     appName: string,
 *     home: string,
 *     administration: string,
 *     isEntity: function(string): boolean,
 *     scopeLabel: function(string): string,
 *     scopeName: function(string): string,
 *     recordLabel?: function(string, string): string|null,
 * }} context scopeLabel gives the plural, scopeName the singular; recordLabel the name of a
 *   record already in the trail.
 * @return {Entry|null} Null for what is not a screen to go back to (login, creation, edition).
 */
export function entryFromRoute(route, context) {
    const url = normalizeUrl(route.url);
    const controller = typeof route.controller === 'string' ? route.controller : '';
    const action = typeof route.action === 'string' ? route.action : null;
    const options = route.options && typeof route.options === 'object' ? route.options : {};
    const rawTitle = typeof route.title === 'string' ? route.title.trim() : '';
    const title = rawTitle && rawTitle !== context.appName ? rawTitle : '';

    if (action && SKIPPED_ACTIONS.includes(action)) {
        return null;
    }

    if (url === '#' || url === '#Home' || controller === 'Home') {
        return {key: 'home', href: '#', label: context.home, kind: 'home', scope: 'Home'};
    }

    if (!controller || !SCOPE_PATTERN.test(controller)) {
        return null;
    }

    if (controller === 'Admin') {
        return adminEntry(url, title, context);
    }

    const isEntity = context.isEntity(controller);

    if (isEntity && action === 'view' && typeof options.id === 'string' && options.id) {
        const id = options.id;

        return {
            key: recordKey(controller, id),
            href: '#' + controller + '/view/' + id,
            label: title || id,
            kind: 'record',
            scope: controller,
            id: id,
        };
    }

    const isPlainList = url === '#' + controller || url === '#' + controller + '/list';

    if (isEntity && (!action || action === 'list' || action === 'index') && isPlainList) {
        return {
            key: 'list:' + controller,
            href: '#' + controller,
            label: title || context.scopeLabel(controller),
            kind: 'list',
            scope: controller,
        };
    }

    if (isEntity && action === 'related' && typeof options.id === 'string' && options.id) {
        // "Contacts" alone would read as the list of all contacts: the record comes first.
        const parent = (context.recordLabel && context.recordLabel(controller, options.id)) ||
            context.scopeName(controller);

        return {
            key: url,
            href: url,
            label: parent + ' · ' + (title || context.scopeLabel(controller)),
            kind: 'page',
            scope: controller,
        };
    }

    // A module screen (Calendar…) is the same screen whatever its mode or date: moving inside it
    // updates its step, and the step reopens it as last seen.
    return {
        key: isEntity ? url : 'page:' + controller,
        href: url,
        label: title || context.scopeLabel(controller),
        kind: 'page',
        scope: controller,
    };
}

/**
 * An Administration page, told apart by page and entity (the Contact fields are not the Account
 * fields) and named after both.
 *
 * @param {string} url Normalized.
 * @param {string} title
 * @param {{administration: string, scopeName: function(string): string}} context
 * @return {Entry}
 */
function adminEntry(url, title, context) {
    const parts = url.slice(1).split('/');
    const page = parts[1] || '';
    const params = parseParams(parts.slice(2).join('/'));
    const scope = typeof params.scope === 'string' && SCOPE_PATTERN.test(params.scope) ? params.scope : '';

    let label = title || context.administration;

    if (scope) {
        const scopeName = context.scopeName(scope);

        if (scopeName && !label.includes(scopeName)) {
            label += ' · ' + scopeName;
        }
    }

    return {
        key: 'admin:' + page + (scope ? ':' + scope : ''),
        href: url,
        label: label,
        kind: 'admin',
    };
}

/**
 * @param {string} value Like `scope=Contact&type=list`.
 * @return {Object.<string, string>}
 */
function parseParams(value) {
    /** @type {Object.<string, string>} */
    const params = {};

    for (const item of value.split('&')) {
        const index = item.indexOf('=');

        if (index <= 0) {
            continue;
        }

        let paramValue = item.slice(index + 1);

        try {
            paramValue = decodeURIComponent(paramValue);
        } catch (e) {}

        params[item.slice(0, index)] = paramValue;
    }

    return params;
}

/**
 * The key of the step of a record.
 *
 * @param {string} scope
 * @param {string} id
 * @return {string}
 */
export function recordKey(scope, id) {
    return 'record:' + scope + ':' + id;
}

/**
 * The step of a record seen in a modal (quick view, quick edit).
 *
 * @param {{scope: string, id: string, name?: string|null}} record
 * @return {Entry|null}
 */
export function entryFromRecord(record) {
    if (!record || typeof record.scope !== 'string' || typeof record.id !== 'string' || !record.id) {
        return null;
    }

    const name = typeof record.name === 'string' && record.name.trim() ? record.name.trim() : record.id;

    return {
        key: recordKey(record.scope, record.id),
        href: '#' + record.scope + '/view/' + record.id,
        label: name,
        kind: 'record',
        scope: record.scope,
        id: record.id,
        modal: true,
    };
}

/**
 * Adds a visit at the end. The trail is a history: a screen seen again is a new step, and the
 * earlier steps stay where they are. Only the same screen seen again right away (a reload, the
 * quick view of the record just shown…) stays one step, updated.
 *
 * @param {Entry[]} list
 * @param {Entry} entry
 * @param {number} now
 * @param {string} uid The identifier of the new step.
 * @return {{list: Entry[], uid: string}} A new list, and the step of this visit.
 */
export function addEntry(list, entry, now, uid) {
    const last = list[list.length - 1];

    if (last && last.key === entry.key && typeof last.uid === 'string') {
        const updated = updateEntry(list, last.uid, entry, now);

        if (updated) {
            return {list: updated, uid: last.uid};
        }
    }

    const added = {...entry, uid: uid, at: now};

    if (!added.modal) {
        delete added.modal;
    }

    return {list: list.concat([added]).slice(-MAX_ENTRIES), uid: uid};
}

/**
 * Updates a step with what is now known of its screen (the title comes after the page, the page
 * is shown again). A step seen as a full page stays one when its record then shows in a modal.
 *
 * @param {Entry[]} list
 * @param {string} uid
 * @param {Entry} entry Of the same screen.
 * @param {number} now
 * @return {Entry[]|null} A new list; null if the step is gone or is of another screen.
 */
export function updateEntry(list, uid, entry, now) {
    const index = list.findIndex(item => item.uid === uid);

    if (index === -1 || list[index].key !== entry.key) {
        return null;
    }

    const updated = {...entry, uid: uid, at: now};

    if (!entry.modal || !list[index].modal) {
        delete updated.modal;
    }

    return list.slice(0, index).concat([updated], list.slice(index + 1));
}

/**
 * Whether a stored value is a step this version can show (the storage is the user's browser).
 *
 * @param {*} item
 * @return {boolean}
 */
export function isValidEntry(item) {
    return !!item &&
        typeof item === 'object' &&
        typeof item.key === 'string' && item.key !== '' &&
        typeof item.href === 'string' && item.href.startsWith('#') &&
        typeof item.label === 'string' &&
        KINDS.includes(item.kind) &&
        (item.uid === undefined || (typeof item.uid === 'string' && item.uid !== '')) &&
        (item.scope === undefined || typeof item.scope === 'string') &&
        (item.at === undefined || typeof item.at === 'number');
}

/**
 * Reads stored steps, dropping what is not valid.
 *
 * @param {string|null} raw
 * @return {Entry[]}
 */
export function parseEntries(raw) {
    if (!raw) {
        return [];
    }

    try {
        const data = JSON.parse(raw);

        if (!Array.isArray(data)) {
            return [];
        }

        // Steps stored by 0.1.0 have no identifier; their keys were unique.
        return data
            .filter(isValidEntry)
            .slice(-MAX_ENTRIES)
            .map(item => item.uid ? item : {...item, uid: item.key + '@' + (item.at || 0)});
    } catch (e) {
        return [];
    }
}

/**
 * Groups the steps by day, most recent first.
 *
 * @param {Entry[]} list Oldest first, as stored.
 * @param {function(number): string} dayOf The day (YYYY-MM-DD) of a time, in the user's time zone.
 * @return {{day: string, entries: Entry[]}[]}
 */
export function groupByDay(list, dayOf) {
    /** @type {{day: string, entries: Entry[]}[]} */
    const groups = [];

    for (const entry of [...list].reverse()) {
        const day = typeof entry.at === 'number' ? dayOf(entry.at) : '';
        const last = groups[groups.length - 1];

        if (last && last.day === day) {
            last.entries.push(entry);

            continue;
        }

        groups.push({day: day, entries: [entry]});
    }

    return groups;
}
