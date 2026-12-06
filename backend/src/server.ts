import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

import authRoutes from './routes/auth.routes.js';
import clientRoutes from './routes/client.routes.js';
import companyRoutes from './routes/company.routes.js';
import checkinRoutes from './routes/checkin.routes.js';
import masterRoutes from './routes/master.routes.js';
import { errorHandler } from './middlewares/errorHandler.js';

dotenv.config();

const app = express();
app.use(errorHandler);

app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api', clientRoutes);
app.use('/api/company', companyRoutes);
app.use('/api/checkin', checkinRoutes);
app.use('/api/master', masterRoutes);

const PORT = 3333;
app.listen(PORT, () => {
  console.log(`API modular protegida rodando em http://localhost:${PORT}`);
});