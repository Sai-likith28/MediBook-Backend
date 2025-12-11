const express = require('express');
const router = express.Router();
const patientController = require('../controllers/patientController');

router.post('/register', patientController.register);
router.post('/login', patientController.login);
router.get('/doctors', patientController.getAllDoctors);
router.get('/doctors/:id/slots', patientController.getDoctorSlots);
router.post('/bookings', patientController.bookSlot);
router.get('/bookings/:id', patientController.getBooking);
router.get('/my-appointments/:patientId', patientController.getMyAppointments);

module.exports = router;
