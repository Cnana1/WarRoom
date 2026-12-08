<?php
// =====================================================================
// LEGACY (v3).  The supported backend is now server.js (Node + SQLite) - it
// adds email, password reset, recovery codes, Google sign-in, run saves,
// daily settings/history and multiplayer.  This file still answers the old
// account + daily actions for plain PHP hosting, without those features.
//
// War Room - account API (v3: username + password, users tracked in
// data/users.json).  Same endpoints as server.js (Node), so the game works
// with either backend.
//
//   POST api.php  action=ping                         -> { ok, v:3, server:"php" }
//                 action=register name pass [profile] -> { ok, name, token, profile, trophies }
//                 action=login    name pass           -> { ok, name, token, profile, trophies }
//                 action=session  token               -> { ok, name, profile, trophies }
//                 action=save     token data          -> { ok, profile }
//                 action=logout   token               -> { ok }
//                 action=leaderboard                  -> { ok, rows:[{name, wave, ticks}] }
//                 action=daily_board  date            -> { ok, date, rows:[{name, score, complete, secs, fighter}] }
//                 action=daily_submit date score kills secs complete fighter [token | name]
//                                                     -> { ok, date, rank, name, rows }
//
// data/daily.json: { "YYYY-MM-DD": [ best row per player, top 100 ] }  (14 days kept)
//
// data/users.json:
//   { "version":3, "users": { "<lowercase name>": {
//       "name", "hash" (pbkdf2_sha256$iterations$salt$hash), "created",
//       "lastLogin", "logins", "tokens":[{"h": sha256(token), "exp"}],
//       "trophies":[8 level stars], "profile":{ stats, trophies, seen, best } } } }
//
// Passwords are never stored - only salted PBKDF2-SHA256 hashes.  Session
// tokens are stored hashed too.  The data folder gets an .htaccess that
// blocks web access; on other servers keep data/ outside the web root or
// block it in the server config.
//
// Old v1/v2 saves (accounts/<name>.json, name only, no password) are
// imported into a new account the first time that name registers.
// =====================================================================

header('Content-Type: application/json');
header('Cache-Control: no-store');

const PBKDF2_ITER = 120000;
const TOKEN_DAYS = 30;

$DATA = __DIR__ . '/data';
if (!is_dir($DATA)) { @mkdir($DATA, 0775, true); }
if (!file_exists("$DATA/.htaccess")) { @file_put_contents("$DATA/.htaccess", "Require all denied\nDeny from all\n"); }
if (!file_exists("$DATA/index.html")) { @file_put_contents("$DATA/index.html", ""); }
$USERS = "$DATA/users.json";
$DAILY = "$DATA/daily.json";
const LEVEL_STARS = 8;

function respond($a) { echo json_encode($a); exit; }

function req($k, $d = '') {
    if (isset($_POST[$k])) return $_POST[$k];
    if (isset($_GET[$k])) return $_GET[$k];
    static $json = null;
    if ($json === null) {
        $json = json_decode(file_get_contents('php://input'), true);
        if (!is_array($json)) $json = array();
    }
    return isset($json[$k]) ? $json[$k] : $d;
}

function clean_id($k) { return preg_replace('/[^a-z0-9_]/', '', strtolower((string) $k)); }

function normalize_profile($p) {
    $out = array('v' => 3, 'stats' => array(), 'trophies' => array(), 'seen' => array());
    if (is_string($p)) $p = json_decode($p, true);
    if (!is_array($p)) return $out;
    foreach (array('stats', 'trophies', 'seen') as $sec) {
        if (!isset($p[$sec]) || !is_array($p[$sec])) continue;
        foreach ($p[$sec] as $k => $v) {
            $id = clean_id($k);
            if ($id === '') continue;
            if ($sec === 'stats' && is_numeric($v)) $out['stats'][$id] = max(0, (int) $v);
            if ($sec === 'trophies' && $v) $out['trophies'][$id] = is_numeric($v) ? (int) $v : 1;
            if ($sec === 'seen' && $v) $out['seen'][$id] = 1;
        }
    }
    if (isset($p['best']) && is_array($p['best']) && isset($p['best']['wave'])) {
        $out['best'] = array('wave' => max(0, (int) $p['best']['wave']), 'ticks' => max(0, (int) (isset($p['best']['ticks']) ? $p['best']['ticks'] : 0)));
    }
    return $out;
}

