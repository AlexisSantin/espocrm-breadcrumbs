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

import SettingsEditRecordView from 'views/settings/record/edit';
import {ENABLED, OPTION_LIST, getDefaultSettings, userEditableParam} from 'breadcrumbs:helpers/options';

/**
 * Administration › Breadcrumbs: switches Breadcrumbs on or off, gives each option a value for
 * everyone and lets users change it or not. The options show only while Breadcrumbs is on.
 */
export default class BreadcrumbsSettingsView extends SettingsEditRecordView {

    layoutName = 'breadcrumbs'

    setup() {
        // Settings never saved yet show the values that apply.
        const defaults = getDefaultSettings();

        for (const [name, value] of Object.entries(defaults)) {
            if (typeof this.model.get(name) !== typeof value) {
                this.model.set(name, value);
            }
        }

        const visibleWhenEnabled = {
            visible: {
                conditionGroup: [
                    {
                        attribute: ENABLED,
                        type: 'isTrue',
                    },
                ],
            },
        };

        const fields = {};

        for (const name of OPTION_LIST) {
            fields[name] = visibleWhenEnabled;
            fields[userEditableParam(name)] = visibleWhenEnabled;
        }

        this.dynamicLogicDefs = {
            fields: fields,
            panels: {
                breadcrumbsOptions: visibleWhenEnabled,
            },
        };

        super.setup();
    }
}
