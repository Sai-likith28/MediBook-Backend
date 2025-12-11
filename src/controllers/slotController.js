const Slot = require('../models/SlotModel');
const Doctor = require('../models/DoctorModel');
const Appointment = require('../models/BookingModel');

// Helper to format date as YYYY-MM-DD
const formatDate = (date) => {
    return date.toISOString().split('T')[0];
};

exports.smartGenerateSlots = async (req, res) => {
    try {
        const { doctorId, startDate, endDate } = req.body;

        if (!doctorId || !startDate || !endDate) {
            return res.status(400).json({ error: 'Doctor ID, start date, and end date are required' });
        }

        const start = new Date(startDate);
        const end = new Date(endDate);
        const slotsToInsert = [];
        let deletedCount = 0;
        let generatedCount = 0;

        // Iterate through dates
        for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
            const dayOfWeek = d.getDay(); // 0 = Sunday, 1 = Monday, ...
            const dateStr = formatDate(d);

            // Determine working hours based on day
            let startHour = null;
            let endHour = null;

            // Monday (1) to Friday (5)
            if (dayOfWeek >= 1 && dayOfWeek <= 5) {
                startHour = 9;
                endHour = 17;
            }
            // Saturday (6)
            else if (dayOfWeek === 6) {
                startHour = 9;
                endHour = 12;
            }
            // Sunday (0) - No slots
            else {
                continue;
            }

            // Step 1: Delete UNBOOKED slots for this doctor on this day
            const deleteResult = await Slot.deleteMany({
                doctorId: doctorId,
                date: dateStr,
                isBooked: false
            });
            deletedCount += deleteResult.deletedCount;

            // Step 2: Generate slots
            let current = new Date(d);
            current.setHours(startHour, 0, 0, 0);

            const endTime = new Date(d);
            endTime.setHours(endHour, 0, 0, 0);

            while (current < endTime) {
                const timeStr = current.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' });

                // Check if slot already exists (e.g. was booked so not deleted)
                const existingSlot = await Slot.findOne({
                    doctorId: doctorId,
                    date: dateStr,
                    time: timeStr
                });

                if (!existingSlot) {
                    slotsToInsert.push({
                        doctorId: doctorId,
                        date: dateStr,
                        time: timeStr,
                        isBooked: false
                    });
                    generatedCount++;
                }

                // Add 20 minutes
                current.setMinutes(current.getMinutes() + 20);
            }
        }

        if (slotsToInsert.length > 0) {
            await Slot.insertMany(slotsToInsert);
        }

        res.status(201).json({
            message: 'Slots generated successfully',
            count: generatedCount,
            deleted: deletedCount
        });

    } catch (error) {
        console.error('Smart generate error:', error);
        res.status(500).json({ error: 'Server error during slot generation' });
    }
};

exports.getDoctorSlots = async (req, res) => {
    try {
        const { doctorId } = req.params;
        const { date } = req.query;

        if (!doctorId || !date) {
            return res.status(400).json({ error: 'Doctor ID and date are required' });
        }

        const slots = await Slot.find({ doctorId: doctorId, date: date }).sort({ time: 1 });
        res.status(200).json(slots);
    } catch (error) {
        console.error('Get slots error:', error);
        res.status(500).json({ error: 'Failed to fetch slots' });
    }
};