function better_best($a, $b) {
    if (!$a) return $b;
    if (!$b) return $a;
    if ($b['wave'] > $a['wave'] || ($b['wave'] == $a['wave'] && $b['ticks'] > $a['ticks'])) return $b;
    return $a;
}

// merge never loses progress: max stats, union trophies / seen, best survival run
function merge_profiles($a, $b) {
    $out = $a;
    foreach ($b['stats'] as $k => $v) $out['stats'][$k] = max(isset($out['stats'][$k]) ? $out['stats'][$k] : 0, $v);
    foreach ($b['trophies'] as $k => $v) if (!isset($out['trophies'][$k])) $out['trophies'][$k] = $v;
    foreach ($b['seen'] as $k => $v) $out['seen'][$k] = 1;
    $best = better_best(isset($a['best']) ? $a['best'] : null, isset($b['best']) ? $b['best'] : null);
    if ($best) $out['best'] = $best;
    return $out;
}

function normalize_stars($t) {
    $out = array();
    for ($i = 0; $i < LEVEL_STARS; $i++) $out[$i] = (is_array($t) && isset($t[$i])) ? (bool) $t[$i] : false;
    return $out;
}

function hash_password($pass) {
    $salt = bin2hex(random_bytes(16));
    return 'pbkdf2_sha256$' . PBKDF2_ITER . '$' . $salt . '$' . hash_pbkdf2('sha256', $pass, $salt, PBKDF2_ITER, 64);
}

function verify_password($pass, $stored) {
    $p = explode('$', (string) $stored);
    if (count($p) !== 4 || $p[0] !== 'pbkdf2_sha256') return false;
    return hash_equals($p[3], hash_pbkdf2('sha256', $pass, $p[2], (int) $p[1], 64));
}

// read-modify-write users.json under an exclusive lock
function with_db($fn) {
    global $USERS;
    $fp = fopen($USERS . '.lock', 'c');
    if (!$fp) respond(array('ok' => false, 'error' => 'storage', 'message' => 'Cannot write to the data folder.'));
    flock($fp, LOCK_EX);
    $db = file_exists($USERS) ? json_decode(file_get_contents($USERS), true) : null;
    if (!is_array($db) || !isset($db['users']) || !is_array($db['users'])) $db = array('version' => 3, 'users' => array());
    $changed = false;
    $res = $fn($db, $changed);
    if ($changed) {
        $tmp = $USERS . '.tmp';
        file_put_contents($tmp, json_encode($db, JSON_PRETTY_PRINT));
        rename($tmp, $USERS);
    }
    flock($fp, LOCK_UN);
    fclose($fp);
    return $res;
}

// same lock pattern for the daily leaderboard file
function with_daily($fn) {
    global $DAILY;
    $fp = fopen($DAILY . '.lock', 'c');
    if (!$fp) respond(array('ok' => false, 'error' => 'storage', 'message' => 'Cannot write to the data folder.'));
    flock($fp, LOCK_EX);
    $b = file_exists($DAILY) ? json_decode(file_get_contents($DAILY), true) : null;
    if (!is_array($b)) $b = array();
    $changed = false;
    $res = $fn($b, $changed);
    if ($changed) {
        file_put_contents($DAILY . '.tmp', json_encode($b));
        rename($DAILY . '.tmp', $DAILY);
    }
    flock($fp, LOCK_UN);
    fclose($fp);
    return $res;
}

function issue_token(&$user) {
    $tok = bin2hex(random_bytes(32));
    $now = time();
    $keep = array();
    foreach ((isset($user['tokens']) ? $user['tokens'] : array()) as $t) if ($t['exp'] > $now) $keep[] = $t;
    $keep[] = array('h' => hash('sha256', $tok), 'exp' => $now + TOKEN_DAYS * 86400);
    $user['tokens'] = array_slice($keep, -5);
    return $tok;
}

