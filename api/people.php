<?php
declare(strict_types=1);
require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../includes/helpers.php';
require_login();

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $people = db()->query(
        'SELECT id, name, department, title, office, manager, email,
                kpi_target, kpi_start, kpi_deadline
         FROM people ORDER BY name'
    )->fetchAll();

    $certsByPerson = [];
    $qualsByPerson = [];
    if ($people) {
        $certs = db()->query(
            "SELECT id, person_id, name, vendor, status,
                    passed_date, expiry_date, exam_date, notes, price, currency
             FROM certs ORDER BY id"
        )->fetchAll();
        foreach ($certs as $c) {
            $pid = (int)$c['person_id'];
            $certsByPerson[$pid][] = [
                'id'         => (int)$c['id'],
                'name'       => $c['name'],
                'vendor'     => $c['vendor'] ?? '',
                'status'     => $c['status'],
                'passedDate' => $c['passed_date'] ?? '',
                'expiryDate' => $c['expiry_date'] ?? '',
                'examDate'   => $c['exam_date'] ?? '',
                'notes'      => $c['notes'] ?? '',
                'price'      => $c['price'] ?? '',
                'currency'   => $c['currency'] ?? 'ZAR',
            ];
        }

        $quals = db()->query(
            "SELECT id, person_id, institution, qualification, field_of_study,
                    qualification_type, year_started, year_completed, status, notes
             FROM qualifications ORDER BY year_completed DESC, id DESC"
        )->fetchAll();
        foreach ($quals as $q) {
            $pid = (int)$q['person_id'];
            $qualsByPerson[$pid][] = [
                'id'                => (int)$q['id'],
                'institution'       => $q['institution'],
                'qualification'     => $q['qualification'],
                'fieldOfStudy'      => $q['field_of_study'] ?? '',
                'qualificationType' => $q['qualification_type'] ?? '',
                'yearStarted'       => $q['year_started'] ? (int)$q['year_started'] : null,
                'yearCompleted'     => $q['year_completed'] ? (int)$q['year_completed'] : null,
                'status'            => $q['status'],
                'notes'             => $q['notes'] ?? '',
            ];
        }
    }

    $out = [];
    foreach ($people as $p) {
        $id = (int)$p['id'];
        $out[] = [
            'id'         => $id,
            'name'       => $p['name'],
            'department' => $p['department'] ?? '',
            'title'      => $p['title'] ?? '',
            'office'     => $p['office'] ?? '',
            'manager'    => $p['manager'] ?? '',
            'email'      => $p['email'] ?? '',
            'kpi'        => [
                'target'    => (int)$p['kpi_target'],
                'startDate' => $p['kpi_start'] ?? '',
                'deadline'  => $p['kpi_deadline'] ?? '',
            ],
            'certs'          => $certsByPerson[$id] ?? [],
            'qualifications' => $qualsByPerson[$id] ?? [],
        ];
    }
    json_response($out);
}

require_csrf();
$body = json_body();

