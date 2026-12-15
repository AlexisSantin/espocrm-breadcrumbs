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

import $ from 'jquery';
import View from 'view';
import moment from 'moment';
import {getStore} from 'breadcrumbs:store';
import {install, uninstall} from 'breadcrumbs:tracker';
import {groupByDay} from 'breadcrumbs:helpers/trail';
import {STYLE, VISIBLE, getValue, isEnabled, isShown} from 'breadcrumbs:helpers/options';

/** Icon of a screen without an icon of its own. */
const DEFAULT_ICON = 'far fa-file-alt';

/** Icon of the Administration pages. */
const ADMIN_ICON = 'fas fa-cog';

/**
 * @param {*} value
 * @return {string}
 */
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

/**
 * The trail in the navbar: the last screens, left of the search box, and a list of the last 30.
 *
 * In the top navbar (tabs on top) there is no room left: only the button of the list shows.
 *
 * Not there when the administrator turned Breadcrumbs off. A user for whom the trail is hidden
 * (their choice, or the administrator's) sees nothing, and no screen is recorded.
 */
export default class BreadcrumbsTrailView extends View {

    // language=Handlebars
    templateContent = `
        <div class="breadcrumbs-bar">
            <div class="dropdown breadcrumbs-menu">
                <a
                    role="button"
                    tabindex="0"
                    class="breadcrumbs-toggle dropdown-toggle"
                    data-toggle="dropdown"
                    title="{{toggleTitle}}"
                    aria-label="{{toggleTitle}}"
                ><span class="fas fa-chevron-down breadcrumbs-toggle-chevron"></span><span
                    class="fas fa-route breadcrumbs-toggle-route"></span></a>
                <ul class="dropdown-menu breadcrumbs-dropdown" role="menu"></ul>
            </div>
            <ol class="breadcrumbs-trail"></ol>
        </div>
    `

    data() {
        return {
            toggleTitle: this.translate('All recent screens', 'labels', 'Breadcrumbs'),
        };
    }

    isAvailable() {
        return !this.isPortal() && isEnabled(this.getConfig());
    }

    /**
     * @private
     * @return {boolean}
     */
    isPortal() {
        const user = this.getUser();

        return typeof user.isPortal === 'function' && user.isPortal();
    }

    setup() {
        // No trail in the portal, nor when Breadcrumbs is off.
        if (this.isPortal() || !isEnabled(this.getConfig())) {
            return;
        }

        this.store = getStore(this.getUser().id);

        install(this);

        const unsubscribe = this.store.subscribe(() => this.fill());

        this.listenTo(this.getPreferences(), 'update', () => this.fill());
        this.listenTo(this.getPreferences(), `change:${STYLE}`, () => this.fill());
        this.listenTo(this.getPreferences(), `change:${VISIBLE}`, () => this.fill());

        this.once('remove', () => {
            unsubscribe();
            uninstall(this);

            if (this.resizeObserver) {
                this.resizeObserver.disconnect();
            }
        });
    }

    afterRender() {
        const bar = this.getBar();

        if (!bar || !this.store) {
            return;
        }

        bar.classList.toggle('breadcrumbs-compact', this.getThemeManager().getParam('navbar') !== 'side');
        bar.addEventListener('click', event => this.onClick(event));

        // Filled when opened, so that times and rights are those of the moment.
        $(bar.querySelector('.breadcrumbs-menu')).on('show.bs.dropdown', () => this.fillMenu());

        this.fill();

        if (this.resizeObserver) {
            this.resizeObserver.disconnect();
        }

        if (typeof ResizeObserver === 'function' && this.element) {
            this.resizeObserver = new ResizeObserver(() => this.fit());
            this.resizeObserver.observe(this.element);
        }
    }

    /**
     * @private
     * @return {HTMLElement|null}
     */
    getBar() {
        return this.element ? this.element.querySelector('.breadcrumbs-bar') : null;
    }

    /**
     * Steps the user may still open: a role may have lost an entity since, a user their admin
     * rights. Records are checked at the scope level; opening one goes through the usual checks.
     *
     * @private
     * @return {import('breadcrumbs:helpers/trail').Entry[]} Oldest first.
     */
    getVisibleEntries() {
        const acl = this.getAcl();
        const metadata = this.getMetadata();

        return this.store.getEntries().filter(entry => {
            if (entry.kind === 'admin') {
                return this.getUser().isAdmin();
            }

            if (entry.kind === 'home' || !entry.scope) {
                return true;
            }

            if (!metadata.get(['scopes', entry.scope])) {
                return entry.kind === 'page';
            }

            if (entry.kind === 'record' || entry.kind === 'list') {
                return acl.checkScope(entry.scope, 'read');
            }

            return acl.checkScope(entry.scope);
        });
    }