function find_by_token(&$db, $tok) {
    if (!$tok) return null;
    $h = hash('sha256', $tok);
    $now = time();
    foreach ($db['users'] as $key => $u) {
        foreach ((isset($u['tokens']) ? $u['tokens'] : array()) as $t) {
            if (hash_equals($t['h'], $h) && $t['exp'] > $now) return $key;
        }
    }
    return null;
}

function public_user($u, $tok = null) {
    $r = array('ok' => true, 'name' => $u['name'], 'profile' => $u['profile'], 'trophies' => normalize_stars(isset($u['trophies']) ? $u['trophies'] : array()));
    if ($tok) $r['token'] = $tok;
    return $r;
}

$action = (string) req('action');

if ($action === 'ping') respond(array('ok' => true, 'v' => 3, 'server' => 'php'));

if ($action === 'register' || $action === 'login') {
    $name = trim((string) req('name'));
    $pass = (string) req('pass');
    if (!preg_match('/^[A-Za-z0-9_\-]{3,20}$/', $name)) respond(array('ok' => false, 'error' => 'bad_name', 'message' => 'Usernames are 3-20 letters, numbers, _ or -.'));
    if (strlen($pass) < 6 || strlen($pass) > 72) respond(array('ok' => false, 'error' => 'bad_pass', 'message' => 'Passwords need 6-72 characters.'));
    $key = strtolower($name);
    if ($action === 'register') {
        $carry = normalize_profile(req('profile', ''));
        $res = with_db(function (&$db, &$changed) use ($key, $name, $pass, $carry) {
            if (isset($db['users'][$key])) return array('ok' => false, 'error' => 'taken');
            $profile = $carry;
            $stars = normalize_stars(array());
            $legacy = __DIR__ . '/accounts/' . preg_replace('/[^A-Za-z0-9 _\-]/', '', $name) . '.json';
            if (file_exists($legacy)) {
                $old = json_decode(file_get_contents($legacy), true);
                if (is_array($old)) {
                    if (isset($old['profile'])) $profile = merge_profiles($profile, normalize_profile($old['profile']));
                    $stars = normalize_stars(isset($old['trophies']) ? $old['trophies'] : array());
                }
            }
            $now = date('c');
            $u = array('name' => $name, 'hash' => hash_password($pass), 'created' => $now, 'lastLogin' => $now, 'logins' => 1,
                       'tokens' => array(), 'trophies' => $stars, 'profile' => $profile);
            $tok = issue_token($u);
            $db['users'][$key] = $u;
            $changed = true;
            return public_user($u, $tok);
        });
        respond($res);
    }
    $res = with_db(function (&$db, &$changed) use ($key, $pass) {
        if (!isset($db['users'][$key]) || !verify_password($pass, $db['users'][$key]['hash'])) return array('ok' => false, 'error' => 'bad_login');
        $u = &$db['users'][$key];
        $u['lastLogin'] = date('c');
        $u['logins'] = (isset($u['logins']) ? $u['logins'] : 0) + 1;
        $tok = issue_token($u);
        $changed = true;
        return public_user($u, $tok);
    });
    if (!$res['ok']) usleep(400000);
    respond($res);
}

if ($action === 'session' || $action === 'save' || $action === 'logout') {
    $tok = (string) req('token');
    $data = req('data', '');
    $res = with_db(function (&$db, &$changed) use ($tok, $action, $data) {
        $key = find_by_token($db, $tok);
        if ($key === null) return array('ok' => false, 'error' => 'bad_token');
        $u = &$db['users'][$key];
        if ($action === 'logout') {
            $h = hash('sha256', $tok);
            $keep = array();
            foreach ($u['tokens'] as $t) if (!hash_equals($t['h'], $h)) $keep[] = $t;
            $u['tokens'] = $keep;
            $changed = true;
            return array('ok' => true);
        }
        if ($action === 'save') {
            $d = is_string($data) ? json_decode($data, true) : $data;
            if (!is_array($d)) $d = array();
            $u['profile'] = merge_profiles(normalize_profile(isset($d['profile']) ? $d['profile'] : null), normalize_profile($u['profile']));
            $stars = normalize_stars(isset($d['trophies']) ? $d['trophies'] : array());
            $old = normalize_stars(isset($u['trophies']) ? $u['trophies'] : array());
            for ($i = 0; $i < LEVEL_STARS; $i++) $stars[$i] = $stars[$i] || $old[$i];
            $u['trophies'] = $stars;
            $u['savedAt'] = date('c');
            $changed = true;
            return array('ok' => true, 'profile' => $u['profile']);
        }
        return public_user($u);
    });
    respond($res);
}

