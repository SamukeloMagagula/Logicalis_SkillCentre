<?php
declare(strict_types=1);
require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../includes/helpers.php';
require_login();

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $pid = isset($_GET['person_id']) ? clean_int($_GET['person_id']) : 0;
    if ($pid) {
        $stmt = db()->prepare(
            'SELECT id, person_id, target_role, target_timeline, vendor_focus, steps, notes, updated_at
             FROM roadmaps WHERE person_id = ?'
        );
        $stmt->execute([$pid]);
        $row = $stmt->fetch();
        if (!$row) { json_response(null); }
        $row['steps'] = $row['steps'] ? json_decode($row['steps'], true) : [];
        json_response($row);
    }
    $rows = db()->query(
        'SELECT r.id, r.person_id, r.target_role, r.target_timeline, r.vendor_focus,
                r.steps, r.notes, r.updated_at, p.name AS person_name, p.department
         FROM roadmaps r
         JOIN people p ON p.id = r.person_id
         ORDER BY p.name'
    )->fetchAll();
    foreach ($rows as &$r) {
        $r['steps'] = $r['steps'] ? json_decode($r['steps'], true) : [];
    }
    json_response($rows);
}

require_csrf();
$body = json_body();

if ($method === 'POST') {
    $action = $body['action'] ?? 'save';

    if ($action === 'save') {
        $pid = clean_int($body['person_id'] ?? 0);
        if (!$pid) json_response(['error' => 'person_id_required'], 400);
        $role     = clean_str($body['target_role'] ?? null, 128);
        $timeline = clean_str($body['target_timeline'] ?? null, 16);
        $focus    = clean_str($body['vendor_focus'] ?? null, 64);
        $notes    = clean_str($body['notes'] ?? null, 10000);
        $steps    = isset($body['steps']) && is_array($body['steps'])
                    ? json_encode($body['steps'], JSON_UNESCAPED_UNICODE)
                    : null;

        $stmt = db()->prepare(
            'INSERT INTO roadmaps (person_id, target_role, target_timeline, vendor_focus, steps, notes)
             VALUES (?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
                target_role=VALUES(target_role),
                target_timeline=VALUES(target_timeline),
                vendor_focus=VALUES(vendor_focus),
                steps=VALUES(steps),
                notes=VALUES(notes)'
        );
        $stmt->execute([$pid, $role, $timeline, $focus, $steps, $notes]);
        audit_log('roadmap_save', 'roadmap', $pid, $role);
        json_response(['ok' => true]);
    }

    if ($action === 'delete') {
        $pid = clean_int($body['person_id'] ?? 0);
        if (!$pid) json_response(['error' => 'person_id_required'], 400);
        db()->prepare('DELETE FROM roadmaps WHERE person_id = ?')->execute([$pid]);
        audit_log('roadmap_delete', 'roadmap', $pid);
        json_response(['ok' => true]);
    }
}

json_response(['error' => 'method_or_action_not_allowed'], 405);
