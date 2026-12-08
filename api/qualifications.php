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
            'SELECT id, person_id, institution, qualification, field_of_study,
                    qualification_type, year_started, year_completed, status, notes
             FROM qualifications WHERE person_id = ? ORDER BY year_completed DESC, id DESC'
        );
        $stmt->execute([$pid]);
        json_response($stmt->fetchAll());
    }
    $rows = db()->query(
        'SELECT id, person_id, institution, qualification, field_of_study,
                qualification_type, year_started, year_completed, status
         FROM qualifications ORDER BY person_id, year_completed DESC, id DESC'
    )->fetchAll();
    json_response($rows);
}

require_csrf();
$body = json_body();

if ($method === 'POST') {
    $action = $body['action'] ?? 'create';

    if ($action === 'create' || $action === 'update') {
        $pid  = clean_int($body['person_id'] ?? 0);
        $inst = clean_str($body['institution'] ?? '', 160);
        $qual = clean_str($body['qualification'] ?? '', 160);
        if (!$pid || !$inst || !$qual) {
            json_response(['error' => 'person_institution_qualification_required'], 400);
        }
        $fields = [
            'person_id'          => $pid,
            'institution'        => $inst,
            'qualification'      => $qual,
            'field_of_study'     => clean_str($body['field_of_study'] ?? null, 160),
            'qualification_type' => clean_str($body['qualification_type'] ?? null, 64),
            'year_started'       => clean_int($body['year_started'] ?? 0) ?: null,
            'year_completed'     => clean_int($body['year_completed'] ?? 0) ?: null,
            'status'             => clean_str($body['status'] ?? 'Completed', 32) ?? 'Completed',
            'notes'              => clean_str($body['notes'] ?? null, 10000),
        ];

        if ($action === 'create') {
            $cols = implode(',', array_keys($fields));
            $ph   = implode(',', array_fill(0, count($fields), '?'));
            $stmt = db()->prepare("INSERT INTO qualifications ($cols) VALUES ($ph)");
            $stmt->execute(array_values($fields));
            $id = (int)db()->lastInsertId();
            audit_log('qualification_create', 'qualification', $id, "$qual @ $inst (person $pid)");
            json_response(['id' => $id], 201);
        }

        $id = clean_int($body['id'] ?? 0);
        if (!$id) json_response(['error' => 'id_required'], 400);
        $sets = implode('=?, ', array_keys($fields)) . '=?';
        $stmt = db()->prepare("UPDATE qualifications SET $sets WHERE id=?");
        $params = array_values($fields);
        $params[] = $id;
        $stmt->execute($params);
        audit_log('qualification_update', 'qualification', $id, "$qual @ $inst");
        json_response(['ok' => true]);
    }

    if ($action === 'delete') {
        $id = clean_int($body['id'] ?? 0);
        if (!$id) json_response(['error' => 'id_required'], 400);
        $row = db()->prepare('SELECT qualification, institution FROM qualifications WHERE id=?');
        $row->execute([$id]);
        $meta = $row->fetch();
        db()->prepare('DELETE FROM qualifications WHERE id=?')->execute([$id]);
        audit_log('qualification_delete', 'qualification', $id,
            $meta ? ($meta['qualification'] . ' @ ' . $meta['institution']) : null);
        json_response(['ok' => true]);
    }
}

json_response(['error' => 'method_or_action_not_allowed'], 405);
