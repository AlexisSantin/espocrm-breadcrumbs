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

import {entryFromRecord, recordKey} from 'breadcrumbs:helpers/trail';
import {getStore} from 'breadcrumbs:store';
import {isShown} from 'breadcrumbs:helpers/options';

/**
 * Records a record seen in a modal (quick view, quick edit): those screens change no URL, so the
 * router does not see them. A record being created is not recorded. A record deleted from its
 * page or its quick view leaves the trail.
 */
export default class BreadcrumbsRecordHandler {

    /**
     * @param {import('views/record/detail').default|import('views/record/edit').default} view
     */
    constructor(view) {
        this.view = view;
    }

    process() {
        const view = /** @type {Object.<string, *>} */ this.view;

        try {
            const user = view.getUser();

            // No trail in the portal.
            if (!user.id || (typeof user.isPortal === 'function' && user.isPortal())) {
                return;
            }

            const model = view.model;

            if (model && model.id && (model.entityType || view.scope)) {
                const key = recordKey(model.entityType || view.scope, model.id);

                // On the model, not the view: EspoCRM leaves the record page before the deletion
                // is confirmed.
                model.once('destroy', () => getStore(user.id).remove(key, {deleted: true}));
            }

            // The trail hidden for this user: nothing is recorded (a deleted record still leaves
            // what was recorded before).
            if (!isShown(view.getConfig(), view.getPreferences())) {
                return;
            }

            view.once('after:render', () => {
                try {
                    this.record();
                } catch (e) {
                    console.warn('Breadcrumbs: modal not recorded.', e);
                }
            });
        } catch (e) {
            console.warn('Breadcrumbs: modal not recorded.', e);
        }
    }

    /**
     * @private
     */
    record() {
        const view = /** @type {Object.<string, *>} */ this.view;
        const element = view.element || (view.$el && view.$el[0]);

        if (!(element instanceof HTMLElement) || !element.closest('.modal')) {
            return;
        }

        const model = view.model;

        if (!model || !model.id || (typeof model.isNew === 'function' && model.isNew())) {
            return;
        }

        const userId = view.getUser().id;

        if (!userId) {
            return;
        }

        const nameAttribute = view.nameAttribute || 'name';

        const entry = entryFromRecord({
            scope: model.entityType || view.scope,
            id: model.id,
            name: model.get(nameAttribute),
        });

        if (entry) {
            getStore(userId).add(entry);
        }
    }
}