if ($method === 'POST') {
    $action = $body['action'] ?? 'create_person';

    if ($action === 'create_person') {
        $name = clean_str($body['name'] ?? '', 128);
        if (!$name) json_response(['error' => 'name_required'], 400);
        $kpi = $body['kpi'] ?? [];
        $stmt = db()->prepare(
            'INSERT INTO people
             (name, department, title, office, manager, email, kpi_target, kpi_start, kpi_deadline)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            $name,
            clean_str($body['department'] ?? null, 64),
            clean_str($body['title'] ?? null, 128),
            clean_str($body['office'] ?? null, 64),
            clean_str($body['manager'] ?? null, 64),
            clean_str($body['email'] ?? null, 128),
            clean_int($kpi['target'] ?? 4, 4),
            clean_date($kpi['startDate'] ?? null),
            clean_date($kpi['deadline'] ?? null),
        ]);
        $newId = (int)db()->lastInsertId();
        audit_log('person_create', 'person', $newId, $name);
        json_response(['id' => $newId], 201);
    }

    if ($action === 'update_person') {
        $id = clean_int($body['id'] ?? 0);
        if (!$id) json_response(['error' => 'id_required'], 400);
        $name = clean_str($body['name'] ?? '', 128);
        if (!$name) json_response(['error' => 'name_required'], 400);
        $kpi = $body['kpi'] ?? [];
        $stmt = db()->prepare(
            'UPDATE people SET name=?, department=?, title=?, office=?, manager=?, email=?,
                kpi_target=?, kpi_start=?, kpi_deadline=? WHERE id=?'
        );
        $stmt->execute([
            $name,
            clean_str($body['department'] ?? null, 64),
            clean_str($body['title'] ?? null, 128),
            clean_str($body['office'] ?? null, 64),
            clean_str($body['manager'] ?? null, 64),
            clean_str($body['email'] ?? null, 128),
            clean_int($kpi['target'] ?? 4, 4),
            clean_date($kpi['startDate'] ?? null),
            clean_date($kpi['deadline'] ?? null),
            $id,
        ]);
        audit_log('person_update', 'person', $id, $name);
        json_response(['ok' => true]);
    }

    if ($action === 'delete_person') {
        $id = clean_int($body['id'] ?? 0);
        if (!$id) json_response(['error' => 'id_required'], 400);
        $row = db()->prepare('SELECT name FROM people WHERE id=?');
        $row->execute([$id]);
        $pname = $row->fetchColumn();
        db()->prepare('DELETE FROM people WHERE id=?')->execute([$id]);
        audit_log('person_delete', 'person', $id, $pname ?: null);
        json_response(['ok' => true]);
    }

    if ($action === 'create_cert') {
        $pid = clean_int($body['person_id'] ?? 0);
        $name = clean_str($body['name'] ?? '', 128);
        if (!$pid || !$name) json_response(['error' => 'person_and_name_required'], 400);
        $stmt = db()->prepare(
            'INSERT INTO certs
             (person_id, name, vendor, status, passed_date, expiry_date, exam_date, notes, price, currency)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            $pid,
            $name,
            clean_str($body['vendor'] ?? null, 64),
            clean_str($body['status'] ?? 'Studying', 32) ?? 'Studying',
            clean_date($body['passedDate'] ?? null),
            clean_date($body['expiryDate'] ?? null),
            clean_date($body['examDate'] ?? null),
            clean_str($body['notes'] ?? null, 10000),
            clean_decimal($body['price'] ?? null),
            strtoupper(clean_str($body['currency'] ?? 'ZAR', 3) ?? 'ZAR'),
        ]);
        $newId = (int)db()->lastInsertId();
        audit_log('cert_create', 'cert', $newId, "$name (person $pid)");
        json_response(['id' => $newId], 201);
    }

    if ($action === 'update_cert') {
        $id = clean_int($body['id'] ?? 0);
        if (!$id) json_response(['error' => 'id_required'], 400);
        $name = clean_str($body['name'] ?? '', 128);
        if (!$name) json_response(['error' => 'name_required'], 400);
        $stmt = db()->prepare(
            'UPDATE certs SET name=?, vendor=?, status=?, passed_date=?, expiry_date=?, exam_date=?, notes=?, price=?, currency=? WHERE id=?'
        );
        $stmt->execute([
            $name,
            clean_str($body['vendor'] ?? null, 64),
            clean_str($body['status'] ?? 'Studying', 32) ?? 'Studying',
            clean_date($body['passedDate'] ?? null),
            clean_date($body['expiryDate'] ?? null),
            clean_date($body['examDate'] ?? null),
            clean_str($body['notes'] ?? null, 10000),
            clean_decimal($body['price'] ?? null),
            strtoupper(clean_str($body['currency'] ?? 'ZAR', 3) ?? 'ZAR'),
            $id,
        ]);
        audit_log('cert_update', 'cert', $id, $name);
        json_response(['ok' => true]);
    }

    if ($action === 'delete_cert') {
        $id = clean_int($body['id'] ?? 0);
        if (!$id) json_response(['error' => 'id_required'], 400);
        $row = db()->prepare('SELECT name FROM certs WHERE id=?');
        $row->execute([$id]);
        $cname = $row->fetchColumn();
        db()->prepare('DELETE FROM certs WHERE id=?')->execute([$id]);
        audit_log('cert_delete', 'cert', $id, $cname ?: null);
        json_response(['ok' => true]);
    }
}

json_response(['error' => 'method_or_action_not_allowed'], 405);
