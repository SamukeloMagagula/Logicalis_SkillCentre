<?php
declare(strict_types=1);
require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../includes/helpers.php';
$me = require_login();

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $rows = db()->query(
        'SELECT id, username, created_at, last_login_at FROM users ORDER BY username'
    )->fetchAll();
    foreach ($rows as &$r) {
        $r['id']   = (int)$r['id'];
        $r['self'] = $r['id'] === $me['id'];
    }
    json_response($rows);
}

require_csrf();
$body = json_body();
$action = $body['action'] ?? '';

if ($method === 'POST' && $action === 'create_user') {
    $u = clean_str($body['username'] ?? '', 64);
    $p = (string)($body['password'] ?? '');
    if (!$u || strlen($u) < 3) json_response(['error' => 'username_too_short'], 400);
    if (strlen($p) < 8)         json_response(['error' => 'password_too_short'], 400);
    try {
        $hash = password_hash($p, PASSWORD_DEFAULT);
        db()->prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)')
           ->execute([$u, $hash]);
        $newId = (int)db()->lastInsertId();
        audit_log('user_create', 'user', $newId, $u);
        json_response(['id' => $newId], 201);
    } catch (PDOException $e) {
        if ($e->getCode() === '23000') json_response(['error' => 'username_exists'], 409);
        throw $e;
    }
}

if ($method === 'POST' && $action === 'delete_user') {
    $id = clean_int($body['id'] ?? 0);
    if (!$id) json_response(['error' => 'id_required'], 400);
    if ($id === $me['id']) json_response(['error' => 'cannot_delete_self'], 400);

    $cnt = (int)db()->query('SELECT COUNT(*) FROM users')->fetchColumn();
    if ($cnt <= 1) json_response(['error' => 'cannot_delete_last_user'], 400);

    $row = db()->prepare('SELECT username FROM users WHERE id = ?');
    $row->execute([$id]);
    $uname = $row->fetchColumn();
    if (!$uname) json_response(['error' => 'not_found'], 404);

    db()->prepare('DELETE FROM users WHERE id = ?')->execute([$id]);
    audit_log('user_delete', 'user', $id, (string)$uname);
    json_response(['ok' => true]);
}

if ($method === 'POST' && $action === 'reset_password') {
    $id = clean_int($body['id'] ?? 0);
    $p  = (string)($body['password'] ?? '');
    if (!$id)              json_response(['error' => 'id_required'], 400);
    if (strlen($p) < 8)    json_response(['error' => 'password_too_short'], 400);

    $hash = password_hash($p, PASSWORD_DEFAULT);
    db()->prepare('UPDATE users SET password_hash = ? WHERE id = ?')->execute([$hash, $id]);
    audit_log('user_password_reset', 'user', $id);
    json_response(['ok' => true]);
}

json_response(['error' => 'method_or_action_not_allowed'], 405);
