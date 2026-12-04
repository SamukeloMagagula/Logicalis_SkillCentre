<?php
declare(strict_types=1);
// One-off admin seeding tool. DELETE this file after first use.
require_once __DIR__ . '/includes/db.php';

$done = false; $error = ''; $created = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $user = trim($_POST['username'] ?? '');
    $pass = (string)($_POST['password'] ?? '');
    if (strlen($user) < 3 || strlen($pass) < 8) {
        $error = 'Username must be at least 3 chars and password at least 8 chars.';
    } else {
        try {
            $hash = password_hash($pass, PASSWORD_DEFAULT);
            db()->prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)')
               ->execute([$user, $hash]);
            $done = true;
            $created = $user;
        } catch (PDOException $e) {
            $error = $e->getCode() === '23000' ? 'That username already exists.' : 'DB error: ' . $e->getMessage();
        }
    }
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"><title>SkillCentre setup</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="stylesheet" href="styles.css">
</head>
<body class="min-h-screen flex items-center justify-center" style="background:#F4F5F7;">
  <div class="card" style="width:420px;">
    <h1 class="text-lg font-semibold mb-2">Create admin account</h1>
    <p class="text-sm mb-4" style="color:var(--muted);">
      Use this once to create the first login. <b>Delete <code>setup.php</code> immediately afterwards.</b>
    </p>

    <?php if ($done): ?>
      <div class="text-sm" style="color:#047857;">
        Admin <b><?= htmlspecialchars($created, ENT_QUOTES) ?></b> created.
        Now delete <code>setup.php</code> and go to <a href="login.php" class="underline">login</a>.
      </div>
    <?php else: ?>
      <?php if ($error): ?>
        <div class="mb-3 text-sm" style="color:#991B1B;"><?= htmlspecialchars($error, ENT_QUOTES) ?></div>
      <?php endif; ?>
      <form method="post">
        <label>Username</label>
        <input name="username" class="input" required>
        <label class="mt-3">Password</label>
        <input name="password" type="password" class="input" required minlength="8">
        <button class="btn-accent px-4 py-2 rounded font-medium mt-4" style="width:100%;">Create admin</button>
      </form>
    <?php endif; ?>
  </div>
</body>
</html>
