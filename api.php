<?php
/**
 * 山屿空间 · 方案汇报站 —— 一键发布接口
 * 放到站点根目录（与 index.html 同级），PHP 7.4+，需要 zip 扩展。
 *
 * 安全要点：
 *  - 必须带口令（下面 $PASS 自己改，别用默认值）
 *  - 只允许写入静态文件（html/js/css/图片/txt/json），拒绝 php 等可执行文件
 *  - 拒绝 ../ 之类的路径穿越
 *  - 只接受本站同源请求（依赖浏览器的 Origin/Referer，非绝对防护）
 */

$PASS = 'shanyu2026-change-me';   // ← 改成你自己的口令
$ALLOW_EXT = ['html', 'htm', 'js', 'css', 'json', 'txt', 'jpg', 'jpeg', 'png', 'webp', 'svg', 'ico', 'woff', 'woff2'];

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

function out($arr, $code = 200) {
    http_response_code($code);
    echo json_encode($arr, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/* 探测通道 */
if (isset($_GET['ping'])) {
    out([
        'ok' => true,
        'php' => PHP_VERSION,
        'zip' => class_exists('ZipArchive'),
        'pass_set' => ($GLOBALS['PASS'] !== 'shanyu2026-change-me'),
    ]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    out(['ok' => false, 'error' => '只接受 POST'], 405);
}

/* 同源检查（能挡掉一部分跨站脚本调用） */
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$host = $_SERVER['HTTP_HOST'] ?? '';
if ($origin !== '') {
    $oh = parse_url($origin, PHP_URL_HOST);
    $hp = explode(':', $host)[0];
    if ($oh && $hp && strcasecmp($oh, $hp) !== 0) {
        out(['ok' => false, 'error' => '跨站请求被拒绝'], 403);
    }
}

if ($PASS === 'shanyu2026-change-me') {
    out(['ok' => false, 'error' => '请先修改 api.php 里的 $PASS 口令'], 500);
}
$pass = $_POST['pass'] ?? '';
if (!is_string($pass) || !hash_equals($PASS, $pass)) {
    out(['ok' => false, 'error' => '口令不正确'], 401);
}

if (!isset($_FILES['zip']) || $_FILES['zip']['error'] !== UPLOAD_ERR_OK) {
    out(['ok' => false, 'error' => '没有收到压缩包'], 400);
}
if ($_FILES['zip']['size'] > 200 * 1024 * 1024) {
    out(['ok' => false, 'error' => '压缩包太大'], 413);
}
if (!class_exists('ZipArchive')) {
    out(['ok' => false, 'error' => '服务器没有 zip 扩展，无法解包'], 500);
}

$root = __DIR__;
$zip = new ZipArchive();
$tmp = $_FILES['zip']['tmp_name'];
if ($zip->open($tmp) !== true) {
    out(['ok' => false, 'error' => '压缩包无法打开'], 400);
}

$written = [];
$errors = [];
for ($i = 0; $i < $zip->numFiles; $i++) {
    $name = $zip->getNameIndex($i);
    if ($name === false) continue;
    $name = str_replace('\\', '/', $name);
    if (substr($name, -1) === '/') continue;                 // 目录项跳过
    if (strpos($name, '..') !== false) { $errors[] = "$name: 非法路径"; continue; }
    if ($name[0] === '/' || preg_match('#^[A-Za-z]:#', $name)) { $errors[] = "$name: 非法路径"; continue; }

    $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
    if (!in_array($ext, $ALLOW_EXT, true)) { $errors[] = "$name: 类型不允许"; continue; }

    $target = $root . '/' . $name;
    $dir = dirname($target);
    if (!is_dir($dir) && !@mkdir($dir, 0755, true)) { $errors[] = "$name: 目录创建失败"; continue; }

    $data = $zip->getFromIndex($i);
    if ($data === false) { $errors[] = "$name: 读取失败"; continue; }
    if (@file_put_contents($target, $data) === false) { $errors[] = "$name: 写入失败"; continue; }
    @chmod($target, 0644);
    $written[] = $name;
}
$zip->close();

out([
    'ok' => count($written) > 0,
    'count' => count($written),
    'files' => $written,
    'errors' => $errors,
    'note' => count($errors) ? '部分文件被跳过，见 errors' : '全部写入成功',
]);
