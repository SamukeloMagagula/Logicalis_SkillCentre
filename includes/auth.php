<?php
declare(strict_types=1);

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/helpers.php';

function session_start_once(): void {
    if (session_status() === PHP_SESSION_ACTIVE) return;

    $cfg = require __DIR__ . '/config.php';
    $s = $cfg['session'];

    session_name($s['name']);
    session_set_cookie_params([
        'lifetime' => $s['lifetime_hours'] * 3600,
        'path'     => '/',
        'secure'   => $s['secure_cookie'],
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

function current_user(): ?array {
    session_start_once();
    if (empty($_SESSION['user_id'])) return null;
    return [
        'id'       => (int)$_SESSION['user_id'],
        'username' => (string)($_SESSION['username'] ?? ''),
    ];
}

function require_login(): array {
    $u = current_user();
    if (!$u) {
        if (is_api_request()) {
            http_response_code(401);
            header('Content-Type: application/json');
            echo json_encode(['error' => 'not_authenticated']);
        } else {
            header('Location: login.php');
        }
        exit;
    }
    return $u;
}

function is_api_request(): bool {
    return str_starts_with($_SERVER['REQUEST_URI'] ?? '', '/api/')
        || (($_SERVER['HTTP_ACCEPT'] ?? '') && str_contains($_SERVER['HTTP_ACCEPT'], 'application/json'));
}

const LOGIN_MAX_ATTEMPTS = 5;
const LOGIN_LOCKOUT_MINUTES = 15;

function client_ip(): string {
    return (string)($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0');
}

function is_locked_out(string $username, string $ip): bool {
    $stmt = db()->prepare(
        'SELECT COUNT(*) FROM login_attempts
         WHERE username = ? AND ip_address = ? AND succeeded = 0
           AND attempted_at > (NOW() - INTERVAL ? MINUTE)'
    );
    $stmt->execute([$username, $ip, LOGIN_LOCKOUT_MINUTES]);
    return (int)$stmt->fetchColumn() >= LOGIN_MAX_ATTEMPTS;
}

function record_login_attempt(string $username, string $ip, bool $succeeded): void {
    db()->prepare(
        'INSERT INTO login_attempts (username, ip_address, succeeded) VALUES (?, ?, ?)'
    )->execute([$username, $ip, $succeeded ? 1 : 0]);
}

function clear_login_failures(string $username, string $ip): void {
    db()->prepare(
        'DELETE FROM login_attempts
         WHERE username = ? AND ip_address = ? AND succeeded = 0'
    )->execute([$username, $ip]);
}

function login(string $username, string $password): bool {
    $ip = client_ip();

    if (is_locked_out($username, $ip)) {
        audit_log('login_locked_out', 'user', null, $username);
        return false;
    }

    $stmt = db()->prepare('SELECT id, username, password_hash FROM users WHERE username = ? LIMIT 1');
    $stmt->execute([$username]);
    $row = $stmt->fetch();
    if (!$row || !password_verify($password, $row['password_hash'])) {
        record_login_attempt($username, $ip, false);
        audit_log('login_failed', 'user', null, $username);
        return false;
    }

    record_login_attempt($username, $ip, true);
    clear_login_failures($username, $ip);

    session_start_once();
    session_regenerate_id(true);
    $_SESSION['user_id']  = (int)$row['id'];
    $_SESSION['username'] = $row['username'];

    db()->prepare('UPDATE users SET last_login_at = NOW() WHERE id = ?')->execute([$row['id']]);
    audit_log('login', 'user', (int)$row['id']);
    return true;
}

function login_is_locked_out(string $username): bool {
    return is_locked_out($username, client_ip());
}

function logout(): void {
    session_start_once();
    audit_log('logout', 'user', isset($_SESSION['user_id']) ? (int)$_SESSION['user_id'] : null);
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $p = session_get_cookie_params();
        setcookie(session_name(), '', time() - 42000,
            $p['path'], $p['domain'], $p['secure'], $p['httponly']);
    }
    session_destroy();
}

function csrf_token(): string {
    session_start_once();
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf'];
}

function require_csrf(): void {
    session_start_once();
    $sent = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? ($_POST['_csrf'] ?? '');
    if (!hash_equals($_SESSION['csrf'] ?? '', (string)$sent)) {
        http_response_code(403);
        header('Content-Type: application/json');
        echo json_encode(['error' => 'csrf_failed']);
        exit;
    }
}
