<?php
declare(strict_types=1);
require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../includes/helpers.php';
require_login();

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    json_response(['error' => 'method_not_allowed'], 405);
}

$limit  = max(1, min(500, clean_int($_GET['limit'] ?? 200, 200)));
$action = clean_str($_GET['action'] ?? null, 64);
$user   = clean_str($_GET['user'] ?? null, 64);

$sql = 'SELECT id, user_id, username, action, entity, entity_id, detail, ip, created_at
        FROM audit_log WHERE 1=1';
$params = [];
if ($action) { $sql .= ' AND action = ?';   $params[] = $action; }
if ($user)   { $sql .= ' AND username = ?'; $params[] = $user; }
$sql .= ' ORDER BY id DESC LIMIT ' . $limit;

$stmt = db()->prepare($sql);
$stmt->execute($params);
json_response($stmt->fetchAll());
