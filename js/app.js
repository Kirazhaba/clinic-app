import { fetchDoctors, fetchAvailableSlots, getAvailableDates, setApiStatus, getApiStatus } from './api.js';
import { getAppointments, saveAppointment, cancelAppointment, completeAppointment, rateAppointment } from './storage.js';
import { renderDoctors, renderAppointments, showLoader, showError, renderSlots, renderDateSelector, sanitize } from './ui.js';

const state = {
    doctors: [],
    appointmentsTab: 'upcoming',
    selectedDoctor: null,
    selectedSlot: null,
    selectedDate: null,
    searchQuery: '',
    specialtyFilter: ''
};

const elements = {
    doctorsList: document.getElementById('doctorsList'),
    appointmentsList: document.getElementById('appointmentsList'),
    searchInput: document.getElementById('searchInput'),
    searchBtn: document.getElementById('searchBtn'),
    specialtyFilter: document.getElementById('specialtyFilter'),
    modal: document.getElementById('modal'),
    modalTitle: document.getElementById('modalTitle'),
    bookingForm: document.getElementById('bookingForm'),
    dateSelector: document.getElementById('dateSelector'),
    slotsContainer: document.getElementById('slotsContainer'),
    formError: document.getElementById('formError'),
    tabBtns: document.querySelectorAll('.tab-btn')
};

function debounce(func, wait) {
    let timeout;
    return function(...args) {
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(this, args), wait);
    };
}

function markBookedSlots(slots, doctorId) {
    const appointments = getAppointments();
    return slots.map(slot => {
        const isBooked = appointments.some(
            apt => apt.doctorId == doctorId && 
                   apt.date === slot.date && 
                   apt.time === slot.time &&
                   apt.status !== 'cancelled'
        );
        return { ...slot, isAvailable: slot.isAvailable && !isBooked };
    });
}

async function initApp() {
    setupConsoleTools();
    setupEventListeners();
    await loadDoctors();
    renderAppointmentsView();
}

async function loadDoctors() {
    showLoader(elements.doctorsList);
    try {
        const response = await fetchDoctors();
        state.doctors = response.data;
        renderDoctorsView();
    } catch (error) {
        const statusCode = error.status || 0;
        showError(elements.doctorsList, error.message, statusCode);
    }
}

function renderDoctorsView() {
    const filtered = getFilteredDoctors();
    renderDoctors(filtered, elements.doctorsList);
}

function renderAppointmentsView() {
    const appointments = getAppointments();
    renderAppointments(appointments, elements.appointmentsList, state.appointmentsTab);
}

function getFilteredDoctors() {
    return state.doctors.filter(doc => {
        const matchesSearch = doc.name.toLowerCase().includes(state.searchQuery.toLowerCase()) ||
                              doc.specialty.toLowerCase().includes(state.searchQuery.toLowerCase());
        const matchesSpecialty = !state.specialtyFilter || doc.specialty === state.specialtyFilter;
        return matchesSearch && matchesSpecialty;
    });
}

async function openBookingModal(doctorId) {
    const doctor = state.doctors.find(d => d.id == doctorId);
    if (!doctor) return;

    state.selectedDoctor = doctor;
    state.selectedSlot = null;
    state.selectedDate = null;
    elements.modalTitle.textContent = `Запись: ${doctor.name}`;
    elements.formError.classList.add('hidden');
    elements.bookingForm.reset();
    
    elements.dateSelector.innerHTML = '<p>Загрузка дат...</p>';
    elements.slotsContainer.innerHTML = '<p>Выберите дату</p>';
    elements.modal.classList.remove('hidden');

    const dates = getAvailableDates();
    state.selectedDate = dates[0].value;
    renderDateSelector(dates, elements.dateSelector, state.selectedDate);
    
    await loadSlotsForDate(state.selectedDate);
}

async function loadSlotsForDate(date) {
    state.selectedSlot = null;
    elements.slotsContainer.innerHTML = '<p class="loader">Загрузка расписания...</p>';
    
    try {
        const response = await fetchAvailableSlots(state.selectedDoctor.id, date);
        const slots = response.data;
        const actualSlots = markBookedSlots(slots, state.selectedDoctor.id);
        renderSlots(actualSlots, elements.slotsContainer);
    } catch (error) {
        const statusCode = error.status || 0;
        elements.slotsContainer.innerHTML = `
            <div class="error-state small">
                <div class="error-icon">⚠️</div>
                <div class="error-text">${sanitize(error.message)}</div>
                ${statusCode ? `<div class="error-code">HTTP ${statusCode}</div>` : ''}
            </div>
        `;
    }
}

function closeModal() {
    elements.modal.classList.add('hidden');
}

function handleDateSelection(e) {
    if (e.target.classList.contains('date-btn')) {
        document.querySelectorAll('.date-btn').forEach(btn => btn.classList.remove('selected'));
        e.target.classList.add('selected');
        state.selectedDate = e.target.dataset.date;
        loadSlotsForDate(state.selectedDate);
    }
}

function handleSlotSelection(e) {
    if (e.target.classList.contains('slot-btn') && !e.target.disabled) {
        document.querySelectorAll('.slot-btn').forEach(btn => btn.classList.remove('selected'));
        e.target.classList.add('selected');
        state.selectedSlot = {
            time: e.target.dataset.time,
            date: e.target.dataset.date
        };
    }
}

