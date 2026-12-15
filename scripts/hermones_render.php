<?php
/**
 * Render the HERmones marketing pages from their Blade views, without booting the app (no .env, database or services).
 *
 * Usage: php scripts/hermones_render.php <laravel 7 vendor dir> <hermones source dir> <out dir>
 */
error_reporting(E_ALL & ~E_DEPRECATED);
[$_, $vendor, $src, $out] = $argv;
require "$vendor/autoload.php";

use Illuminate\Config\Repository;
use Illuminate\Container\Container;
use Illuminate\Events\Dispatcher;
use Illuminate\Filesystem\Filesystem;
use Illuminate\Support\ViewErrorBag;
use Illuminate\View\ViewServiceProvider;

const PAGES = [
    'front.home' => ['index.html', 'frontend.home'],
    'front.wtf-is-inside-hermones' => ['wtf-is-inside-hermones.html', 'frontend.subpages.wtf-is-inside-hermones'],
    'front.so-is-this-normal' => ['so-is-this-normal.html', 'frontend.subpages.so-is-this-normal'],
    'front.why-its-not-just-you' => ['why-its-not-just-you.html', 'frontend.subpages.why-its-not-just-you'],
    'front.herd' => ['herd.html', 'frontend.subpages.herd'],
    'front.founder' => ['founder.html', 'frontend.subpages.founder'],
];

class App extends Container
{
    public function getLocale() { return 'en'; }
}
class Cookie
{
    public static function get($key = null) { return null; }
}
class Route
{
    public static $current = 'front.home';
    public static function is($name) { return $name === self::$current; }
    public static function currentRouteName() { return self::$current; }
}
class Urls
{
    public function asset($path, $secure = null) { return ltrim($path, '/'); }
    public function to($path = '', $extra = [], $secure = null) { return ltrim($path, '/'); }
    public function current() { return ''; }
    public function route($name, $params = [], $absolute = true) { return PAGES[$name][0] ?? '#off'; }
}
class Session
{
    public function token() { return ''; }
    public function get($key = null, $default = null) { return $default; }
}
function isActiveRoute($route, $output = 'active') { return Route::is($route) ? $output : false; }

$cache = "$out/.cache";
@mkdir($cache, 0777, true);
$app = new App();
Container::setInstance($app);
$app->instance('config', new Repository([
    'app' => ['name' => 'Hermones', 'locale' => 'en'],
    'view' => ['paths' => ["$src/resources/views"], 'compiled' => $cache],
]));
$app->instance('url', new Urls());
$app->bind(Illuminate\Contracts\Routing\UrlGenerator::class, function () { return new Urls(); });
$app->instance('session', new Session());
$app->instance('request', Illuminate\Http\Request::create('/'));
$app->singleton('files', function () { return new Filesystem(); });
$app->singleton('events', function ($app) { return new Dispatcher($app); });
(new ViewServiceProvider($app))->register();
$app->alias('view', Illuminate\Contracts\View\Factory::class);
$app['view']->share('errors', new ViewErrorBag());
// Not part of the pages themselves: cookie banner and Facebook chat.
$app['view']->composer(['partials.cookies-consent', 'partials.facebook-chat'], function ($view) use ($cache) {
    file_put_contents("$cache/empty.html", '');
    $view->setPath("$cache/empty.html");
});

foreach (PAGES as $route => [$file, $view]) {
    Route::$current = $route;
    $app['view']->flushState();
    $html = $app['view']->make($view)->render();
    file_put_contents("$out/$file", $html);
    echo str_pad($file, 32), strlen($html), PHP_EOL;
}
