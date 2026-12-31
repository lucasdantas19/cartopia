<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    public function createApplication()
    {
        $app = parent::createApplication();
        $database = $app['config']->get('database.connections.pgsql.database');

        if ($database !== 'cartopia_test') {
            throw new \RuntimeException('Backend tests must use the cartopia_test database.');
        }

        return $app;
    }
}
