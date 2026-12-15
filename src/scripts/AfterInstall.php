<?php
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
use Espo\Core\Container;
use Espo\Core\InjectableFactory;
use Espo\Core\Utils\Config;
use Espo\Core\Utils\Config\ConfigWriter;
use Espo\ORM\EntityManager;

/**
 * Writes the settings of Breadcrumbs the first time; an upgrade keeps the administrator's choices.
 *
 * On the upgrade from 0.1, every user also starts following the administrator's style of the
 * trail. Up to 0.1, the style was stored as "chips" for every user whose preferences were created
 * after the installation, which cannot be told apart from a choice; since chips was the only
 * default, these users had not chosen otherwise. A new installation, a reinstallation after an
 * uninstall included, leaves the stored choices as they are: from 0.2 on, a stored value is a
 * choice.
 */
class AfterInstall
{
    private const SETTINGS = [
        'breadcrumbsEnabled' => true,
        'breadcrumbsVisible' => true,
        'breadcrumbsVisibleUserEditable' => true,
        'breadcrumbsStyle' => 'chips',
        'breadcrumbsStyleUserEditable' => true,
    ];

    private const STYLE = 'breadcrumbsStyle';

    private const OLD_DEFAULT_STYLE = 'chips';

    /**
     * @param array{isUpgrade?: bool} $params
     */
    public function run(Container $container, array $params = []): void
    {
        $config = $container->getByClass(Config::class);
        $configWriter = $container->getByClass(InjectableFactory::class)->create(ConfigWriter::class);

        // Installed over 0.1: an upgrade, and the settings (written below from 0.2 on) are missing.
        $isUpgradeFrom01 = ($params['isUpgrade'] ?? false) === true && !$config->has(self::STYLE);

        $values = [];

        foreach (self::SETTINGS as $name => $value) {
            if (!$config->has($name)) {
                $values[$name] = $value;
            }
        }

        if ($values !== []) {
            $configWriter->setMultiple($values);
            $configWriter->save();
        }

        if ($isUpgradeFrom01) {
            $this->followAdministrator($container->getByClass(EntityManager::class));
        }
    }

    private function followAdministrator(EntityManager $entityManager): void
    {
        $users = $entityManager
            ->getRDBRepository('User')
            ->select(['id'])
            ->find();

        foreach ($users as $user) {
            $preferences = $entityManager->getEntityById('Preferences', $user->getId());

            if (!$preferences || $preferences->get(self::STYLE) !== self::OLD_DEFAULT_STYLE) {
                continue;
            }

            $preferences->set(self::STYLE, null);
            $entityManager->saveEntity($preferences);
        }
    }
}
