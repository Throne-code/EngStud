<?php
declare(strict_types=1);
session_start();
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
function respond(array $data, int $status = 200): never {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}
$input = json_decode(file_get_contents('php://input'), true) ?? [];
$action = $input['action'] ?? '';
if ($action === 'progress') {
    if (isset($input['progress']) && is_array($input['progress'])) {
        $_SESSION['progress'] = $input['progress'];
    }
    respond(['progress' => $_SESSION['progress'] ?? null]);
}
if ($action === 'grade') {
    $bank = json_decode(file_get_contents(__DIR__ . '/data/bank.json'), true);
    $item = null;
    $games = json_decode(file_get_contents(__DIR__ . '/data/games.json'), true);
    foreach (array_merge($bank['lessons'], $bank['tests'], [$games['sprint']]) as $entry) {
        if ($entry['id'] === ($input['id'] ?? '')) { $item = $entry; break; }
    }
    $index = filter_var($input['index'] ?? null, FILTER_VALIDATE_INT);
    if (!$item || $index === false || !isset($item['questions'][$index])) respond(['error' => 'Question not found.'], 404);
    $q = $item['questions'][$index];
    $answer = filter_var($input['answer'] ?? null, FILTER_VALIDATE_INT);
    if ($answer === false || !isset($q['options'][$answer])) respond(['error' => 'Invalid answer.'], 400);
    respond(['correct' => $answer === $q['answer'], 'answer' => $q['answer'], 'why' => $q['why']]);
}
if ($action === 'grammar') {
    $text = trim((string)($input['text'] ?? ''));
    if ($text === '' || (function_exists('mb_strlen') ? mb_strlen($text) : strlen($text)) > 5000) respond(['error' => 'Enter 1–5000 characters.'], 400);
    $rules = json_decode(file_get_contents(__DIR__ . '/data/grammar-rules.json'), true);
    $notes = [];
    foreach ($rules as $rule) {
        $pattern = '~' . $rule['pattern'] . '~iu';
        if (!preg_match($pattern, $text)) continue;
        $notes[] = $rule['label'];
        if ($rule['replace'] === '') {
            $text = preg_replace_callback($pattern, function ($m) {
                $verb = strtolower($m[2]);
                $verb = $verb === 'study' ? 'studies' : $verb . 's';
                return $m[1] . ' ' . $verb;
            }, $text);
        } else {
            $text = preg_replace($pattern, $rule['replace'], $text);
        }
    }
    respond(['corrected' => $text, 'notes' => $notes]);
}
respond(['error' => 'Unknown action.'], 400);
