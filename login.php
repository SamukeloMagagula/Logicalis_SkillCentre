<?php
declare(strict_types=1);
require_once __DIR__ . '/includes/auth.php';
require_once __DIR__ . '/includes/helpers.php';

send_security_headers();
session_start_once();
if (current_user()) {
    header('Location: index.php');
    exit;
}

$error = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $user = trim($_POST['username'] ?? '');
    $pass = (string)($_POST['password'] ?? '');
    if (!hash_equals($_SESSION['csrf'] ?? '', $_POST['_csrf'] ?? '')) {
        $error = 'Session expired. Try again.';
    } elseif ($user === '' || $pass === '') {
        $error = 'Enter a username and password.';
    } elseif (login_is_locked_out($user)) {
        $error = 'Too many failed attempts. Try again in 15 minutes.';
        usleep(600_000);
    } elseif (login($user, $pass)) {
        header('Location: index.php');
        exit;
    } else {
        $error = login_is_locked_out($user)
            ? 'Too many failed attempts. Try again in 15 minutes.'
            : 'Invalid credentials.';
        usleep(600_000);
    }
}
$token = csrf_token();
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Sign in — Logicalis SkillCentre</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="styles.css">
</head>
<body class="min-h-screen flex items-center justify-center" style="background:#F4F5F7;">
  <form method="post" class="card" style="width:360px;">
    <div class="brand" style="margin-bottom:16px;">
      <img src="image.png" alt="Logicalis" class="brand-logo">
      <div>
        <div class="text-lg font-semibold">SkillCentre</div>
        <div class="text-xs" style="color:var(--muted);">Sign in to continue</div>
      </div>
    </div>

    <?php if ($error): ?>
      <div class="mb-3 text-sm" style="color:#991B1B;"><?= htmlspecialchars($error, ENT_QUOTES) ?></div>
    <?php endif; ?>

    <input type="hidden" name="_csrf" value="<?= htmlspecialchars($token, ENT_QUOTES) ?>">
    <label>Username</label>
    <input name="username" class="input" required autofocus autocomplete="username">
    <label class="mt-3">Password</label>
    <input name="password" type="password" class="input" required autocomplete="current-password">

    <button type="submit" class="btn-accent px-4 py-2 rounded font-medium mt-4" style="width:100%;">Sign in</button>
  </form>
</body>
</html>
