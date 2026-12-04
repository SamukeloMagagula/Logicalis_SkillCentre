<?php
// CLI admin creator. Run:   php create_admin.php <username> <password>
// Delete this file after use.
declare(strict_types=1);
require_once __DIR__ . '/includes/db.php';

if (PHP_SAPI !== 'cli') { exit("Run from the command line only.\n"); }
if ($argc < 3) { exit("Usage: php create_admin.php <username> <password>\n"); }

$user = trim($argv[1]);
$pass = $argv[2];

if (strlen($user) < 3 || strlen($pass) < 8) {
    exit("Username >= 3 chars, password >= 8 chars.\n");
}

try {
    $hash = password_hash($pass, PASSWORD_DEFAULT);
    db()->prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)
                   ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash)')
       ->execute([$user, $hash]);
    echo "Admin '$user' created or password reset. Now delete create_admin.php.\n";
} catch (Throwable $e) {
    exit("Error: " . $e->getMessage() . "\n");
}
