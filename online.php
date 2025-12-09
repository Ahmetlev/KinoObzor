<?php


// Настройки
$data_file = 'online.txt';    // Файл для хранения данных
$timeout = 300;               // 5 минут неактивности (в секундах)

// Разрешаем запросы с любого источника (CORS)
header('Content-Type: text/plain; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST');
header('Cache-Control: no-cache, no-store, must-revalidate');
header('Pragma: no-cache');
header('Expires: 0');

// Функция для получения пользовательского ID
function get_user_id() {
    // 1. Пробуем получить из GET-параметра
    if (!empty($_GET['session_id'])) {
        return trim($_GET['session_id']);
    }
    
    // 2. Пробуем получить из POST-данных
    if (!empty($_POST['session_id'])) {
        return trim($_POST['session_id']);
    }
    
    // 3. Создаем на основе IP и User-Agent
    $ip = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
    $user_agent = $_SERVER['HTTP_USER_AGENT'] ?? 'unknown';
    return 'ip_' . md5($ip . $user_agent);
}

// Чтение данных из файла
function read_online_data($filename) {
    if (!file_exists($filename)) {
        // Создаем файл если его нет
        $initial_data = [];
        file_put_contents($filename, json_encode($initial_data));
        @chmod($filename, 0666);
        return $initial_data;
    }
    
    $content = @file_get_contents($filename);
    if ($content === false || empty($content)) {
        return [];
    }
    
    $data = @json_decode($content, true);
    if ($data === null) {
        // Пробуем старый формат (serialize)
        $data = @unserialize($content);
        if ($data === false) {
            // Файл поврежден, создаем новый
            $initial_data = [];
            file_put_contents($filename, json_encode($initial_data));
            return $initial_data;
        }
    }
    
    return is_array($data) ? $data : [];
}

// Запись данных в файл
function write_online_data($filename, $data) {
    // Сохраняем в JSON формате
    $json_data = json_encode($data, JSON_PRETTY_PRINT);
    $result = @file_put_contents($filename, $json_data, LOCK_EX);
    
    // Если не удалось записать, пробуем без блокировки
    if ($result === false) {
        $result = @file_put_contents($filename, $json_data);
    }
    
    return $result !== false;
}

// Очистка устаревших записей
function cleanup_old_entries(&$data, $timeout) {
    $current_time = time();
    $removed_count = 0;
    
    foreach ($data as $user_id => $last_activity) {
        if ($current_time - $last_activity > $timeout) {
            unset($data[$user_id]);
            $removed_count++;
        }
    }
    
    return $removed_count;
}

// ОСНОВНОЙ КОД

try {
    // Получаем действие
    $action = $_GET['action'] ?? $_POST['action'] ?? 'update';
    $user_id = get_user_id();
    $current_time = time();
    
    // Читаем текущие данные
    $online_data = read_online_data($data_file);
    
    // Обрабатываем разные действия
    switch ($action) {
        case 'update':
            // Очищаем устаревшие записи
            cleanup_old_entries($online_data, $timeout);
            
            // Добавляем/обновляем текущего пользователя
            $online_data[$user_id] = $current_time;
            
            // Сохраняем данные
            write_online_data($data_file, $online_data);
            
            // Возвращаем количество онлайн
            echo count($online_data);
            break;
            
        case 'leave':
            // Удаляем пользователя при уходе
            if (isset($online_data[$user_id])) {
                unset($online_data[$user_id]);
                write_online_data($data_file, $online_data);
            }
            echo 'OK';
            break;
            
        case 'get':
            // Просто получаем количество без обновления
            cleanup_old_entries($online_data, $timeout);
            write_online_data($data_file, $online_data);
            echo count($online_data);
            break;
            
        case 'clear':
            // Очистка всех данных (для админа)
            $online_data = [];
            write_online_data($data_file, $online_data);
            echo 'CLEARED';
            break;
            
        case 'info':
            // Подробная информация (для отладки)
            cleanup_old_entries($online_data, $timeout);
            $result = [
                'count' => count($online_data),
                'users' => array_map(function($time) {
                    return [
                        'last_active' => date('H:i:s', $time),
                        'inactive_sec' => time() - $time
                    ];
                }, $online_data),
                'timestamp' => time()
            ];
            header('Content-Type: application/json');
            echo json_encode($result, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
            break;
            
        default:
            echo '0';
    }
    
} catch (Exception $e) {
    // В случае ошибки возвращаем 0
    echo '0';
}

// Закрываем соединение для быстрого ответа
if (function_exists('fastcgi_finish_request')) {
    @fastcgi_finish_request();
}
?>