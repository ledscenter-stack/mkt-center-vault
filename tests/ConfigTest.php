<?php
declare(strict_types=1);

use App\Config;

function test_config_missing_key_throws(): void
{
    $dir = TestSupport::tempDir();
    file_put_contents("$dir/config.local.php", "<?php return ['APP_URL' => 'https://x.test'];");
    Config::load("$dir/config.local.php");
    assert_same('https://x.test', Config::get('APP_URL'));
    assert_throws(RuntimeException::class, fn () => Config::get('DB_PASS'), 'DB_PASS');
}

function test_config_locates_file_above_webroot(): void
{
    $base = TestSupport::tempDir();
    mkdir("$base/private");
    mkdir("$base/public_html");
    file_put_contents("$base/private/config.local.php", "<?php return ['APP_URL' => 'https://private.test'];");
    assert_same("$base/private/config.local.php", Config::locate("$base/public_html"));

    unlink("$base/private/config.local.php");
    file_put_contents("$base/config.local.php", "<?php return ['APP_URL' => 'https://above.test'];");
    assert_same("$base/config.local.php", Config::locate("$base/public_html"));
}

function test_config_env_override_path(): void
{
    $dir = TestSupport::tempDir();
    file_put_contents("$dir/c.php", "<?php return ['APP_URL' => 'https://env.test'];");
    putenv("CONFIG_PATH=$dir/c.php");
    TestSupport::$after[] = static fn () => putenv('CONFIG_PATH');
    assert_same("$dir/c.php", Config::locate('/nao/importa'));
}

function test_config_missing_file_throws(): void
{
    $dir = TestSupport::tempDir();
    assert_throws(RuntimeException::class, fn () => Config::locate("$dir/public_html"));
}

function test_only_radio_project_with_email_tab(): void
{
    assert_same(['radio'], array_column(\App\Projects::all(), 'slug'));
    assert_same('E-mails', \App\Projects::tabLabel('outros'));
}

function test_media_tab_files_exist(): void
{
    $files = \App\Projects::bySlug('radio')['files'];
    assert_same(3, count($files));
    foreach ($files as $file) assert_same(true, is_file(dirname(__DIR__) . $file['path']));
}
