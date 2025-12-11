const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

// Load env vars
dotenv.config({ path: path.join(__dirname, '../.env') });

const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('MongoDB Connected');
    } catch (err) {
        console.error('MongoDB Connection Error:', err);
        process.exit(1);
    }
};

const cleanDB = async () => {
    try {
        await connectDB();

        const Slot = require('../src/models/SlotModel');
        const Booking = require('../src/models/BookingModel');

        // Delete all bookings and slots
        await Booking.deleteMany({});
        await Slot.deleteMany({});

        console.log('MediBook cleanup complete — all appointment data removed.');
        process.exit(0);
    } catch (error) {
        console.error('Cleanup Failed:', error);
        process.exit(1);
    }
};

cleanDB();
