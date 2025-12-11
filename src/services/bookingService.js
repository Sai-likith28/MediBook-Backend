const mongoose = require('mongoose');
const Slot = require('../models/SlotModel');
const Booking = require('../models/BookingModel');

exports.bookSlot = async (slotId, patientId) => {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        // 1. Find the slot to get doctorId and check existence
        // We do this first to ensure we have the doctorId for the booking
        const originalSlot = await Slot.findById(slotId).session(session);
        if (!originalSlot) {
            await session.abortTransaction();
            return { success: false, message: 'Slot not found' };
        }

        // 2. Attempt to atomically find and mark the slot as booked
        const slot = await Slot.findOneAndUpdate(
            { _id: slotId, isBooked: false },
            { isBooked: true },
            { session, new: true }
        );

        if (!slot) {
            // Slot already booked
            await session.abortTransaction();
            return { success: false, message: 'Slot not available' };
        }

        // 3. Create the booking
        const booking = new Booking({
            slotId,
            patientId,
            doctorId: slot.doctorId, // Derived from slot
            status: 'CONFIRMED',
            expiresAt: null
        });

        await booking.save({ session });

        await session.commitTransaction();
        return { success: true, booking };

    } catch (error) {
        await session.abortTransaction();
        // Handle Write Conflict (112) or TransientTransactionError
        if (
            (error.errorLabels && error.errorLabels.includes('TransientTransactionError')) ||
            (error.message && error.message.includes('Write conflict'))
        ) {
            return { success: false, message: 'Slot booking conflict' };
        }
        throw error;
    } finally {
        session.endSession();
    }
};


