export function sanitize(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

export function renderDoctors(doctors, container) {
    if (doctors.length === 0) {
        container.innerHTML = `<p class="empty-state">Врачи не найдены</p>`;
        return;
    }

    container.innerHTML = doctors.map(doc => `
        <div class="doctor-card" data-id="${doc.id}">
            <img src="${sanitize(doc.photo)}" alt="${sanitize(doc.name)}" class="doctor-photo" 
                 onerror="this.src='data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2270%22 height=%2270%22><rect fill=%22%23ccc%22 width=%2270%22 height=%2270%22/><text x=%2235%22 y=%2240%22 text-anchor=%22middle%22 fill=%22%23666%22>👨‍⚕️</text></svg>'">
            <div class="doctor-info">
                <div class="doctor-name">${sanitize(doc.name)}</div>
                <div class="doctor-specialty">Специальность: ${sanitize(doc.specialty.toLowerCase())}</div>
                <div class="doctor-experience">Стаж: ${doc.experience} лет</div>
            </div>
            <button class="btn-book book-btn" data-id="${doc.id}">Записаться</button>
        </div>
    `).join('');
}

export function renderAppointments(appointments, container, activeTab) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const upcoming = [];
    const past = [];
    
    appointments.forEach(apt => {
        if (apt.status === 'cancelled') return;
        
        const [day, month, year] = apt.date.split('.').map(Number);
        const aptDate = new Date(year, month - 1, day);
        const [hours, minutes] = apt.time.split(':').map(Number);
        aptDate.setHours(hours, minutes);
        
        if (apt.status === 'completed' || aptDate < today) {
            past.push(apt);
        } else {
            upcoming.push(apt);
        }
    });
    
    const list = activeTab === 'upcoming' ? upcoming : past;
    
    if (list.length === 0) {
        container.innerHTML = `<p class="empty-state">${activeTab === 'upcoming' ? 'Нет предстоящих записей' : 'Нет прошедших записей'}</p>`;
        return;
    }
    
    container.innerHTML = list.map(apt => {
        const dateLabel = formatDateLabel(apt.date, apt.time);
        const isPast = activeTab === 'past';
        const starsHtml = isPast ? renderStars(apt.rating || 0) : '';
        
        const actionsHtml = isPast 
            ? `<div class="rating-row">
                   <div class="stars" data-id="${apt.id}">${starsHtml}</div>
                   <button class="btn-rate rate-btn" data-id="${apt.id}">Оценить прием</button>
               </div>`
            : `<div class="appointment-actions">
                   <button class="btn-action btn-complete complete-btn" data-id="${apt.id}">Завершить прием</button>
                   <button class="btn-action btn-cancel cancel-btn" data-id="${apt.id}">Отменить</button>
               </div>`;
        
        return `
            <div>
                <div class="appointment-date">${dateLabel}</div>
                <div class="appointment-card">
                    <img src="${sanitize(apt.photo || '')}" alt="${sanitize(apt.doctorName)}" class="doctor-photo"
                         onerror="this.src='data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2270%22 height=%2270%22><rect fill=%22%23ccc%22 width=%2270%22 height=%2270%22/><text x=%2235%22 y=%2240%22 text-anchor=%22middle%22 fill=%22%23666%22>👨‍⚕️</text></svg>'">
                    <div class="appointment-info">
                        <div class="doctor-name">${sanitize(apt.doctorName)}</div>
                        <div class="doctor-specialty">Специальность: ${sanitize(apt.specialty?.toLowerCase() || 'терапевт')}</div>
                        <div class="doctor-experience">Стаж: ${apt.experience || 10} лет</div>
                    </div>
                    ${actionsHtml}
                </div>
            </div>
        `;
    }).join('');
}

function formatDateLabel(dateStr, timeStr) {
    const [day, month, year] = dateStr.split('.').map(Number);
    const date = new Date(year, month - 1, day);
    const monthName = date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
    return `${monthName} ${timeStr}`;
}

function renderStars(rating) {
    let html = '';
    for (let i = 1; i <= 5; i++) {
        html += `<span class="star ${i <= rating ? 'filled' : ''}" data-value="${i}">★</span>`;
    }
    return html;
}

export function showLoader(container) {
    container.innerHTML = `<div class="loader">Загрузка...</div>`;
}

export function renderSlots(slots, container) {
    if (slots.length === 0) {
        container.innerHTML = '<p class="empty-state">Нет доступных слотов</p>';
        return;
    }
    
    container.innerHTML = slots.map(slot => `
        <button type="button" class="slot-btn ${slot.isAvailable ? '' : 'disabled'}" 
                data-time="${slot.time}" data-date="${slot.date}" 
                ${!slot.isAvailable ? 'disabled' : ''}>
            ${slot.time}
        </button>
    `).join('');
}

export function renderDateSelector(dates, container, selectedDate) {
    container.innerHTML = dates.map(date => `
        <button type="button" class="date-btn ${date.value === selectedDate ? 'selected' : ''}" 
                data-date="${date.value}">
            ${date.label}
        </button>
    `).join('');
}

export function showError(container, message, statusCode) {
    let icon = '❌';
    let hint = 'Попробуйте обновить страницу позже.';
    
    if (statusCode === 404) {
        icon = '🔍';
        hint = 'Данные не найдены. Проверьте параметры запроса.';
    } else if (statusCode === 500) {
        icon = '⚠️';
        hint = 'Проблема на стороне сервера. Попробуйте через несколько минут.';
    }
    
    container.innerHTML = `
        <div class="error-state">
            <div class="error-icon">${icon}</div>
            <div class="error-text">${sanitize(message)}</div>
            <div class="error-hint"><small>${hint}</small></div>
            ${statusCode ? `<div class="error-code">HTTP ${statusCode}</div>` : ''}
        </div>
    `;
}
