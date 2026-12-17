const STORAGE_KEY = 'clinic_appointments_v1';

export function getAppointments() {
    try {
        const data = localStorage.getItem(STORAGE_KEY);
        return data ? JSON.parse(data) : [];
    } catch (e) {
        console.error("Ошибка чтения localStorage", e);
        return [];
    }
}

export function saveAppointment(appointment) {
    const appointments = getAppointments();
    appointments.push(appointment);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appointments));
}

export function cancelAppointment(appointmentId) {
    const appointments = getAppointments();
    const filtered = appointments.filter(apt => apt.id !== appointmentId);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
}

export function completeAppointment(appointmentId) {
    const appointments = getAppointments();
    const aptIndex = appointments.findIndex(a => a.id === appointmentId);
    
    if (aptIndex !== -1) {
        appointments[aptIndex].status = 'completed';
        localStorage.setItem(STORAGE_KEY, JSON.stringify(appointments));
    }
}

export function rateAppointment(appointmentId, rating) {
    const appointments = getAppointments();
    const aptIndex = appointments.findIndex(a => a.id === appointmentId);
    
    if (aptIndex !== -1) {
        appointments[aptIndex].rating = rating;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(appointments));
    }
}
