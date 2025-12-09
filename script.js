// Файл: script.js

// Глобальные переменные
let sessionId = null;
let onlineUpdateInterval = null;
let pageVisible = true;


// 1. РЕАЛЬНЫЙ СЧЕТЧИК ОНЛАЙН ПОЛЬЗОВАТЕЛЕЙ ЧЕРЕЗ PHP

// Генерируем уникальный ID сессии для пользователя
function generateSessionId() {
    // Используем комбинацию из timestamp, случайного числа и user agent
    const timestamp = Date.now();
    const random = Math.random().toString(36).substr(2, 9);
    const userAgent = navigator.userAgent || 'unknown';
    return 'user_' + btoa(timestamp + '|' + random + '|' + userAgent).replace(/[^a-z0-9]/gi, '');
}

// Получаем текущее количество онлайн пользователей
function getOnlineUsers() {
    // Если нет sessionId, создаем его
    if (!sessionId) {
        sessionId = generateSessionId();
        // Сохраняем в localStorage для сохранения между перезагрузками
        if (typeof Storage !== 'undefined') {
            const savedSessionId = localStorage.getItem('kinoobzor_session_id');
            if (!savedSessionId) {
                localStorage.setItem('kinoobzor_session_id', sessionId);
            } else {
                sessionId = savedSessionId;
            }
        }
    }
    
    // Отправляем запрос на сервер
    fetch('online.php?action=update&session_id=' + encodeURIComponent(sessionId) + '&t=' + Date.now())
        .then(response => {
            if (!response.ok) {
                throw new Error('Network response was not ok');
            }
            return response.text();
        })
        .then(count => {
            // Обновляем счетчик на странице
            const counterElement = document.getElementById('online-counter');
            if (counterElement) {
                counterElement.textContent = count;
            }
        })
        .catch(error => {
            console.error('Ошибка при получении счетчика онлайн:', error);
            // В случае ошибки показываем базовое значение
            const counterElement = document.getElementById('online-counter');
            if (counterElement) {
                counterElement.textContent = '5+';
            }
        });
}

// Отмечаем уход пользователя
function markUserLeave() {
    if (sessionId) {
        // Отправляем запрос об уходе
        fetch('online.php?action=leave&session_id=' + encodeURIComponent(sessionId))
            .catch(error => console.error('Ошибка при отметке ухода:', error));
    }
}

// Настройка видимости страницы
function setupPageVisibility() {
    // Современный API для определения видимости страницы
    if (document.hidden !== undefined) {
        document.addEventListener('visibilitychange', function() {
            if (document.hidden) {
                // Страница скрыта
                pageVisible = false;
                if (onlineUpdateInterval) {
                    clearInterval(onlineUpdateInterval);
                    onlineUpdateInterval = null;
                }
                markUserLeave();
            } else {
                // Страница снова видна
                pageVisible = true;
                getOnlineUsers(); // Немедленно обновляем
                startOnlineUpdates();
            }
        });
    }
}

// Запуск периодического обновления счетчика
function startOnlineUpdates() {
    // Очищаем предыдущий интервал
    if (onlineUpdateInterval) {
        clearInterval(onlineUpdateInterval);
    }
    
    // Первый запрос сразу
    getOnlineUsers();
    
    // Затем каждые 30 секунд
    onlineUpdateInterval = setInterval(getOnlineUsers, 30000);
}


// 2. ЗАЩИТА ОТ КОПИРОВАНИЯ
function setupCopyProtection() {
    // Защита от копирования текста
    document.addEventListener('copy', function(e) {
        e.preventDefault();
        alert('Копирование текста с сайта КиноОбзор запрещено!');
    });
    
    // Защита от правого клика
    document.addEventListener('contextmenu', function(e) {
        e.preventDefault();
        alert('Правый клик на сайте КиноОбзор запрещен!');
    });
    
    // Защита от перетаскивания изображений
    document.addEventListener('dragstart', function(e) {
        if (e.target.tagName === 'IMG') {
            e.preventDefault();
        }
    });
}


