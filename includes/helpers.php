<?php
declare(strict_types=1);

function json_response($data, int $code = 200): void {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function json_body(): array {
    $raw = file_get_contents('php://input') ?: '';
    if ($raw === '') return [];
    $data = json_decode($raw, true);
    if (!is_array($data)) json_response(['error' => 'bad_json'], 400);
    return $data;
}

function clean_str($v, int $max = 255): ?string {
    if ($v === null) return null;
    $v = trim((string)$v);
    if ($v === '') return null;
    return mb_substr($v, 0, $max);
}

function clean_date($v): ?string {
    $v = clean_str($v, 32);
    if ($v === null) return null;
    $ts = strtotime($v);
    return $ts ? date('Y-m-d', $ts) : null;
}

function clean_int($v, int $default = 0): int {
    return (int)(is_numeric($v) ? $v : $default);
}

function audit_log(string $action, ?string $entity = null, ?int $entity_id = null, ?string $detail = null): void {
    try {
        $u = (session_status() === PHP_SESSION_ACTIVE) ? ($_SESSION ?? []) : [];
        db()->prepare(
            'INSERT INTO audit_log (user_id, username, action, entity, entity_id, detail, ip)
             VALUES (?, ?, ?, ?, ?, ?, ?)'
        )->execute([
            $u['user_id']  ?? null,
            $u['username'] ?? null,
            $action,
            $entity,
            $entity_id,
            $detail !== null ? mb_substr($detail, 0, 255) : null,
            $_SERVER['REMOTE_ADDR'] ?? null,
        ]);
    } catch (Throwable $e) {
        error_log('audit_log failed: ' . $e->getMessage());
    }
}

function clean_decimal($v): ?string {
    if ($v === '' || $v === null) return null;
    if (!is_numeric($v)) return null;
    return number_format((float)$v, 2, '.', '');
}

function validate_password(string $p): ?string {
    if (strlen($p) < 12) return 'password_too_short';
    $classes = 0;
    if (preg_match('/[a-z]/', $p)) $classes++;
    if (preg_match('/[A-Z]/', $p)) $classes++;
    if (preg_match('/[0-9]/', $p)) $classes++;
    if (preg_match('/[^a-zA-Z0-9]/', $p)) $classes++;
    if ($classes < 3) return 'password_too_weak';
    return null;
}

function send_security_headers(): void {
    if (headers_sent()) return;
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header('Referrer-Policy: same-origin');
    header('Permissions-Policy: geolocation=(), microphone=(), camera=(), payment=()');
    if (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') {
        header('Strict-Transport-Security: max-age=31536000; includeSubDomains');
    }
}
