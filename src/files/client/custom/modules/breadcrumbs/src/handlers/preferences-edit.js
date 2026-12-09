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

import {insertField} from 'breadcrumbs:helpers/preferences-layout';

/**
 * Preferences: adds the style of the trail (chips or text) to the User Interface block,
 * below the theme.
 *
 * The field is inserted into EspoCRM's own layout of the page instead of replacing it, so the
 * page keeps what a later EspoCRM version adds to it. If anything fails, the page stays as
 * EspoCRM made it.
 */
export default class BreadcrumbsPreferencesHandler {

    /**
     * @param {import('views/record/edit').default} view
     */
    constructor(view) {
        this.view = view;
    }

    process() {
        const view = /** @type {Object.<string, *>} */ this.view;

        try {
            if (view.detailLayout) {
                // The layout was read before this handler ran (it was cached): the fields are
                // built again, before the page is first shown.
                const layout = Espo.Utils.cloneDeep(view.detailLayout);

                if (!insertField(layout)) {
                    return;
                }

                view.detailLayout = layout;
                view.gridLayout = null;
                view.createMiddleView();

                return;
            }

            const modify = view.modifyDetailLayout.bind(view);

            view.hasModifyDetailLayout = true;

            view.modifyDetailLayout = layout => {
                modify(layout);
                insertField(layout);
            };
        } catch (e) {
            console.warn('Breadcrumbs: the preference could not be added to the page.', e);
        }
    }
}
