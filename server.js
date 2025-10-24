const express = require('express');
const app = express();
const cors = require('cors');
require('dotenv').config();
const multer = require('multer');
const XLSX = require('xlsx');
const authRoutes = require('./routes/authRoutes');
const fileRoutes = require('./routes/fileRoutes');
const pricingRoutes = require('./routes/pricingRoutes');
const path = require('path');
const fs = require('fs');

app.use(express.json());

app.use(express.urlencoded({ extended: true }));



app.use(cors({
  origin: [
    'http://localhost:5173',  // Vite dev server
    'http://127.0.0.1:5173',  // Alternative localhost
    'http://localhost:3000',  // Common React port

  ], // Vite dev server
  methods: ['GET', 'POST', 'PUT', 'DELETE','OPTIONS'],
  allowedHeaders: [
    'Content-Type', 
    'Authorization',
    'X-Requested-With',
    'Accept',
    'Origin',
    'Access-Control-Request-Method',
    'Access-Control-Request-Headers'
  ],
  credentials: true,
  exposedHeaders: ['Content-Disposition'], // Important for file downloads
  maxAge: 86400 // 24 hours
}));


app.use('/uploads', express.static('uploads'));

//routes
app.use('/api', pricingRoutes)
app.use('/api/auth', authRoutes);
app.use('/api/files', fileRoutes);


/*app.get('/', (req, res) => {
  res.send('Welcome to the API');
}
);

app.get('/register', (req, res) => {
    res.send('This endpoint is for user registration. Please use POST to register.');
});
  
app.get('/login', (req, res) => {
    res.send('This endpoint is for user login. Please use POST to log in.');
});*/
  




const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});