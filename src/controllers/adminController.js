const Doctor = require('../models/DoctorModel');
const Slot = require('../models/SlotModel');
const mongoose = require('mongoose');

// Create a new doctor
exports.createDoctor = async (req, res) => {
    try {
        const { name, specialization, email, qualification, experience, clinicName, address } = req.body;
        const doctor = new Doctor({
            name,
            specialization,
            email,
            qualification,
            experience,
            clinicName,
            address
        });
        await doctor.save();
        res.status(201).json(doctor);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

// Get all doctors (Admin sees all)
exports.getDoctors = async (req, res) => {
    try {
        const doctors = await Doctor.find();
        res.json(doctors);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Toggle Doctor Status (Soft Delete/Re-activate)
exports.deleteDoctor = async (req, res) => {
    try {
        const { id } = req.params;
        const doctor = await Doctor.findById(id);
        if (!doctor) return res.status(404).json({ error: 'Doctor not found' });

        doctor.isActive = !doctor.isActive; // Toggle
        await doctor.save();

        res.json({ message: `Doctor ${doctor.isActive ? 'activated' : 'deactivated'}`, doctor });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Cancel Appointment
exports.cancelAppointment = async (req, res) => {
    const session = await mongoose.startSession();
    session.startTransaction();
    try {
        const { id } = req.params;
        const Booking = require('../models/BookingModel');
        const booking = await Booking.findById(id).session(session);
        if (!booking) {
            await session.abortTransaction();
            return res.status(404).json({ error: 'Booking not found' });
        }

        if (booking.status === 'FAILED') {
            await session.abortTransaction();
            return res.status(400).json({ error: 'Booking is already cancelled/failed' });
        }

        // Update Booking Status
        booking.status = 'FAILED'; // Prompt asks for "FAILED"
        await booking.save({ session });

        // Release Slot
        const Slot = require('../models/SlotModel');
        await Slot.findByIdAndUpdate(booking.slotId, { isBooked: false }, { session });

        await session.commitTransaction();
        res.json({ message: 'Appointment cancelled successfully', booking });

    } catch (error) {
        await session.abortTransaction();
        res.status(500).json({ error: error.message });
    } finally {
        session.endSession();
    }
};

// Dashboard Stats
exports.getDashboardStats = async (req, res) => {
    try {
        const Booking = require('../models/BookingModel');
        const Patient = require('../models/PatientModel');

        const totalDoctors = await Doctor.countDocuments({ isActive: true });
        const totalPatients = await Patient.countDocuments();

        const bookings = await Booking.find();
        const totalBookings = bookings.length;
        const pendingCount = bookings.filter(b => b.status === 'PENDING').length;
        const confirmedCount = bookings.filter(b => b.status === 'CONFIRMED').length;
        const failedCount = bookings.filter(b => b.status === 'FAILED').length;

        res.json({
            totalDoctors,
            totalPatients,
            totalBookings,
            pendingCount,
            confirmedCount,
            failedCount
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Smart Slot Generator
exports.smartGenerateSlots = async (req, res) => {
    try {
        const { doctorId, startDate, endDate } = req.body;

        const start = new Date(startDate);
        const end = new Date(endDate);
        const slots = [];

        // Helper to add minutes
        const addMinutes = (date, minutes) => new Date(date.getTime() + minutes * 60000);

        for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
            const day = d.getDay(); // 0 = Sun, 6 = Sat

            if (day === 0) continue; // Sunday - No slots

            let dayStart, dayEnd;
            let interval = 20;

            if (day === 6) {
                // Saturday: 09:00 to 12:00
                dayStart = new Date(d); dayStart.setHours(9, 0, 0);
                dayEnd = new Date(d); dayEnd.setHours(12, 0, 0);
                // Interval? Prompt says 20 for Mon-Fri, maybe same for Sat? Assuming yes.
            } else {
                // Mon-Fri: 09:00 to 17:00
                dayStart = new Date(d); dayStart.setHours(9, 0, 0);
                dayEnd = new Date(d); dayEnd.setHours(17, 0, 0);
            }

            let current = dayStart;
            while (current < dayEnd) {
                const timeString = current.toTimeString().slice(0, 5);
                slots.push({
                    doctorId,
                    date: new Date(d),
                    time: timeString,
                    isBooked: false
                });
                current = addMinutes(current, interval);
            }
        }

        // Insert ignoring duplicates
        try {
            const createdSlots = await Slot.insertMany(slots, { ordered: false });
            res.status(201).json({ message: 'Smart slots generated', count: createdSlots.length });
        } catch (insertError) {
            if (insertError.code === 11000) {
                res.status(201).json({
                    message: 'Smart slots generated (duplicates skipped)',
                    count: insertError.insertedDocs.length
                });
            } else {
                throw insertError;
            }
        }

    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

// Create a slot (manual)
exports.createSlot = async (req, res) => {
    try {
        const { doctorId, date, time } = req.body;
        const doctor = await Doctor.findById(doctorId);
        if (!doctor) {
            return res.status(404).json({ error: 'Doctor not found' });
        }

        const slot = new Slot({ doctorId, date, time });
        await slot.save();
        res.status(201).json(slot);
    } catch (error) {
        if (error.code === 11000) {
            return res.status(400).json({ error: 'Slot already exists for this doctor at this time' });
        }
        res.status(400).json({ error: error.message });
    }
};

// Auto-generate slots
exports.autoGenerateSlots = async (req, res) => {
    try {
        const { doctorId, date, slotCount, slotDuration } = req.body; // slotDuration in minutes

        // Start from 09:00 AM by default or configurable? Assuming 09:00 for now if not provided
        let startTime = new Date(`${date}T09:00:00`);

        const slots = [];
        for (let i = 0; i < slotCount; i++) {
            const timeString = startTime.toTimeString().slice(0, 5); // HH:MM

            slots.push({
                doctorId,
                date: new Date(date),
                time: timeString,
                isBooked: false
            });

            // Increment time
            startTime.setMinutes(startTime.getMinutes() + parseInt(slotDuration || 30));
        }

        // InsertMany (will fail if duplicates intersect, but we can use ordered:false to skip duplicates)
        try {
            const createdSlots = await Slot.insertMany(slots, { ordered: false });
            res.status(201).json({ message: 'Slots generated', count: createdSlots.length, slots: createdSlots });
        } catch (insertError) {
            // If some failed due to duplicates, that's okay, return what succeeded
            if (insertError.code === 11000) {
                res.status(201).json({
                    message: 'Slots generated (some skipped due to duplicates)',
                    count: insertError.insertedDocs.length
                });
            } else {
                throw insertError;
            }
        }

    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

// Get slots (filter by doctorId)
exports.getSlots = async (req, res) => {
    try {
        const { doctorId } = req.query;
        const query = {};
        if (doctorId) {
            query.doctorId = doctorId;
        }
        const slots = await Slot.find(query);
        res.json(slots);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Get all patients
exports.getPatients = async (req, res) => {
    try {
        const Patient = require('../models/PatientModel');
        const patients = await Patient.find();
        res.json(patients);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Get all appointments
exports.getAppointments = async (req, res) => {
    try {
        const Booking = require('../models/BookingModel');
        const appointments = await Booking.find()
            .populate('patientId')
            .populate('doctorId')
            .populate('slotId');
        res.json(appointments);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Reset Demo Data (One-time utility)
exports.resetDemoData = async (req, res) => {
    try {
        const Booking = require('../models/BookingModel');
        const Slot = require('../models/SlotModel');

        // Delete all bookings
        await Booking.deleteMany({});

        // Delete all slots
        await Slot.deleteMany({});

        res.json({ message: 'Demo data (bookings and slots) reset successfully.' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