if ($action === 'leaderboard') {
    $rows = with_db(function (&$db, &$changed) {
        $rows = array();
        foreach ($db['users'] as $u) {
            if (isset($u['profile']['best']['wave']) && $u['profile']['best']['wave'] > 0) {
                $rows[] = array('name' => $u['name'], 'wave' => $u['profile']['best']['wave'], 'ticks' => $u['profile']['best']['ticks']);
            }
        }
        usort($rows, function ($a, $b) { return $b['wave'] - $a['wave'] ?: $b['ticks'] - $a['ticks']; });
        return array_slice($rows, 0, 10);
    });
    respond(array('ok' => true, 'rows' => $rows));
}

if ($action === 'daily_submit' || $action === 'daily_board') {
    $date = (string) req('date');
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) respond(array('ok' => false, 'error' => 'bad_date'));
    $public = function ($r) { return array('name' => $r['name'], 'score' => $r['score'], 'complete' => !empty($r['complete']), 'secs' => $r['secs'], 'fighter' => $r['fighter']); };
    if ($action === 'daily_board') {
        $board = with_daily(function (&$b, &$changed) { return $b; });
        $rows = isset($board[$date]) ? array_slice($board[$date], 0, 10) : array();
        respond(array('ok' => true, 'date' => $date, 'rows' => array_map($public, $rows)));
    }
    $now = time();
    $ok = array(gmdate('Y-m-d', $now - 86400), gmdate('Y-m-d', $now), gmdate('Y-m-d', $now + 86400));
    if (!in_array($date, $ok, true)) respond(array('ok' => false, 'error' => 'bad_date'));
    $score = (int) floor((float) req('score', -1));
    if ($score < 0 || $score > 250000) respond(array('ok' => false, 'error' => 'bad_score'));
    $tok = (string) req('token');
    $name = null; $account = false;
    if ($tok !== '') {
        $name = with_db(function (&$db, &$changed) use ($tok) { $k = find_by_token($db, $tok); return $k ? $db['users'][$k]['name'] : null; });
        if ($name) $account = true;
    }
    if (!$name) {
        $g = substr(preg_replace('/[^A-Za-z0-9_\-]/', '', (string) req('name', 'Guest')), 0, 16);
        $name = ($g !== '' ? $g : 'Guest') . ' (guest)';
    }
    $row = array('name' => $name, 'score' => $score, 'account' => $account, 'complete' => ((string) req('complete') === '1'),
                 'kills' => max(0, (int) req('kills', 0)), 'secs' => max(0, (int) req('secs', 0)),
                 'fighter' => substr(clean_id(req('fighter', '')), 0, 12), 'ts' => $now);
    $res = with_daily(function (&$b, &$changed) use ($date, $row, $now, $public) {
        $list = isset($b[$date]) ? $b[$date] : array();
        $found = -1;
        foreach ($list as $i => $r) if (strtolower($r['name']) === strtolower($row['name'])) { $found = $i; break; }
        if ($found < 0) $list[] = $row; elseif ($row['score'] > $list[$found]['score']) $list[$found] = $row;
        usort($list, function ($x, $y) { return ($y['score'] - $x['score']) ?: ($x['secs'] - $y['secs']); });
        $b[$date] = array_slice($list, 0, 100);
        $cut = gmdate('Y-m-d', $now - 14 * 86400);
        foreach (array_keys($b) as $d) if ($d < $cut) unset($b[$d]);
        $changed = true;
        $rank = 0;
        foreach ($b[$date] as $i => $r) if (strtolower($r['name']) === strtolower($row['name'])) { $rank = $i + 1; break; }
        return array('ok' => true, 'date' => $date, 'rank' => $rank, 'name' => $row['name'], 'rows' => array_map($public, array_slice($b[$date], 0, 10)));
    });
    respond($res);
}

respond(array('ok' => false, 'error' => 'unknown_action'));
