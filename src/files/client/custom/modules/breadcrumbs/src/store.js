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

import {addEntry, updateEntry, parseEntries} from 'breadcrumbs:helpers/trail';

/** Storage key prefix; the user ID follows. */
const PREFIX = 'breadcrumbs-trail-';

/**
 * The trail of one user, kept in the browser (localStorage): nothing is sent to the server, and
 * every tab of the user shares it. Each tab keeps its own current step.
 */
class TrailStore {

    /**
     * @param {string} userId
     */
    constructor(userId) {
        /** @private */
        this.storageKey = PREFIX + userId;

        /** @private @type {Set<function()>} */
        this.listeners = new Set();

        /**
         * The step of the screen this tab shows.
         * @type {string|null}
         */
        this.currentUid = null;

        /**
         * The step of the screen this tab shows, while it is still shown: EspoCRM sets the title
         * again on the same screen (after a save, a modal…), which updates this step.
         * @private @type {string|null}
         */
        this.visitUid = null;

        /**
         * Records deleted in this tab: EspoCRM still refreshes their page title after the
         * deletion, before leaving the page; they come back only after another navigation.
         * @private @type {Set<string>}
         */
        this.deletedKeys = new Set();

        /** @private @type {import('breadcrumbs:helpers/trail').Entry[]} */
        this.entries = this.read();

        window.addEventListener('storage', event => {
            if (event.key !== this.storageKey) {
                return;
            }

            this.entries = this.read();
            this.emit();
        });
    }

    /**
     * @return {import('breadcrumbs:helpers/trail').Entry[]} Oldest first.
     */
    getEntries() {
        return this.entries;
    }

    /**
     * @param {import('breadcrumbs:helpers/trail').Entry} entry
     * @param {{current?: boolean}} [options] Whether it is the screen this tab now shows.
     */
    add(entry, options = {}) {
        if (this.deletedKeys.has(entry.key)) {
            return;
        }

        // Another tab may have written since: start from what is stored.
        const stored = this.read();
        const now = Date.now();

        const updated = options.current && this.visitUid ?
            updateEntry(stored, this.visitUid, entry, now) : null;

        let uid = this.visitUid;

        if (updated) {
            this.entries = updated;
        } else {
            const result = addEntry(stored, entry, now, newUid());

            this.entries = result.list;
            uid = result.uid;
        }

        if (options.current) {
            this.currentUid = uid;
            this.visitUid = uid;
        }

        this.write();
        this.emit();
    }

    /**
     * @param {string} key
     * @param {{deleted?: boolean}} [options] Whether the record was deleted.
     */
    remove(key, options = {}) {
        if (options.deleted) {
            this.deletedKeys.add(key);
        }

        const entries = this.read();

        if (!entries.some(entry => entry.key === key)) {
            return;
        }

        this.entries = entries.filter(entry => entry.key !== key);
        this.write();
        this.emit();
    }

    /**
     * @param {string} key
     * @return {import('breadcrumbs:helpers/trail').Entry|null} The last step of the screen.
     */
    find(key) {
        for (let i = this.entries.length - 1; i >= 0; i--) {
            if (this.entries[i].key === key) {
                return this.entries[i];
            }
        }

        return null;
    }

    /**
     * This tab shows a screen the trail does not record.
     */
    clearCurrent() {
        if (this.currentUid === null) {
            return;
        }

        this.currentUid = null;
        this.emit();
    }

    /**
     * Called on each navigation: the next screen is a new visit.
     */
    startVisit() {
        this.visitUid = null;
        this.deletedKeys.clear();
    }

    clear() {
        this.entries = [];

        try {
            localStorage.removeItem(this.storageKey);
        } catch (e) {}

        this.emit();
    }

    /**
     * @param {function()} listener
     * @return {function()} Unsubscribes.
     */
    subscribe(listener) {
        this.listeners.add(listener);

        return () => this.listeners.delete(listener);
    }

    /** @private */
    emit() {
        for (const listener of [...this.listeners]) {
            try {
                listener();
            } catch (e) {
                console.warn('Breadcrumbs:', e);
            }
        }
    }

    /** @private */
    read() {
        try {
            return parseEntries(localStorage.getItem(this.storageKey));
        } catch (e) {
            return this.entries || [];
        }
    }

    /** @private */
    write() {
        try {
            localStorage.setItem(this.storageKey, JSON.stringify(this.entries));
        } catch (e) {}
    }
}

/** @type {Map<string, TrailStore>} */
const stores = new Map();

/**
 * @return {string}
 */
function newUid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/**
 * @param {string} userId
 * @return {TrailStore}
 */
export function getStore(userId) {
    let store = stores.get(userId);

    if (!store) {
        store = new TrailStore(userId);
        stores.set(userId, store);
    }

    return store;
}