    /**
     * @private
     */
    fill() {
        const bar = this.getBar();
        const trail = bar ? bar.querySelector('.breadcrumbs-trail') : null;

        if (!bar || !trail) {
            return;
        }

        const shown = isShown(this.getConfig(), this.getPreferences());
        const item = this.element ? this.element.closest('li') || this.element : null;

        if (item) {
            item.classList.toggle('hidden', !shown);
        }

        if (!shown) {
            trail.innerHTML = '';

            return;
        }

        const style = getValue(this.getConfig(), this.getPreferences(), STYLE) === 'text' ? 'text' : 'chips';

        bar.classList.toggle('breadcrumbs-chips', style === 'chips');
        bar.classList.toggle('breadcrumbs-text', style === 'text');

        const entries = this.getVisibleEntries();
        const separator = style === 'text' ?
            '<span class="breadcrumbs-sep" aria-hidden="true">›</span>' :
            '<span class="breadcrumbs-sep fas fa-angle-right" aria-hidden="true"></span>';

        trail.innerHTML = entries
            .map((entry, i) => {
                const isCurrent = entry.uid === this.store.currentUid;

                return `<li class="breadcrumbs-step${isCurrent ? ' is-current' : ''}">` +
                    this.linkHtml(entry, 'breadcrumbs-link', isCurrent) +
                    (i < entries.length - 1 ? separator : '') +
                    '</li>';
            })
            .join('');

        this.fit();
    }

    /**
     * Hides the oldest steps that do not fit; the most recent always shows.
     *
     * @private
     */
    fit() {
        const bar = this.getBar();
        const trail = bar ? bar.querySelector('.breadcrumbs-trail') : null;

        if (!trail || bar.classList.contains('breadcrumbs-compact')) {
            return;
        }

        const steps = /** @type {HTMLElement[]} */ [...trail.children];

        steps.forEach(step => {
            step.hidden = false;
            step.classList.remove('is-alone');
        });

        for (let i = 0; i < steps.length - 1 && trail.scrollWidth > trail.clientWidth + 1; i++) {
            steps[i].hidden = true;
        }

        // Only the last one left: it may shrink.
        if (steps.length && steps.slice(0, -1).every(step => step.hidden)) {
            steps[steps.length - 1].classList.add('is-alone');
        }
    }

    /**
     * @private
     * @param {import('breadcrumbs:helpers/trail').Entry} entry
     * @param {string} className
     * @param {boolean} isCurrent
     * @return {string}
     */
    linkHtml(entry, className, isCurrent) {
        const type = this.getTypeLabel(entry);
        const title = type && type !== entry.label ? entry.label + ' · ' + type : entry.label;

        const modalAttributes = entry.modal && entry.scope && entry.id ?
            ` data-breadcrumbs-modal="true" data-scope="${esc(entry.scope)}" data-id="${esc(entry.id)}"` : '';

        return `<a href="${esc(entry.href)}" class="${className}" title="${esc(title)}"` +
            (isCurrent ? ' aria-current="page"' : '') + modalAttributes + '>' +
            this.iconHtml(entry) +
            '<span class="breadcrumbs-name">' +
            `<span class="breadcrumbs-label">${esc(entry.label)}</span>` +
            (entry.modal ? '<span class="breadcrumbs-modal-mark far fa-window-restore" aria-hidden="true"></span>' : '') +
            '</span></a>';
    }

    /**
     * @private
     * @param {import('breadcrumbs:helpers/trail').Entry} entry
     * @return {string}
     */
    iconHtml(entry) {
        const metadata = this.getMetadata();
        let iconClass = DEFAULT_ICON;
        let color = null;

        if (entry.kind === 'admin') {
            iconClass = ADMIN_ICON;
        } else if (entry.scope) {
            iconClass = metadata.get(['clientDefs', entry.scope, 'iconClass']) ||
                (entry.kind === 'home' ? 'fas fa-th-large' : DEFAULT_ICON);
            color = metadata.get(['clientDefs', entry.scope, 'color']);
        }

        if (typeof iconClass !== 'string' || !/^[\w -]+$/.test(iconClass)) {
            iconClass = DEFAULT_ICON;
        }

        const style = !this.getConfig().get('scopeColorsDisabled') &&
            typeof color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(color) ?
                ` style="color: ${color}"` : '';

        return `<span class="breadcrumbs-icon ${iconClass}"${style} aria-hidden="true"></span>`;
    }

