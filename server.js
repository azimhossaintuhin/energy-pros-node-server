const express = require('express');
const app = express();
const cors = require('cors');
require('dotenv').config();
const authRoutes = require('./routes/authRoutes');
//const attachmentService = require('./utils/attachmentService');
//const attachmentRoutes = require('./routes/attachmentRoutes');
const cron = require('node-cron');

app.use(express.json());


// CORS configuration
app.use(cors({
  origin: [
    'http://localhost:5173',  // Vite dev server
    'http://127.0.0.1:5173',  // Alternative localhost
    'http://localhost:3000',  // Common React port

  ], // Vite dev server
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use('/api/auth', authRoutes);
//app.use('/api/attachments', attachmentRoutes);

app.get('/', (req, res) => {
  res.send('Welcome to the API');
}
);

app.get('/register', (req, res) => {
    res.send('This endpoint is for user registration. Please use POST to register.');
});
  
app.get('/login', (req, res) => {
    res.send('This endpoint is for user login. Please use POST to log in.');
});
  
/*cron.schedule('0 * * * *', async () => {
  console.log('Running scheduled email processing...');
  try {
    await attachmentService.processEmailAttachments();
    console.log('Scheduled email processing completed');
  } catch (error) {
    console.error('Error in scheduled email processing:', error);
  }
});*/

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});