// 3. ОБРАБОТКА ФОРМЫ КОНТАКТОВ

function setupContactForm() {
    const contactForm = document.getElementById('contactForm');
    if (!contactForm) return;
    
    console.log('Форма контактов найдена, настраиваем обработку...');
    
    // Проверяем статус отправки из URL (после Formspree)
    checkFormStatusFromURL();
    
    // Настраиваем обработчик отправки формы
    contactForm.addEventListener('submit', handleFormSubmit);
    
    // Автосохранение данных формы
    setupFormAutoSave();
}

function checkFormStatusFromURL() {
    const urlParams = new URLSearchParams(window.location.search);
    const formMessage = document.getElementById('formMessage');
    
    if (!formMessage) return;
    
    if (urlParams.get('success') === 'true') {
        showFormMessage('success', '✅ Сообщение успешно отправлено! Мы свяжемся с вами в ближайшее время.');
        
        // Очищаем сохраненные данные формы
        localStorage.removeItem('kinoobzor_form_data');
        
        // Убираем параметры из URL
        const newURL = window.location.pathname;
        window.history.replaceState({}, document.title, newURL);
    }
    
    if (urlParams.get('success') === 'false') {
        showFormMessage('error', '❌ Ошибка при отправке сообщения. Пожалуйста, попробуйте еще раз.');
    }
}

function handleFormSubmit(e) {
    e.preventDefault();
    
    const form = e.target;
    const submitBtn = form.querySelector('.submit-btn');
    
    // Проверяем валидность формы
    if (!form.checkValidity()) {
        showFormMessage('error', '⚠️ Пожалуйста, заполните все обязательные поля корректно.');
        return;
    }
    
    // Показываем сообщение о отправке
    showFormMessage('sending', '📤 Отправка сообщения...');
    
    // Блокируем кнопку отправки
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.classList.add('loading');
    }
    
    // Сохраняем данные перед отправкой
    saveFormData(form);
    
    setTimeout(() => {
        console.log('Данные формы для отправки:', {
            name: form.name.value,
            email: form.email.value,
            phone: form.phone.value,
            subject: form.subject.value,
            message: form.message.value
        });
        
        showFormMessage('success', '✅ Сообщение отправлено! Вы будете перенаправлены на страницу подтверждения...');
        
        // Имитация редиректа Formspree (через 1.5 секунды форма отправится по-настоящему)
        setTimeout(() => {
            form.submit(); // Отправляем форму через Formspree
        }, 1500);
        
    }, 1000);
}

function showFormMessage(type, text) {
    const formMessage = document.getElementById('formMessage');
    if (!formMessage) return;
    
    formMessage.innerHTML = `<div class="message-${type}">${text}</div>`;
    formMessage.className = 'form-message show';
    
    // Автоматически скрываем сообщение через 5 секунд (кроме сообщения об отправке)
    if (type !== 'sending') {
        setTimeout(() => {
            formMessage.className = 'form-message';
        }, 5000);
    }
}

function setupFormAutoSave() {
    const form = document.getElementById('contactForm');
    if (!form) return;
    
    // Восстанавливаем сохраненные данные
    const savedData = localStorage.getItem('kinoobzor_form_data');
    if (savedData) {
        try {
            const data = JSON.parse(savedData);
            if (data.name) form.name.value = data.name;
            if (data.email) form.email.value = data.email;
            if (data.phone) form.phone.value = data.phone;
            if (data.subject) form.subject.value = data.subject;
            if (data.message) form.message.value = data.message;
        } catch (e) {
            console.error('Ошибка при восстановлении данных формы:', e);
        }
    }
    
    // Сохраняем данные при изменении
    ['input', 'change'].forEach(eventType => {
        form.addEventListener(eventType, function() {
            saveFormData(form);
        });
    });
}

function saveFormData(form) {
    const formData = {
        name: form.name.value,
        email: form.email.value,
        phone: form.phone.value,
        subject: form.subject.value,
        message: form.message.value,
        timestamp: new Date().toISOString()
    };
    
    localStorage.setItem('kinoobzor_form_data', JSON.stringify(formData));
}


