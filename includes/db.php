<?php
declare(strict_types=1);

function db(): PDO {
    static $pdo = null;
    if ($pdo !== null) return $pdo;

    $cfgFile = __DIR__ . '/config.php';
    if (!is_file($cfgFile)) {
        http_response_code(500);
        exit('Missing includes/config.php — copy config.example.php and fill it in.');
    }
    $cfg = require $cfgFile;
    $d = $cfg['db'];

    $dsn = "mysql:host={$d['host']};port={$d['port']};dbname={$d['name']};charset={$d['charset']}";
    $pdo = new PDO($dsn, $d['user'], $d['pass'], [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
        PDO::ATTR_PERSISTENT         => true,
    ]);
    return $pdo;
}