    /**
     * @private
     * @param {import('breadcrumbs:helpers/trail').Entry} entry
     * @return {string}
     */
    getTypeLabel(entry) {
        switch (entry.kind) {
            case 'record': {
                const name = this.translate(entry.scope, 'scopeNames');

                return entry.modal ?
                    name + ' · ' + this.translate('Quick view', 'labels', 'Breadcrumbs') : name;
            }

            case 'list':
                return this.translate('List', 'labels', 'Breadcrumbs');

            case 'admin':
                return this.translate('Administration');

            case 'home':
                return this.translate('Dashboard', 'scopeNames');
        }

        return '';
    }

    /**
     * @private
     */
    fillMenu() {
        const bar = this.getBar();
        const menu = bar ? bar.querySelector('.breadcrumbs-dropdown') : null;

        if (!menu) {
            return;
        }

        const dateTime = this.getDateTime();
        const timeZone = dateTime.getTimeZone();
        const timeFormat = dateTime.getTimeFormat();
        const today = dateTime.getToday();
        const yesterday = moment(today, 'YYYY-MM-DD').subtract(1, 'days').format('YYYY-MM-DD');
        const local = at => moment(at).tz(timeZone);

        const entries = this.getVisibleEntries();

        let html = '<li class="breadcrumbs-menu-head">' +
            `<span class="breadcrumbs-menu-title">${esc(this.translate('Recent screens', 'labels', 'Breadcrumbs'))}</span>` +
            (entries.length ?
                '<a role="button" tabindex="0" class="breadcrumbs-clear" data-breadcrumbs-clear="true">' +
                esc(this.translate('Clear', 'labels', 'Breadcrumbs')) + '</a>' : '') +
            '</li>';

        if (!entries.length) {
            html += `<li class="breadcrumbs-empty">${esc(this.translate('No screens yet', 'labels', 'Breadcrumbs'))}</li>`;
        }

        for (const group of groupByDay(entries, at => local(at).format('YYYY-MM-DD'))) {
            const dayLabel = group.day === today ? this.translate('Today') :
                group.day === yesterday ? this.translate('Yesterday') :
                group.day ? dateTime.toDisplayDate(group.day) : '';

            html += `<li class="dropdown-header">${esc(dayLabel)}</li>`;

            for (const entry of group.entries) {
                const isCurrent = entry.uid === this.store.currentUid;
                const time = typeof entry.at === 'number' ? local(entry.at).format(timeFormat) : '';
                const type = this.getTypeLabel(entry);

                html += `<li class="breadcrumbs-row${isCurrent ? ' is-current' : ''}">` +
                    this.linkHtml(entry, 'breadcrumbs-row-link', isCurrent)
                        .replace('</a>',
                            `<span class="breadcrumbs-row-type">${esc(type)}</span>` +
                            `<span class="breadcrumbs-row-time">${esc(time)}</span></a>`) +
                    '</li>';
            }
        }

        menu.innerHTML = html;
    }

    /**
     * @private
     * @param {MouseEvent} event
     */
    onClick(event) {
        const target = /** @type {HTMLElement} */ event.target;

        if (!(target instanceof Element)) {
            return;
        }

        if (target.closest('[data-breadcrumbs-clear]')) {
            event.preventDefault();
            this.store.clear();

            return;
        }

        const link = /** @type {HTMLAnchorElement|null} */ target.closest('a[data-breadcrumbs-modal]');

        // Ctrl+click, Cmd+click, Shift+click: the full record, in another tab or window.
        if (!link || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey) {
            return;
        }

        event.preventDefault();

        this.openQuickView(link.dataset.scope, link.dataset.id);
    }

    /**
     * Opens the record the way it was seen: in a quick view, over the current page.
     *
     * @private
     * @param {string} scope
     * @param {string} id
     */
    openQuickView(scope, id) {
        const openFull = () => this.getRouter().navigate('#' + scope + '/view/' + id, {trigger: true});

        Espo.loader.requirePromise('helpers/record-modal')
            .then(RecordModal => new RecordModal().showDetail(this, {id: id, entityType: scope}))
            .catch(openFull);
    }
}
