const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

class ApiError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

const mockDoctors = [
    { 
        id: 1, 
        name: "Виктория Сергеевна Трубецкая", 
        specialty: "Терапевт", 
        experience: 10,
        photo: "images/doctor1.png"
    },
    { 
        id: 2, 
        name: "Александр Петрович Волков", 
        specialty: "Кардиолог", 
        experience: 15,
        photo: "images/doctor2.png"
    },
    { 
        id: 3, 
        name: "Елена Михайловна Соколова", 
        specialty: "Невролог", 
        experience: 8,
        photo: "images/doctor3.png"
    },
    { 
        id: 4, 
        name: "Дмитрий Андреевич Козлов", 
        specialty: "ЛОР", 
        experience: 12,
        photo: "images/doctor4.png"
    },
    { 
        id: 5, 
        name: "Анна Ивановна Белова", 
        specialty: "Терапевт", 
        experience: 6,
        photo: "images/doctor5.png"
    }
];

let simulate404 = false;
let simulate500 = false;

export async function fetchDoctors() {
    await delay(600);
    
    if (simulate500) {
        throw new ApiError(500, "Внутренняя ошибка сервера. Попробуйте позже.");
    }
    
    if (simulate404) {
        throw new ApiError(404, "Список врачей не найден.");
    }
    
    return {
        status: 200,
        data: JSON.parse(JSON.stringify(mockDoctors))
    };
}

export async function fetchAvailableSlots(doctorId, date) {
    await delay(400);
    
    if (simulate500) {
        throw new ApiError(500, "Не удалось загрузить расписание.");
    }
    
    if (simulate404) {
        throw new ApiError(404, "Расписание на выбранную дату недоступно.");
    }
    
    const slots = [];
    const times = ["09:00", "10:00", "11:00", "13:00", "14:00", "15:00", "16:00"];
    
    const now = new Date();
    const [day, month, year] = date.split('.').map(Number);
    const selectedDate = new Date(year, month - 1, day);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    selectedDate.setHours(0, 0, 0, 0);
    
    times.forEach((time, index) => {
        const [hours, minutes] = time.split(':').map(Number);
        const slotTime = new Date(selectedDate);
        slotTime.setHours(hours, minutes);
        
        let isAvailable = index % 3 !== 0;
        
        if (selectedDate.getTime() === today.getTime() && slotTime <= now) {
            isAvailable = false;
        }
        
        slots.push({
            id: `${doctorId}_${date}_${time}`,
            time: time,
            date: date,
            isAvailable: isAvailable
        });
    });
    
    return {
        status: 200,
        data: slots
    };
}

export function getAvailableDates() {
    const dates = [];
    const today = new Date();
    
    for (let i = 0; i < 7; i++) {
        const date = new Date(today);
        date.setDate(today.getDate() + i);
        const value = date.toLocaleDateString('ru-RU');
        const label = date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
        dates.push({ value, label });
    }
    
    return dates;
}

export function setApiStatus(status) {
    simulate404 = status === 404;
    simulate500 = status === 500;
    console.log(`[API] Статус изменён на ${status}`);
}

export function getApiStatus() {
    if (simulate500) return 500;
    if (simulate404) return 404;
    return 200;
}
