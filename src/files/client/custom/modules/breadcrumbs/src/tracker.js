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

import {entryFromRoute, recordKey} from 'breadcrumbs:helpers/trail';
import {getStore} from 'breadcrumbs:store';
import {isShown} from 'breadcrumbs:helpers/options';

/**
 * Records each screen once it is shown.
 *
 * EspoCRM sets the page title of every screen after showing it (the record name, the list name,
 * the Administration page…), whatever the module that made it: the trail takes that moment and
 * that title, with the route the router followed. Installed once per page load; the view that
 * installed it lends its helpers (the navbar is made again on some changes).
 */

/**
 * @type {{
 *     view: import('view').default|null,
 *     userId: string|null,
 *     installed: boolean,
 *     pending: {key: string, userId: string}|null,
 * }}
 */
const state = {
    view: null,
    userId: null,
    installed: false,
    // A record being opened: if EspoCRM shows its error page instead (deleted, no access), the
    // step goes.
    pending: null,
};

/**
 * @param {import('view').default} view A view of the navbar.
 */
export function install(view) {
    state.view = view;
    state.userId = view.getUser().id || null;

    if (state.installed) {
        return;
    }

    const pageTitle = view.getHelper().pageTitle;
    const router = view.getRouter();

    if (!pageTitle || typeof pageTitle.setTitle !== 'function' || !router) {
        return;
    }

    state.installed = true;

    const setTitle = pageTitle.setTitle;

    pageTitle.setTitle = function (title, ...rest) {
        const result = setTitle.call(this, title, ...rest);

        try {
            capture(title);
        } catch (e) {
            console.warn('Breadcrumbs: screen not recorded.', e);
        }

        return result;
    };

    router.on('routed', (/** {controller?: string, action?: string, options?: Object} */route) => {
        state.pending = null;

        if (state.userId) {
            getStore(state.userId).startVisit();
        }

        if (!route) {
            return;
        }

        if (route.action === 'logout' && state.userId) {
            // The trail stays on the computer otherwise; another user may sit there next.
            getStore(state.userId).clear();

            return;
        }

        // A screen the trail does not record (a form to create or edit a record…): no step is
        // the current one any more.
        try {
            if (state.view && state.userId && !entryFor(state.view, '')) {
                getStore(state.userId).clearCurrent();
            }
        } catch (e) {
            console.warn('Breadcrumbs:', e);
        }

        const id = route.options && route.options.id;

        if (route.action === 'view' && route.controller && typeof id === 'string' && id && state.userId) {
            state.pending = {key: recordKey(route.controller, id), userId: state.userId};
        }
    });

    // The first screen may have been shown before the navbar.
    if (typeof pageTitle.title === 'string' && router.getLast && router.getLast()) {
        capture(pageTitle.title);
    }
}

/**
 * @param {import('view').default} view
 */
export function uninstall(view) {
    if (state.view !== view) {
        return;
    }

    state.view = null;

    const pending = state.pending;

    if (!pending) {
        return;
    }

    // EspoCRM shows its 404 and 403 pages on the whole window, without the navbar.
    setTimeout(() => {
        if (state.pending !== pending || document.querySelector('#navbar .navbar')) {
            return;
        }

        state.pending = null;
        getStore(pending.userId).remove(pending.key);
    }, 0);
}

/**
 * @param {string} title
 */
function capture(title) {
    const view = state.view;

    if (!view) {
        return;
    }

    const userId = view.getUser().id;

    if (!userId) {
        return;
    }

    state.userId = userId;

    // The trail hidden for this user: nothing is recorded.
    if (!isShown(view.getConfig(), view.getPreferences())) {
        return;
    }

    const entry = entryFor(view, title);

    if (!entry) {
        return;
    }

    if (state.pending && state.pending.key === entry.key) {
        state.pending = null;
    }

    getStore(userId).add(entry, {current: true});
}

/**
 * The step of the screen the router shows.
 *
 * @param {import('view').default} view
 * @param {string} title
 * @return {import('breadcrumbs:helpers/trail').Entry|null} Null for a screen the trail does not record.
 */
function entryFor(view, title) {
    const router = view.getRouter();
    const route = (router.getLast && router.getLast()) || {};

    const metadata = view.getMetadata();
    const language = view.getLanguage();
    const store = getStore(view.getUser().id);

    return entryFromRoute({
        url: router.getCurrentUrl(),
        controller: route.controller,
        action: route.action,
        options: route.options,
        title: title,
    }, {
        appName: view.getConfig().get('applicationName') || 'EspoCRM',
        home: language.translate('Home'),
        administration: language.translate('Administration'),
        isEntity: scope => !!metadata.get(['scopes', scope, 'entity']),
        scopeLabel: scope => language.translate(scope, 'scopeNamesPlural'),
        scopeName: scope => language.translate(scope, 'scopeNames'),
        recordLabel: (scope, id) => {
            const record = store.find(recordKey(scope, id));

            return record ? record.label : null;
        },
    });
}
