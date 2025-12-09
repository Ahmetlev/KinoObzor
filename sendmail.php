<?php
if ($_SERVER["REQUEST_METHOD"] == "POST") {
    // Получаем данные из формы
    $name = htmlspecialchars($_POST['name']);
    $email = htmlspecialchars($_POST['email']);
    $message = htmlspecialchars($_POST['message']);
    
    // Ваш email для получения сообщений
    $to = "ahmet02hacker@gmail.com";
    $subject = "Новое сообщение с сайта КиноОбзор";
    
    // Текст сообщения
    $body = "Имя: $name\n";
    $body .= "Email: $email\n\n";
    $body .= "Сообщение:\n$message";
    
    // Заголовки
    $headers = "From: $email\r\n";
    $headers .= "Reply-To: $email\r\n";
    
    // Отправка
    if (mail($to, $subject, $body, $headers)) {
        echo "Сообщение отправлено успешно!";
    } else {
        echo "Ошибка при отправке сообщения.";
    }
} else {
    echo "Неправильный метод запроса.";
}
?>