import express from 'express';
import http from 'http';
import cors from 'cors';
import { config, prisma } from './config/index.js';
import { socketService } from './services/socketService.js';
import authRoutes from './routes/authRoutes.js';
import memberRoutes from './routes/memberRoutes.js';
import matchRoutes from './routes/matchRoutes.js';
import connectionRoutes from './routes/connectionRoutes.js';

const app = express();
const server = http.createServer(app);

// Initialize Socket.io
socketService.init(server, config.clientOrigin);

// Core Middleware
app.use(cors({
  origin: config.isDev
    ? true
    : [
        config.clientOrigin,
        'http://localhost:5173',
        'http://127.0.0.1:5173',
        'http://localhost:3000',
        'http://127.0.0.1:3000'
      ],
  credentials: true
}));
app.use(express.json());

// API Routes
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/members', memberRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/connections', connectionRoutes);

// Error Handling Middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled Server Error:', err);
  res.status(500).json({ error: 'An unexpected internal error occurred.' });
});

// Start Server listening on 0.0.0.0
server.listen(config.port, '0.0.0.0', () => {
  console.log(`=======================================================`);
  console.log(`  RootsConnect Backend running on port ${config.port} (0.0.0.0)`);
  console.log(`  API Base URL: http://127.0.0.1:${config.port}/api`);
  console.log(`  Real-time Socket.io initialized`);
  console.log(`=======================================================`);
});

// Graceful shutdown
process.on('SIGINT', async () => {
  await prisma.$disconnect();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await prisma.$disconnect();
  process.exit(0);
});
