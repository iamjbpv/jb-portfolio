<?php
/**
 * Render the HeyBlu public pages from their Blade views, without booting the app (no .env, database or services).
 *
 * Usage: php scripts/heyblu_render.php <laravel 7 vendor dir> <heyblu source dir> <out dir>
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
    'front.faq' => ['faq.html', 'frontend.faq'],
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
if (!function_exists('isActiveRoute')) {
    function isActiveRoute($route, $output = 'active') { return Route::is($route) ? $output : false; }
}

class Translator
{
    public function get($key, $replace = [], $locale = null) { return $key; } // the English text is the key
}

class GuestAuth
{
    public function guard($name = null) { return $this; }
    public function guest() { return true; }
    public function check() { return false; }
}

$cache = "$out/.cache";
@mkdir($cache, 0777, true);
$app = new App();
Container::setInstance($app);
$app->instance('config', new Repository([
    'app' => ['name' => 'HeyBlu', 'locale' => 'en'],
    'view' => ['paths' => ["$src/resources/views"], 'compiled' => $cache],
]));
$app->instance('url', new Urls());
$app->bind(Illuminate\Contracts\Routing\UrlGenerator::class, function () { return new Urls(); });
$app->instance('translator', new Translator());
$app->instance(Illuminate\Contracts\Auth\Factory::class, new GuestAuth());
$app->instance('session', new Session());
$app->instance('request', Illuminate\Http\Request::create('/'));
$app->singleton('files', function () { return new Filesystem(); });
$app->singleton('events', function ($app) { return new Dispatcher($app); });
(new ViewServiceProvider($app))->register();
$app->alias('view', Illuminate\Contracts\View\Factory::class);
// The app's own @svg directive: inline the file with a class.
$app['blade.compiler']->directive('svg', function ($arguments) use ($src) {
    [$path, $class] = array_pad(array_map(function ($a) { return trim($a, " '\""); }, explode(',', $arguments)), 2, '');
    $svg = new DOMDocument();
    $svg->load("$src/public/$path");
    $svg->documentElement->setAttribute('class', $class);
    return $svg->saveXML($svg->documentElement);
});
$app['view']->share('errors', new ViewErrorBag());
// Not part of the pages themselves: cookie banner and Facebook chat.
$app['view']->composer(['partials.cookies-consent', 'partials.facebook-chat'], function ($view) use ($cache) {
    file_put_contents("$cache/empty.html", '');
    $view->setPath("$cache/empty.html");
});

// The FAQ text lives in a database seeder; read the pairs from it.
preg_match_all('/->title = "(.*?)";\s*\$data->response = "(.*?)";/s', file_get_contents("$src/database/seeds/HeybluFAQSeeder.php"), $m, PREG_SET_ORDER);
$app['view']->share('faqs', array_map(function ($r) { return (object) ['question' => $r[1], 'answer' => $r[2]]; }, $m));

foreach (PAGES as $route => [$file, $view]) {
    Route::$current = $route;
    $app['view']->flushState();
    $html = $app['view']->make($view)->render();
    file_put_contents("$out/$file", $html);
    echo str_pad($file, 32), strlen($html), PHP_EOL;
}
