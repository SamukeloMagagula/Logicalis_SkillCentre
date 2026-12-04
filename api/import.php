<?php
declare(strict_types=1);
require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../includes/helpers.php';
require_login();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_response(['error' => 'method_not_allowed'], 405);
}
require_csrf();

$body = json_body();
$people = $body['people'] ?? null;
$replace = !empty($body['replace']);
if (!is_array($people)) json_response(['error' => 'people_array_required'], 400);

$pdo = db();
$pdo->beginTransaction();
try {
    if ($replace) {
        $pdo->exec('DELETE FROM people'); // cascades to certs
    }

    $insPerson = $pdo->prepare(
        'INSERT INTO people
         (name, department, title, office, manager, email, kpi_target, kpi_start, kpi_deadline)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $insCert = $pdo->prepare(
        'INSERT INTO certs
         (person_id, name, vendor, status, passed_date, expiry_date, exam_date, notes, price, currency)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );

    $peopleCount = 0;
    $certCount   = 0;
    foreach ($people as $p) {
        $name = clean_str($p['name'] ?? '', 128);
        if (!$name) continue;
        $kpi = $p['kpi'] ?? [];
        $insPerson->execute([
            $name,
            clean_str($p['department'] ?? null, 64),
            clean_str($p['title'] ?? null, 128),
            clean_str($p['office'] ?? null, 64),
            clean_str($p['manager'] ?? null, 64),
            clean_str($p['email'] ?? null, 128),
            clean_int($kpi['target'] ?? 4, 4),
            clean_date($kpi['startDate'] ?? null),
            clean_date($kpi['deadline'] ?? null),
        ]);
        $pid = (int)$pdo->lastInsertId();
        $peopleCount++;

        foreach (($p['certs'] ?? []) as $c) {
            $cname = clean_str($c['name'] ?? '', 128);
            if (!$cname) continue;
            $insCert->execute([
                $pid,
                $cname,
                clean_str($c['vendor'] ?? null, 64),
                clean_str($c['status'] ?? 'Studying', 32) ?? 'Studying',
                clean_date($c['passedDate'] ?? null),
                clean_date($c['expiryDate'] ?? null),
                clean_date($c['examDate'] ?? null),
                clean_str($c['notes'] ?? null, 10000),
                clean_decimal($c['price'] ?? null),
                strtoupper(clean_str($c['currency'] ?? 'ZAR', 3) ?? 'ZAR'),
            ]);
            $certCount++;
        }
    }

    $pdo->commit();
    audit_log('import', 'people', null, "$peopleCount people, $certCount certs" . ($replace ? ' (replace)' : ''));
    json_response(['ok' => true, 'people' => $peopleCount, 'certs' => $certCount]);
} catch (Throwable $e) {
    $pdo->rollBack();
    json_response(['error' => 'import_failed', 'detail' => $e->getMessage()], 500);
}
