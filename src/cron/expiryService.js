const cron = require('node-cron');
const mongoose = require('mongoose');
const Booking = require('../models/BookingModel');
const Slot = require('../models/SlotModel');

// Run every minute
const job = cron.schedule('* * * * *', async () => {

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000);

        // Find pending bookings older than 2 minutes
        const expiredBookings = await Booking.find({
            status: 'PENDING',
            createdAt: { $lt: twoMinutesAgo }
        }).session(session);

        if (expiredBookings.length === 0) {
            await session.commitTransaction();
            return;
        }



        const bookingIds = expiredBookings.map(b => b._id);
        const slotIds = expiredBookings.map(b => b.slotId);

        // 1. Mark bookings as FAILED
        await Booking.updateMany(
            { _id: { $in: bookingIds } },
            { status: 'FAILED' }
        ).session(session);

        // 2. Free up the slots
        await Slot.updateMany(
            { _id: { $in: slotIds } },
            { isBooked: false }
        ).session(session);

        await session.commitTransaction();


    } catch (error) {
        console.error('Error in expiry service:', error);
        await session.abortTransaction();
    } finally {
        session.endSession();
    }
});

module.exports = job;
