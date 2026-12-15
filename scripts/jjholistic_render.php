<?php
/**
 * Render one page of the jjholistichealth WordPress theme on sample content, without WordPress or a database.
 * The backup has no database and shows signs of a hack, so only the (read and checked) theme files are used.
 *
 * Usage: php scripts/jjholistic_render.php <theme dir> <page key> > page.html   (no key: list the pages)
 */
error_reporting(E_ALL & ~E_WARNING & ~E_NOTICE & ~E_DEPRECATED);
[$_, $theme] = $argv;
define('THEME', rtrim($theme, '/'));

const SERVICES = [
    ['Blood Sugar LNT', 'images/cta-bg.jpg'], ['Digestion LNT', 'images/blog-sample-1.jpg'],
    ['Endocrine LNT', 'images/welcome-img.png'], ['Herbal Endocrine Steam', 'images/featured/aromatherapy.png'],
    ['Food Intolerance Test', 'images/banner/about-us.png'], ['Foot Detox', 'images/banner/blog.png'],
];
const POSTS = [
    ['Packing a colorful lunchbox kids will finish', 'images/kids/welcome-fruit.png', 'December 2, 2022'],
    ['Setting up a calm corner at home', 'images/featured/aromatherapy.png', 'December 9, 2022'],
    ['Three herbal teas for a slow afternoon', 'images/blog-sample-1.jpg', 'December 16, 2022'],
];
const PAGES = [
    'index' => ['front-page.php', 'Home', '/'], 'adults' => ['adults-front-page.php', 'Adults', '/adults/'],
    'kids' => ['kids-front-page.php', 'Kids', '/kids/'], 'adult-services' => ['page-services.php', 'Services', '/adult-services/'],
    'about-us' => ['page-about-us.php', 'About', '/about-us/'], 'blog' => ['page-blog.php', 'Blog', '/blog/'],
    'contact-us' => ['page-contact-page.php', 'Contact Us', '/contact-us/'], 'forms' => ['page-forms.php', 'Forms', '/forms/'],
    'book-now-form' => ['page-form-book-now.php', 'Book Now', '/book-now-form/'],
    'consent-form' => ['page-form-consent.php', 'Consent Form', '/consent-form/'],
    'covid-19-form' => ['page-form-covid19.php', 'Covid 19 Form', '/covid-19-form/'],
    'pediatric-assessment-form' => ['page-form-pediatric-assestment.php', 'Pediatric Assessment', '/pediatric-assessment-form/'],
    'functional-exam-qualifying-questions' => ['page-form-functional-exam.php', 'Functional Exam', '/functional-exam-qualifying-questions/'],
    'follow-up-questions' => ['page-form-follow-up-question.php', 'Follow Up Questions', '/follow-up-questions/'],
    'food-intolerance-test-form' => ['page-form-food-intolerance.php', 'Food Intolerance Form', '/food-intolerance-test-form/'],
    'foot-detox-intake-form' => ['page-form-foot-detox-intake.php', 'Foot Detox Intake Form', '/foot-detox-intake-form/'],
];

function slug($s) { return trim(preg_replace('/[^a-z0-9]+/', '-', strtolower($s)), '-'); }
function item($type, $row) {
    return ['type' => $type, 'title' => $row[0], 'image' => $row[1], 'date' => $row[2] ?? 'December 1, 2022',
        'link' => ($type === 'post' ? '/blog-' : '/service-') . slug($row[0]) . '/'];
}
$items = array_merge(array_map(fn ($r) => item('services', $r), SERVICES), array_map(fn ($r) => item('post', $r), POSTS));
$jobs = PAGES;
foreach ($items as $i) {
    $jobs[trim($i['link'], '/')] = [$i['type'] === 'post' ? 'single-post.php' : 'single-services.php', $i['title'], $i['link'], $i];
}
if (empty($argv[2])) {
    echo implode("\n", array_keys($jobs));
    exit;
}
[$template, $title, $link, $single] = $jobs[$argv[2]] + [3 => null];
$page = ['type' => 'page', 'title' => $title, 'image' => null, 'date' => '', 'link' => $link];
$main = $single ?: $page;
$current = $main;

class WP_Query
{
    private $found, $at = 0;
    public function __construct($args)
    {
        global $items;
        $type = $args['post_type'] ?? 'post';
        $list = array_values(array_filter($items, fn ($i) => $i['type'] === ($type === 'post' ? 'post' : 'services')));
        if (($args['order'] ?? '') === 'DESC') $list = array_reverse($list);
        $n = $args['posts_per_page'] ?? -1;
        $this->found = $n > 0 ? array_slice($list, 0, $n) : $list;
    }
    public function have_posts() { return $this->at < count($this->found); }
    public function the_post() { $GLOBALS['current'] = $this->found[$this->at++]; }
}
function wp_reset_postdata() { $GLOBALS['current'] = $GLOBALS['main']; }
function get_template_directory_uri() { return 'theme'; }
function home_url($p = '') { return ''; }
function site_url($p = '') { return $p; }
function get_permalink() { return $GLOBALS['current']['link']; }
function get_the_permalink() { return get_permalink(); }
function the_permalink() { echo get_permalink(); }
function get_the_title() { return $GLOBALS['current']['title']; }
function the_title() { echo get_the_title(); }
function get_the_date() { return $GLOBALS['current']['date']; }
function get_the_ID() { return $GLOBALS['current']['link']; }
function has_post_thumbnail() { return (bool) $GLOBALS['current']['image']; }
function get_post_thumbnail_id() { return $GLOBALS['current']['image']; }
function wp_get_attachment_image_src($id, $size = '') { return ['theme/' . $id]; }
function get_the_excerpt() { return 'A short sample article written for this demo, so the blog cards and article page have something to show.'; }
function the_content()
{
    $t = htmlspecialchars(get_the_title());
    echo "<p>This is sample text for the portfolio demo of the <b>$t</b> page. The clinic's own articles and service details were kept in the site database, which is not part of this copy.</p>"
        . '<h3>What goes here</h3><p>On the original site, staff wrote this part in the WordPress editor: an introduction, what to expect, and how to book a visit.</p>'
        . '<ul><li>A featured photo for the banner and the cards</li><li>The title and the publish date</li><li>The article or service text</li></ul>';
}
function is_front_page() { return $GLOBALS['template'] === 'front-page.php'; }
function is_single() { return (bool) $GLOBALS['single']; }
function bloginfo($k) { echo 'J&amp;J Holistic (demo)'; }
function get_header() { include THEME . '/header.php'; }
function get_footer() { include THEME . '/footer.php'; }
function wp_head() { echo '<!--HEAD-->'; }
function wp_footer() { echo '<!--FOOT-->'; }
if (!function_exists('mb_strimwidth')) {
    function mb_strimwidth($s, $a, $n, $e = '') { return strlen($s) > $n ? substr($s, $a, $n - strlen($e)) . $e : $s; }
}

chdir(THEME);
set_include_path(THEME);
include THEME . '/' . $template;
