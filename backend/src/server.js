import http from 'http';
import dotenv from 'dotenv';
import { connectDB } from './config/db.js';
import { configureCloudinary } from './config/cloudinary.js';
import { createApp } from './app.js';
import { initSocket } from './services/socketService.js';
import { startOfferExpiryJob } from './jobs/offerExpiryJob.js';

dotenv.config();

const PORT = process.env.PORT || 5000;
const rawOrigins = process.env.CLIENT_URL || 'http://localhost:5173';
const allowedOrigins = rawOrigins.split(',').map((o) => o.trim());

const startServer = async () => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable is required.');
  }

  configureCloudinary();
  await connectDB();

  const app = createApp(allowedOrigins);
  const httpServer = http.createServer(app);

  initSocket(httpServer, allowedOrigins);
  startOfferExpiryJob();

  httpServer.listen(PORT, () => {
    console.log(`SwapSpace backend running on http://localhost:${PORT}`);
  });
};

startServer().catch((err) => {
  console.error('Failed to start SwapSpace server:', err);
  process.exit(1);
});
