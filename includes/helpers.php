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

function clean_decimal($v): ?string {
    if ($v === '' || $v === null) return null;
    if (!is_numeric($v)) return null;
    return number_format((float)$v, 2, '.', '');
}