// 4. ОБРАБОТКА ПРОСМОТРА СООБЩЕНИЙ (для админа)

function showAllMessages() {
    const allMessages = JSON.parse(localStorage.getItem('kinoobzor_all_messages') || '[]');
    const messagesList = document.getElementById('messagesList');
    
    if (!messagesList) {
        alert('Элемент для отображения сообщений не найден');
        return;
    }
    
    if (allMessages.length === 0) {
        messagesList.innerHTML = '<p>📭 Сообщений пока нет.</p>';
        return;
    }
    
    let html = `<h3>📨 Все сохраненные сообщения (${allMessages.length}):</h3>`;
    
    allMessages.forEach((msg, index) => {
        html += `
            <div class="saved-message">
                <div class="message-header">
                    <strong>#${index + 1} от ${msg.name || 'Без имени'}</strong>
                    <span class="message-date">${new Date(msg.timestamp).toLocaleString()}</span>
                </div>
                <div class="message-email">📧 ${msg.email || 'Нет email'}</div>
                <div class="message-phone">📱 ${msg.phone || 'Нет телефона'}</div>
                <div class="message-subject">🏷️ Тема: ${msg.subject || 'Не указана'}</div>
                <div class="message-text">💬 ${msg.message || 'Нет текста'}</div>
            </div>
        `;
    });
    
    messagesList.innerHTML = html;
}


// 5. ИНИЦИАЛИЗАЦИЯ ВСЕГО САЙТА

document.addEventListener('DOMContentLoaded', function() {
    console.log('Сайт КиноОбзор загружен');
    
    // Настройка видимости страницы
    setupPageVisibility();
    
    // Запускаем обновление счетчика онлайн пользователей
    startOnlineUpdates();
    
    // Настройка защиты от копирования
    setupCopyProtection();
    
    // Настройка формы контактов (если на странице есть форма)
    setupContactForm();
    
    // Дополнительные инициализации для разных страниц
    const currentPage = window.location.pathname;
    
    if (currentPage.includes('contacts.html') || currentPage.endsWith('/contacts')) {
        console.log('Страница контактов - дополнительные настройки');
    }
    
    if (currentPage.includes('reviews.html') || currentPage.endsWith('/reviews')) {
        console.log('Страница обзоров - дополнительные настройки');
    }
    
    // Инициализация анимаций и эффектов
    setupAnimations();
    
    // Обновление года в футере
    updateCurrentYear();
});


// 6. АНИМАЦИИ И ЭФФЕКТЫ

function setupAnimations() {
    // Плавная прокрутка для якорей
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function(e) {
            const href = this.getAttribute('href');
            if (href === '#') return;
            
            const targetElement = document.querySelector(href);
            if (targetElement) {
                e.preventDefault();
                targetElement.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });
    
    // Эффект при наведении на карточки фильмов
    document.querySelectorAll('.movie-card, .review-card').forEach(card => {
        card.addEventListener('mouseenter', function() {
            this.style.transform = 'translateY(-5px)';
            this.style.transition = 'transform 0.3s ease';
            this.style.boxShadow = '0 10px 20px rgba(0,0,0,0.15)';
        });
        
        card.addEventListener('mouseleave', function() {
            this.style.transform = 'translateY(0)';
            this.style.boxShadow = '0 2px 5px rgba(0,0,0,0.1)';
        });
    });
}


// 7. ГЛОБАЛЬНЫЕ УТИЛИТЫ


// Функция для отображения текущего года в футере
function updateCurrentYear() {
    const yearElements = document.querySelectorAll('.current-year');
    if (yearElements.length > 0) {
        const currentYear = new Date().getFullYear();
        yearElements.forEach(el => {
            el.textContent = currentYear;
        });
    }
}

// Обработка события beforeunload (при закрытии страницы)
window.addEventListener('beforeunload', function() {
    markUserLeave();
});

// Обработка события unload (при уходе со страницы)
window.addEventListener('unload', function() {
    markUserLeave();
});