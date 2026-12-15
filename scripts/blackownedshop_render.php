<?php
/**
 * Renders the BlkOwnedShops Blade pages to HTML with made-up data, no database or web server needed.
 *
 * Usage: php blackownedshop_render.php <laravel 7 vendor dir> <views dir> <cache dir> <data.json> <out dir>
 * Run by export_blackownedshop.py.
 */
[, $vendor, $views, $cache, $dataFile, $out] = $argv;
require "$vendor/autoload.php";

use Carbon\Carbon;
use Illuminate\Container\Container;
use Illuminate\Events\Dispatcher;
use Illuminate\Filesystem\Filesystem;
use Illuminate\Support\Collection;
use Illuminate\Support\Fluent;
use Illuminate\View\Compilers\BladeCompiler;
use Illuminate\View\Engines\CompilerEngine;
use Illuminate\View\Engines\EngineResolver;
use Illuminate\View\Factory;
use Illuminate\View\FileViewFinder;

// Only what the layouts ask the framework for: locale, asset(), csrf_token() and config().
$app = new class extends Container {
    public function getLocale() { return 'en'; }
};
Container::setInstance($app);
$app->instance('url', new class { public function asset($path) { return '/' . ltrim($path, '/'); } });
$app->instance('session', new class { public function token() { return 'demo'; } });
$app->instance('config', new class { public function get($key, $default = null) { return $default; } });

$files = new Filesystem;
$resolver = new EngineResolver;
$resolver->register('blade', function () use ($files, $cache) {
    return new CompilerEngine(new BladeCompiler($files, $cache));
});
$view = new Factory($resolver, new FileViewFinder($files, [$views]), new Dispatcher($app));

/** Lists become Collections and rows become Fluent objects, which read and print like Eloquent models. */
function model($value)
{
    if (!is_array($value)) {
        return $value;
    }
    if ($value === [] || array_keys($value) === range(0, count($value) - 1)) {
        return new Collection(array_map('model', $value));
    }
    return new Fluent(array_map('model', $value));
}

$data = json_decode(file_get_contents($dataFile), true);
foreach ($data['businesses'] as &$b) {
    foreach ($b['reviews'] as &$r) {
        $r['time_created'] = Carbon::now()->subDays($r['days_ago']);
    }
}
unset($b, $r);

$categories = model($data['categories']);
$businesses = model($data['businesses']);
$resources = model($data['resources']);
$view->share('category_all', $categories);

$write = function ($file, $name, $vars = []) use ($view, $out, $files) {
    $files->ensureDirectoryExists(dirname("$out/$file"));
    file_put_contents("$out/$file", $view->make($name, $vars)->render());
};

$write('index.html', 'frontpage', [
    'category' => $categories,
    'collected' => number_format($data['collected']),
    'percentage' => $data['collected'] / 1000000 * 100,
    'count' => $data['receipts'],
    'trending_business' => $businesses->where('is_trending', 1)->values(),
]);
foreach (['search', 'about', 'learn', 'contact-us'] as $page) {
    $write("$page.html", $page);
}
$write('portal.html', 'user-portal');
$write('resource.html', 'resource', ['resources' => $resources]);
foreach ($resources as $category) {
    $write("resource/{$category->slug}.html", 'resource-single-category', [
        'resource_category' => $category, 'resources' => $category->items, 'articles' => model($data['articles']),
    ]);
}
foreach ($businesses as $business) {
    $write("business/{$business->slug}.html", 'business', [
        'business' => $business, 'review_average_rating' => $business->reviews->avg('quality'),
    ]);
}
echo count($files->allFiles($out)), " pages rendered\n";
