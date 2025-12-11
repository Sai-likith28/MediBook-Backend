const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const slotController = require('../controllers/slotController');

router.post('/doctors', adminController.createDoctor);
router.get('/doctors', adminController.getDoctors);
router.post('/slots', adminController.createSlot);
router.post('/slots/auto-generate', adminController.autoGenerateSlots); // Helper, maybe use slotController too?
router.post('/slots/smart-generate', slotController.smartGenerateSlots);
router.get('/slots', adminController.getSlots);
router.get('/patients', adminController.getPatients);
router.get('/appointments', adminController.getAppointments);
router.patch('/appointments/cancel/:id', adminController.cancelAppointment);
router.delete('/doctors/:id', adminController.deleteDoctor);
router.get('/dashboard/stats', adminController.getDashboardStats);
router.post('/reset-demo-data', adminController.resetDemoData);

module.exports = router;
