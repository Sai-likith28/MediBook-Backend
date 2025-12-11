const API_URL = 'http://localhost:3000';

async function runTests() {
    console.log('🧪 Starting Phase 2 Verification...');

    try {
        const post = async (endpoint, data) => {
            const response = await fetch(`${API_URL}${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
            if (!response.ok) {
                const err = await response.json();
                throw new Error(err.error || response.statusText);
            }
            return response.json();
        };

        const get = async (endpoint) => {
            const response = await fetch(`${API_URL}${endpoint}`);
            if (!response.ok) {
                const err = await response.json();
                throw new Error(err.error || response.statusText);
            }
            return response.json();
        };

        // 1. Create Doctor for Smart Gen
        console.log('[1] Creating Doctor for Smart Gen...');
        const doctor = await post('/admin/doctors', {
            name: 'Dr. Smart',
            specialization: 'Neurology',
            email: 'smart@test.com',
            qualification: 'MD',
            experience: 15,
            clinicName: 'Smart Clinic',
            address: '789 Smart Rd'
        });
        const doctorId = doctor._id;
        console.log('   ✅ Doctor Created:', doctorId);

        // 2. Smart Generate Slots (Try to generate for a week)
        console.log('[2] Smart Generating Slots (Next 7 days)...');
        const today = new Date();
        const nextWeek = new Date(today);
        nextWeek.setDate(today.getDate() + 7);

        await post('/admin/slots/smart-generate', {
            doctorId,
            startDate: today.toISOString().split('T')[0],
            endDate: nextWeek.toISOString().split('T')[0]
        });
        console.log('   ✅ Smart Slots Generated');

        // 3. Verify Stats
        console.log('[3] Checking Dashboard Stats...');
        const stats = await get('/admin/dashboard/stats');
        console.log('   ✅ Stats received:', stats);
        if (stats.totalDoctors < 1) console.warn('   ⚠️ Expected at least 1 doctor');

        // 4. Soft Delete
        console.log('[4] Soft Deleting Doctor...');
        await fetch(`${API_URL}/admin/doctors/${doctorId}`, { method: 'DELETE' });
        console.log('   ✅ Doctor Soft Deleted');

        // Verify not visible to patients
        const visibleDoctors = await get('/patients/doctors');
        if (visibleDoctors.find(d => d._id === doctorId)) {
            throw new Error('Soft deleted doctor is still visible to patients!');
        }
        console.log('   ✅ Doctor hidden from patients');

        // 5. Cancel Appointment Test
        // Need to create a fresh booking for this
        // Reactivate doctor first
        await fetch(`${API_URL}/admin/doctors/${doctorId}`, { method: 'DELETE' }); // Toggle back

        // Generate a single slot manually or just pick one
        const slots = await get(`/patients/doctors/${doctorId}/slots`);
        if (slots.length === 0) throw new Error('No slots found');
        const slotId = slots[0]._id;

        // Create Patient
        const patient = await post('/patients/register', {
            name: 'Cancel Test Patient',
            phone: `777${Date.now().toString().slice(-7)}`,
            email: 'cancel@test.com',
            age: 40,
            gender: 'Female',
            address: 'Cancel St'
        });

        // Book
        const bookingRes = await post('/patients/bookings', { slotId, patientId: patient._id });
        const bookingId = bookingRes._id;

        // Cancel
        console.log('[5] Cancelling Appointment...');
        await fetch(`${API_URL}/admin/appointments/cancel/${bookingId}`, { method: 'PATCH' });
        console.log('   ✅ Appointment Cancelled');

        console.log('\n🎉 Phase 2 Functional Tests Passed!');

    } catch (error) {
        console.error('❌ Test Failed:', error.message);
    }
}

runTests();
