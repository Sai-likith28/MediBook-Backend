const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
require('./cron/expiryService'); // Start Cron Job
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Connect to Database
connectDB();

// Middleware
app.use(cors());
app.use(express.json());

const adminRoutes = require('./routes/adminRoutes');
const patientRoutes = require('./routes/patientRoutes');

app.use('/admin', adminRoutes);
app.use('/patients', patientRoutes);

app.get('/', (req, res) => {
  res.send('MediBook API is running');
});

// Start Server
app.listen(PORT, () => {
  console.info(`Server running on port ${PORT}`);
});
