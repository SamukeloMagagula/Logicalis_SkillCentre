<?php
// Copy to includes/config.php on each environment and fill in real values.
// includes/config.php is gitignored — never commit real credentials.
return [
    'db' => [
        'host'    => '127.0.0.1',
        'port'    => 3306,
        'name'    => 'skillcentre',
        'user'    => 'skillcentre_app',
        'pass'    => 'change-me',
        'charset' => 'utf8mb4',
    ],
    'session' => [
        'name'            => 'skillcentre_sid',
        'lifetime_hours'  => 8,
        'secure_cookie'   => false,  // set true when served over HTTPS
    ],
];