function handleFormSubmit(e) {
    e.preventDefault();
    
    const name = elements.bookingForm.patientName.value.trim();
    const phone = elements.bookingForm.patientPhone.value.trim();

    if (!name || name.length < 2) {
        showFormError("Введите корректное ФИО");
        return;
    }
    if (!phone || phone.length < 5) {
        showFormError("Введите корректный телефон");
        return;
    }
    if (!state.selectedSlot) {
        showFormError("Выберите время");
        return;
    }

    const appointments = getAppointments();
    const alreadyBooked = appointments.some(
        apt => apt.doctorId == state.selectedDoctor.id &&
               apt.date === state.selectedSlot.date &&
               apt.time === state.selectedSlot.time &&
               apt.status !== 'cancelled'
    );

    if (alreadyBooked) {
        showFormError("Это время уже занято");
        loadSlotsForDate(state.selectedDate);
        state.selectedSlot = null;
        return;
    }

    const newAppointment = {
        id: Date.now().toString(),
        doctorId: state.selectedDoctor.id,
        doctorName: state.selectedDoctor.name,
        specialty: state.selectedDoctor.specialty,
        experience: state.selectedDoctor.experience,
        photo: state.selectedDoctor.photo,
        patientName: name,
        patientPhone: phone,
        date: state.selectedSlot.date,
        time: state.selectedSlot.time,
        rating: 0,
        status: 'upcoming'
    };

    saveAppointment(newAppointment);
    closeModal();
    alert(`Вы записаны!\n${state.selectedDoctor.name}\n${state.selectedSlot.date} в ${state.selectedSlot.time}`);
    renderAppointmentsView();
}

function showFormError(msg) {
    elements.formError.textContent = msg;
    elements.formError.classList.remove('hidden');
}

function handleCancelAppointment(e) {
    if (e.target.classList.contains('cancel-btn')) {
        if (confirm("Отменить запись?")) {
            cancelAppointment(e.target.dataset.id);
            renderAppointmentsView();
        }
    }
}

function handleCompleteAppointment(e) {
    if (e.target.classList.contains('complete-btn')) {
        if (confirm("Отметить прием как завершенный?")) {
            completeAppointment(e.target.dataset.id);
            renderAppointmentsView();
        }
    }
}

function handleRateAppointment(e) {
    const btn = e.target.closest('.rate-btn');
    if (!btn) return;
    
    const appointmentId = btn.dataset.id;
    const starsContainer = document.querySelector(`.stars[data-id="${appointmentId}"]`);
    const filledStars = starsContainer.querySelectorAll('.star.filled');
    const rating = filledStars.length;
    
    if (rating === 0) {
        alert("Поставьте оценку");
        return;
    }
    
    rateAppointment(appointmentId, rating);
    alert(`Спасибо за оценку: ${rating} ★`);
    renderAppointmentsView();
}

function handleStarClick(e) {
    if (e.target.classList.contains('star')) {
        const starsContainer = e.target.closest('.stars');
        const value = parseInt(e.target.dataset.value);
        starsContainer.querySelectorAll('.star').forEach((star, idx) => {
            star.classList.toggle('filled', idx < value);
        });
    }
}

function setupEventListeners() {
    elements.tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            elements.tabBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            state.appointmentsTab = btn.dataset.tab;
            renderAppointmentsView();
        });
    });

    const debouncedSearch = debounce((value) => {
        state.searchQuery = value;
        renderDoctorsView();
    }, 300);

    elements.searchInput.addEventListener('input', (e) => {
        debouncedSearch(e.target.value);
    });

    elements.searchBtn.addEventListener('click', () => {
        state.searchQuery = elements.searchInput.value;
        renderDoctorsView();
    });

    elements.specialtyFilter.addEventListener('change', (e) => {
        state.specialtyFilter = e.target.value;
        renderDoctorsView();
    });

    elements.doctorsList.addEventListener('click', (e) => {
        if (e.target.classList.contains('book-btn')) {
            openBookingModal(e.target.dataset.id);
        }
    });

    elements.appointmentsList.addEventListener('click', (e) => {
        if (e.target.classList.contains('cancel-btn')) {
            handleCancelAppointment(e);
        }
        if (e.target.classList.contains('complete-btn')) {
            handleCompleteAppointment(e);
        }
        if (e.target.classList.contains('rate-btn')) {
            handleRateAppointment(e);
        }
        if (e.target.classList.contains('star')) {
            handleStarClick(e);
        }
    });

    document.getElementById('closeModal').addEventListener('click', closeModal);
    elements.modal.addEventListener('click', (e) => {
        if (e.target === elements.modal) closeModal();
    });
    elements.dateSelector.addEventListener('click', handleDateSelection);
    elements.slotsContainer.addEventListener('click', handleSlotSelection);
    elements.bookingForm.addEventListener('submit', handleFormSubmit);
}

function setupConsoleTools() {
    window.api = {
        ok: () => { 
            setApiStatus(200); 
            console.log('%c[API] Статус: 200 OK', 'color: #4CAF50');
            loadDoctors(); 
        },
        notFound: () => { 
            setApiStatus(404); 
            console.log('%c[API] Статус: 404 Not Found', 'color: #FF9800');
            loadDoctors(); 
        },
        error: () => { 
            setApiStatus(500); 
            console.log('%c[API] Статус: 500 Server Error', 'color: #F44336');
            loadDoctors(); 
        },
        status: () => console.log(`Текущий HTTP-статус API: ${getApiStatus()}`),
        help: () => console.log(`%c🏥 MEDSUL — команды эмуляции API:
%c  api.ok()        — вернуть 200 OK
  api.notFound()  — вернуть 404 Not Found
  api.error()     — вернуть 500 Server Error
  api.status()    — показать текущий статус
  api.help()      — эта подсказка`, 'color: #4CAF50; font-weight: bold;', 'color: inherit;')
    };
    
    console.log('%c🏥 MEDSUL загружен', 'color: #4CAF50; font-weight: bold; font-size: 14px;');
    console.log('%cВведите api.help() для списка команд', 'color: #6b9aa5;');
}

initApp();
