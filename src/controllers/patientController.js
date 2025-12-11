const Doctor = require('../models/DoctorModel');
const Slot = require('../models/SlotModel');
const Booking = require('../models/BookingModel');
const bookingService = require('../services/bookingService');

const Patient = require('../models/PatientModel');

// Register Patient
exports.register = async (req, res) => {
    try {
        const { name, phone, email, age, gender, address } = req.body;
        // Check if patient exists
        const existing = await Patient.findOne({ phone });
        if (existing) {
            return res.status(400).json({ error: 'Patient with this phone already exists' });
        }

        const patient = new Patient({ name, phone, email, age, gender, address });
        await patient.save();
        res.status(201).json(patient);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

// Login (Phone only)
exports.login = async (req, res) => {
    try {
        const { phone } = req.body;
        const patient = await Patient.findOne({ phone });
        if (!patient) {
            return res.status(404).json({ error: 'Patient not found' });
        }
        // In real app, generate JWT. Here just return user info.
        res.json({ message: 'Login successful', patient });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Get all doctors
exports.getAllDoctors = async (req, res) => {
    try {
        const doctors = await Doctor.find({ isActive: true });
        res.json(doctors);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Get slots for a doctor
exports.getDoctorSlots = async (req, res) => {
    try {
        const { id } = req.params;
        const { date } = req.query;

        const query = { doctorId: id, isBooked: false };
        if (date) {
            query.date = date;
        }

        const slots = await Slot.find(query).sort({ time: 1 });
        res.json(slots);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Book a slot
exports.bookSlot = async (req, res) => {
    try {
        const { slotId, patientId } = req.body;

        if (!slotId || !patientId) {
            return res.status(400).json({ error: 'slotId and patientId are required' });
        }

        const result = await bookingService.bookSlot(slotId, patientId);

        if (!result.success) {
            return res.status(409).json({ error: result.message }); // 409 Conflict
        }

        res.status(201).json(result.booking);

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Get booking details
exports.getBooking = async (req, res) => {
    try {
        const { id } = req.params;
        const booking = await Booking.findById(id).populate('slotId').populate('doctorId');
        if (!booking) {
            return res.status(404).json({ error: 'Booking not found' });
        }
        res.json(booking);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Get my appointments
exports.getMyAppointments = async (req, res) => {
    try {
        const { patientId } = req.params;
        const bookings = await Booking.find({ patientId }).populate('slotId').populate('doctorId');
        res.json(bookings);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
