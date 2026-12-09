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

/** The preference field. */
const FIELD = 'breadcrumbsStyle';

/**
 * Adds the preference to the Preferences layout below the theme (the User Interface block): in
 * the free cell of the next row, else on a row of its own; without a theme field, in a block of
 * its own at the end.
 *
 * @param {Object[]} layout Panels of a record layout.
 * @return {boolean} Whether the field was added.
 */
export function insertField(layout) {
    if (!Array.isArray(layout)) {
        return false;
    }

    const isCell = (cell, name) => !!cell && typeof cell === 'object' && cell.name === name;
    const hasCell = (row, name) => Array.isArray(row) && row.some(cell => isCell(cell, name));

    if (layout.some(panel => (panel.rows || []).some(row => hasCell(row, FIELD)))) {
        return false;
    }

    const cell = {name: FIELD};

    for (const panel of layout) {
        const rows = panel.rows || [];
        const index = rows.findIndex(row => hasCell(row, 'theme'));

        if (index === -1) {
            continue;
        }

        const next = rows[index + 1];

        // EspoCRM 10.1 leaves the first cell of that row free (Record Content Width is on the right).
        if (Array.isArray(next) && next.length === 2 && next[0] === false) {
            next[0] = cell;
        } else {
            rows.splice(index + 1, 0, [cell, false]);
        }

        return true;
    }

    layout.push({rows: [[cell, false]]});

    return true;
}
